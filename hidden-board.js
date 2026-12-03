(() => {
  'use strict';

  const star = document.querySelector('.hidden-board-star');
  const content = document.querySelector('#hidden-board-content');
  if (!star && !content) return;

  const tokenKey = 'tyc-hidden-board-access';
  const guestKey = 'tyc-hidden-board-author';
  const messages = {
    invalid_image: 'Choose a readable JPG, PNG, or WebP image.',
    invalid_pin: 'That password is incorrect.',
    rate_limit: 'Too many attempts. Please try again in a few minutes.',
    unavailable: 'The board is temporarily unavailable.',
    locked: 'Enter the password to continue.',
    missing: 'This post is no longer available.',
    permission: 'You can only change content you own.',
    invalid: 'Check the title and message, then try again.',
    identity: 'Enable browser storage to post as a guest.',
    invalid_name: 'Enter a name between 1 and 60 characters.',
    reader_identity: 'Enable browser storage to save your read as a guest.'
  };
  const readStorage = (storage, key) => {
    try { return window[storage].getItem(key); } catch { return null; }
  };
  const saveStorage = (storage, key, value) => {
    try {
      if (value) window[storage].setItem(key, value);
      else window[storage].removeItem(key);
      return true;
    } catch { return false; }
  };
  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const button = (text, callback, primary = false) => {
    const node = make('button', text, 'hidden-board-button' + (primary ? ' primary' : ''));
    node.type = 'button';
    if (callback) node.addEventListener('click', callback);
    return node;
  };
  const actions = (...children) => {
    const row = make('div', '', 'hidden-board-actions');
    row.append(...children);
    return row;
  };
  const status = document.querySelector('#hidden-board-status');
  const db = window.supabase?.createClient(window.TYC_SUPABASE_URL, window.TYC_SUPABASE_PUBLISHABLE_KEY);
  const entryNameKey = 'tyc-hidden-board-entry-name';
  let token = readStorage('sessionStorage', tokenKey);
  let entryName = readStorage('sessionStorage', entryNameKey);
  let guest = readStorage('localStorage', guestKey);
  const categories = [
    { id: 'professional', label: '트레이너의 역할·윤리·책임', weight: 10,
      title: 'Professional Development and Responsibility',
      detail: 'Define your role, explore career paths, and learn to coach ethically in today’s fitness landscape.' },
    { id: 'coaching', label: '고객과의 관계·행동 변화 코칭', weight: 15,
      title: 'Client Relations and Behavioral Coaching',
      detail: 'Master behavior change, build rapport, and coach with empathy to drive lasting client success.' },
    { id: 'science', label: '해부학·운동생리학·영양', weight: 15,
      title: 'Basic and Applied Sciences and Nutrition Concepts',
      detail: 'Understand movement, body systems, and nutrition to coach with precision and purpose.' },
    { id: 'assessment', label: '평가 (Assessment)', weight: 16,
      title: 'Assessment',
      detail: 'Use assessments to uncover imbalances and personalize programs for measurable progress.' },
    { id: 'technique', label: '운동 기술 및 지도', weight: 24,
      title: 'Exercise Technique and Training Instruction',
      detail: 'Apply the OPT™ Model to coach movement confidently across all training modalities.' },
    { id: 'programming', label: '프로그램 설계', weight: 20,
      title: 'Program Design',
      detail: 'Design inclusive, goal-driven programs tailored to every client’s needs and conditions.' }
  ];
  const categoryFor = id => categories.find(category => category.id === id);
  const routedCategory = () => categoryFor(location.hash.slice(1))?.id || '';
  let categoryId = routedCategory();
  let categoryStats = null;
  let topic = null;
  let postOffset = 0;
  let replyOffset = 0;
  let currentRequest = 0;
  let gate;
  let chat;
  let calendar;

  async function rpc(name, params) {
    if (!db) throw new Error(messages.unavailable);
    const { data, error } = await db.rpc('tyc_hidden_board_' + name, params);
    if (error) throw new Error(messages.unavailable);
    if (data?.error) {
      const failure = new Error(messages[data.error] || messages.unavailable);
      failure.code = data.error;
      throw failure;
    }
    return data;
  }

  function field(form, labelText, tag, options) {
    const label = make('label', labelText);
    const input = make(tag);
    Object.assign(input, options);
    label.append(input);
    form.append(label);
    return input;
  }

  function dialog(heading, className = '') {
    const box = make('dialog', '', 'hidden-board-dialog ' + className);
    const form = make('form', '', 'hidden-board-form');
    const title = make('h2', heading);
    title.id = 'hidden-board-dialog-title';
    box.setAttribute('aria-labelledby', title.id);
    form.append(title);
    box.append(form);
    document.body.append(box);
    box.addEventListener('close', () => box.remove(), { once: true });
    return { box, form };
  }

  function submit(form, label, cancel, callback) {
    const error = make('p');
    error.setAttribute('role', 'status');
    const save = button(label, null, true);
    save.type = 'submit';
    form.append(actions(save, cancel), error);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (save.disabled) return;
      error.textContent = '';
      save.disabled = true;
      cancel.disabled = true;
      try {
        await callback();
      } catch (failure) {
        error.textContent = failure.message;
      } finally {
        save.disabled = false;
        cancel.disabled = false;
      }
    });
  }

  function unlock() {
    if (gate?.open) return;
    const { box, form } = dialog('NASM CPT PREP BOARD');
    gate = box;
    const pin = field(form, '4-digit password', 'input', {
      type: 'password', inputMode: 'numeric', pattern: '[0-9]{4}',
      maxLength: 4, required: true, autocomplete: 'off'
    });
    submit(form, 'Enter', button(content ? 'Back to Home' : 'Cancel', () => box.close()), async () => {
      const result = await rpc('unlock', { p_pin: pin.value });
      token = result.token;
      entryName = null;
      saveStorage('sessionStorage', entryNameKey, null);
      if (!saveStorage('sessionStorage', tokenKey, token) && star) {
        token = null;
        throw new Error('Enable browser storage to open the board from Home.');
      }
      box.close('entered');
      if (star) location.assign(star.href);
      else requestEntryName();
    });
    box.addEventListener('close', () => {
      if (content && box.returnValue !== 'entered') location.assign('index.html');
    }, { once: true });
    box.showModal();
    pin.focus();
  }

  function requestEntryName() {
    const { box, form } = dialog('Enter your name');
    const input = field(form, 'Name', 'input', { type: 'text', maxLength: 40, required: true, autocomplete: 'name' });
    submit(form, 'Continue', button('Back to Home', () => box.close()), async () => {
      const name = input.value.trim().replace(/\s+/g, ' ');
      if (!name) throw new Error('Enter your name to continue.');
      entryName = name;
      saveStorage('sessionStorage', entryNameKey, name);
      box.close('entered');
      await refresh();
    });
    box.addEventListener('close', () => {
      if (box.returnValue === 'entered') return;
      token = null;
      saveStorage('sessionStorage', tokenKey, null);
      location.assign('index.html');
    }, { once: true });
    box.showModal();
    input.focus();
  }

  if (star) {
    star.addEventListener('click', event => {
      event.preventDefault();
      unlock();
    });
    return;
  }

  if (!guest) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const candidate = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    if (saveStorage('localStorage', guestKey, candidate)) guest = candidate;
  }

  async function board(action, params = {}) {
    try {
      return await rpc('action_v3', { p_token: token, p_guest: guest, p_action: action, ...params });
    } catch (failure) {
      if (failure.code === 'locked') {
        lockBoard();
      }
      throw failure;
    }
  }

  function lockBoard() {
    chat?.stop();
    calendar?.stop();
    chat = null;
    calendar = null;
    token = null;
    saveStorage('sessionStorage', tokenKey, null);
    entryName = null;
    saveStorage('sessionStorage', entryNameKey, null);
    content.hidden = true;
    content.replaceChildren();
    status.textContent = messages.locked;
    unlock();
  }

  function report(failure) {
    status.textContent = failure.message;
    if (failure.code === 'locked') unlock();
  }

  function metadata(entry, suffix = '') {
    const when = new Date(entry.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
    return make('small', [entry.author, when, entry.edited_at && 'Edited', suffix].filter(Boolean).join(' · '),
      'hidden-board-meta');
  }

  function pagination(items, offset, move) {
    const previous = button('Previous', () => move(offset - 20));
    const next = button('Next', () => move(offset + 20));
    previous.disabled = offset === 0;
    next.disabled = items.length <= 20;
    const row = actions(previous, next);
    row.classList.add('hidden-board-pagination');
    row.hidden = previous.disabled && next.disabled;
    return row;
  }

  function postPagination(posts) {
    const current = Math.floor(postOffset / 20) + 1;
    const count = categoryStats?.[categoryId || 'all']?.count ?? 0;
    const hasMore = posts.length > 20;
    const total = Math.max(current + Number(hasMore), Math.ceil(count / 20));
    const nav = make('nav', '', 'hidden-board-actions hidden-board-pagination hidden-board-post-pages');
    nav.setAttribute('aria-label', 'Post pages');

    const move = page => {
      postOffset = (page - 1) * 20;
      refresh(true);
    };
    const previous = button('Previous', () => move(current - 1));
    previous.disabled = current === 1;
    nav.append(previous);

    const pages = [...new Set([1, current - 1, current, current + 1, total])]
      .filter(page => page >= 1 && page <= total).sort((a, b) => a - b);
    let last = 0;
    for (const page of pages) {
      if (page > last + 1) {
        const gap = make('span', '…');
        gap.setAttribute('aria-hidden', 'true');
        nav.append(gap);
      }
      const control = button(String(page), () => move(page), page === current);
      control.setAttribute('aria-label', 'Page ' + page);
      if (page === current) {
        control.setAttribute('aria-current', 'page');
        control.disabled = true;
      }
      nav.append(control);
      last = page;
    }

    const next = button('Next', () => move(current + 1));
    next.disabled = !hasMore;
    nav.append(next);
    nav.hidden = posts.length === 0 && current === 1;
    return nav;
  }

  async function encodePostImage(file) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) {
      throw new Error('Choose a JPG, PNG, or WebP image up to 12 MB.');
    }
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement('canvas');
      for (const size of [1200, 900, 640, 480]) {
        const scale = Math.min(1, size / Math.max(image.naturalWidth, image.naturalHeight));
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        const data = canvas.toDataURL('image/webp', 0.78);
        if (data.startsWith('data:image/webp;base64,') && data.length <= 349551) {
          return data.split(',')[1];
        }
      }
    } catch {
      throw new Error(messages.invalid_image);
    } finally {
      URL.revokeObjectURL(url);
    }
    throw new Error('This image could not be compressed. Try a smaller file.');
  }

  async function writeForm(mode, entry, host) {
    if (!db) return report(new Error(messages.unavailable));
    const { data } = await db.auth.getSession();
    if (host && !host.isConnected) return;
    if (mode !== 'edit' && !data.session && !guest) {
      if (host) host.append(make('p', messages.identity));
      else report(new Error(messages.identity));
      return;
    }
    const labels = { post: 'New post', reply: 'Write a comment', edit: 'Edit ' + (entry?.title ? 'post' : 'comment') };
    let box;
    let form;
    if (host) {
      form = make('form', '', 'hidden-board-form');
      form.append(make('h2', labels[mode]));
      host.append(form);
    } else {
      ({ box, form } = dialog(labels[mode]));
    }
    const title = mode === 'post' || entry?.title
      ? field(form, 'Title', 'input', { required: true, maxLength: 150, value: entry?.title || '' })
      : null;
    const category = title ? field(form, 'Category', 'select', { required: true }) : null;
    if (category) {
      category.add(new Option('Select a category', ''));
      for (const item of categories) category.add(new Option(item.label, item.id));
      category.value = mode === 'edit' ? entry.category || '' : categoryId;
    }
    const name = mode !== 'edit' && !data.session
      ? field(form, 'Display name (optional)', 'input', { maxLength: 40, placeholder: 'Guest' })
      : null;
    const body = field(form, 'Message', 'textarea', {
      required: true, rows: mode === 'edit' ? 7 : 4, maxLength: 10000, value: entry?.body || ''
    });
    const image = title ? field(form, 'Image (optional)', 'input', {
      type: 'file', accept: 'image/jpeg,image/png,image/webp'
    }) : null;
    const removeImage = entry?.image
      ? field(form, 'Remove current image', 'input', { type: 'checkbox' }) : null;
    const cancel = host ? button('Clear', () => {
      form.reset();
      category.value = categoryId;
    }) : button('Cancel', () => box.close());
    submit(form, mode === 'edit' ? 'Save changes' : mode === 'post' ? 'Publish' : 'Post comment',
      cancel, async () => {
        if (!body.value.trim() || (title && !title.value.trim())) throw new Error(messages.invalid);
        try {
          const result = await board(mode, {
            p_id: entry?.id || topic, p_title: title?.value, p_body: body.value,
            p_name: name?.value, p_category: category?.value,
            p_image: image?.files[0] ? await encodePostImage(image.files[0]) : undefined,
            p_remove_image: removeImage?.checked
          });
          box?.close();
          if (host && !host.isConnected) return;
          if (title && category.value !== categoryId && categoryId) {
            categoryId = category.value;
            postOffset = 0;
            history.replaceState(null, '', '#' + categoryId);
            renderSidebar();
          }
          if (mode === 'post') await openTopic(result.id);
          else await refresh();
        } catch (failure) {
          if (failure.code === 'locked') {
            box?.close();
            report(failure);
          } else throw failure;
        }
      });
    box?.showModal();
  }

  async function remove(entry) {
    const question = entry.title ? 'Delete this post and its comments?' : 'Delete this comment?';
    if (!window.confirm(question)) return;
    try {
      await board('delete', { p_id: entry.id });
      if (entry.title) topic = null;
      await refresh();
    } catch (failure) {
      report(failure);
    }
  }

  function renderBody(body) {
    const paragraph = make('p', '', 'hidden-board-text');
    const text = body || '';
    let cursor = 0;
    for (const match of text.matchAll(/\bhttps?:\/\/[^\s<>"'“”‘’]+/gi)) {
      let url = match[0].replace(/[.,;:!?…]+$/u, '');
      for (const [open, close] of [['(', ')'], ['[', ']'], ['{', '}']]) {
        while (url.endsWith(close) && url.split(close).length > url.split(open).length) {
          url = url.slice(0, -1);
        }
      }
      if (!URL.canParse(url)) continue;
      const link = make('a', url);
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      paragraph.append(text.slice(cursor, match.index), link);
      cursor = match.index + url.length;
    }
    paragraph.append(text.slice(cursor));
    return paragraph;
  }

  function entryCard(entry) {
    const card = make('article', '', 'hidden-board-panel');
    if (entry.title) card.append(make('h2', entry.title, 'hidden-board-title'));
    card.append(metadata(entry), renderBody(entry.body));
    if (entry.image) {
      const image = make('img', '', 'hidden-board-post-image');
      image.src = 'data:image/webp;base64,' + entry.image;
      image.alt = entry.title ? 'Study image for ' + entry.title : 'Attached image';
      image.loading = 'lazy';
      card.append(image);
    }
    if (entry.can_manage) {
      card.append(actions(button('Edit', () => writeForm('edit', entry)), button('Delete', () => remove(entry))));
    }
    return card;
  }

  function openTopic(id) {
    topic = id;
    replyOffset = 0;
    return refresh();
  }

  function categoryNav(sidebar = false) {
    const nav = make('div', '', sidebar ? 'hidden-board-category-list' : 'hidden-board-category-tabs');
    for (const item of [{ id: '', label: 'ALL' }, ...categories]) {
      const link = make('a', '', 'hidden-board-category-link');
      link.href = item.id ? '#' + item.id : '#all';
      if (categoryId === item.id) link.setAttribute('aria-current', 'page');
      const label = make('span', item.label);
      if (item.id) label.lang = 'ko';
      const heading = make('span', '', 'hidden-board-category-heading');
      heading.append(label);
      if (!sidebar && categoryStats) {
        const info = categoryStats[item.id || 'all'];
        const count = info?.count ?? 0;
        const number = make('span', String(count), 'hidden-board-category-count');
        number.setAttribute('aria-label', count + (count === 1 ? ' post' : ' posts'));
        heading.append(number);
        if (info?.recent) {
          const badge = make('span', 'NEW', 'hidden-board-category-new');
          badge.setAttribute('aria-label', 'New post in the last 24 hours');
          heading.append(badge);
        }
      }
      if (sidebar && item.weight) heading.append(make('strong', item.weight + '%'));
      link.append(heading);
      if (sidebar && item.detail) {
        link.append(make('span', item.title, 'hidden-board-category-title'),
          make('span', item.detail, 'hidden-board-category-detail'));
      }
      link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (categoryId !== item.id) {
          history.pushState(null, '', link.hash);
          changeCategory();
        } else if (topic) openTopic(null);
      });
      nav.append(link);
    }
    return nav;
  }

  function renderSidebar() {
    document.querySelector('#hidden-board-sidebar').replaceChildren(categoryNav(true));
  }

  function changeCategory() {
    const next = routedCategory();
    if (categoryId === next) return;
    categoryId = next;
    postOffset = 0;
    renderSidebar();
    openTopic(null);
  }

  function renderList(posts) {
    const list = make('div', '', 'hidden-board-panel');
    list.id = 'hidden-board-post-list';
    list.tabIndex = -1;
    if (!posts.length) list.append(make('p', 'No posts in this category yet.'));
    for (const post of posts.slice(0, 20)) {
      const row = make('button', '', 'hidden-board-row');
      row.type = 'button';
      const comments = post.reply_count + (post.reply_count === 1 ? ' comment' : ' comments');
      const label = categoryFor(post.category)?.label;
      row.append(make('strong', post.title, 'hidden-board-title'),
        metadata(post, [label, comments].filter(Boolean).join(' · ')));
      row.addEventListener('click', () => openTopic(post.id));
      list.append(row);
    }
    const top = make('nav');
    top.setAttribute('aria-label', 'Filter posts by category');
    top.append(categoryNav());
    const room = categoryFor(categoryId);
    const description = make('div', '', 'hidden-board-room');
    if (room) {
      description.append(make('h2', room.label + ' · ' + room.weight + '%'),
        make('p', room.title, 'hidden-board-category-title'),
        make('p', room.detail, 'hidden-board-category-detail'));
    }
    const composer = make('div', '', 'hidden-board-panel');
    composer.id = 'hidden-board-composer';
    composer.hidden = true;
    let initialized = false;
    const toggle = button('New post', async () => {
      const opening = composer.hidden;
      composer.hidden = !opening;
      toggle.setAttribute('aria-expanded', String(opening));
      if (!opening) return;
      if (!initialized) {
        initialized = true;
        await writeForm('post', null, composer);
      }
      if (composer.isConnected && !composer.hidden) composer.querySelector('input')?.focus();
    }, true);
    toggle.setAttribute('aria-controls', composer.id);
    toggle.setAttribute('aria-expanded', 'false');
    content.replaceChildren(top, ...(room ? [description] : []), toggle, composer, list,
      postPagination(posts));
  }

  function renderTopic({ post, replies }) {
    const toolbar = make('div', '', 'hidden-board-topic-toolbar');
    const read = button('Read', () => openReadDialog(post.id), true);
    const unread = button('Unread', async () => {
      read.disabled = unread.disabled = true;
      try {
        await calendar.unrecord(post.id, guest);
        if (topic === post.id) status.textContent = 'Marked as unread.';
      } catch (failure) {
        if (failure.code === 'locked') lockBoard();
        else if (topic === post.id) report(failure);
      } finally {
        read.disabled = unread.disabled = false;
      }
    });
    toolbar.append(button('Back to posts', () => openTopic(null)),
      actions(read, unread));
    content.replaceChildren(toolbar, entryCard(post),
      make('h2', 'Comments'), button('Write a comment', () => writeForm('reply'), true),
      ...replies.slice(0, 20).map(entryCard),
      pagination(replies, replyOffset, offset => { replyOffset = offset; refresh(); }));
  }

  function openReadDialog(postId) {
    const { box, form } = dialog('Mark as read');
    const name = field(form, 'Your name', 'input', { required: true, maxLength: 60, autocomplete: 'name' });
    form.append(make('p', 'Your name and read date will appear on the board calendar.', 'hidden-board-meta'));
    submit(form, 'Save', button('Cancel', () => box.close()), async () => {
      if (!name.value.trim()) throw new Error(messages.invalid_name);
      try {
        await calendar.record(postId, name.value.trim(), guest);
        box.close();
      } catch (failure) {
        if (failure.code === 'locked') {
          box.close();
          lockBoard();
        } else {
          throw failure;
        }
      }
    });
    box.showModal();
    name.focus();
  }

  async function refresh(scrollToPosts = false) {
    if (!entryName) return;
    const request = ++currentRequest;
    const reading = topic;
    status.textContent = 'Loading…';
    try {
      const [data, stats] = await Promise.all([
        board(reading ? 'read' : 'list', {
          p_id: reading, p_offset: reading ? replyOffset : postOffset,
          p_category: reading ? null : categoryId || null
        }),
        rpc('category_stats', { p_token: token }).catch(() => null)
      ]);
      if (request !== currentRequest) return;
      if (stats) categoryStats = stats;
      if (!reading && !data.length && postOffset > 0) {
        const count = stats?.[categoryId || 'all']?.count ?? 0;
        postOffset = count ? Math.min(postOffset - 20, (Math.ceil(count / 20) - 1) * 20) : 0;
        return refresh(scrollToPosts);
      }
      if (reading) renderTopic(data);
      else renderList(data);
      content.hidden = false;
      if (scrollToPosts && !reading) {
        const list = document.querySelector('#hidden-board-post-list');
        list.focus({ preventScroll: true });
        list.scrollIntoView({ block: 'start' });
      }
      chat ??= window.startHiddenBoardChat?.(rpc, token, lockBoard, entryName);
      calendar ??= window.startHiddenBoardCalendar({ rpc, token, make, button, onLocked: lockBoard, entryName });
      calendar.show(reading);
      status.textContent = '';
    } catch (failure) {
      if (request !== currentRequest) return;
      if (failure.code === 'missing' && reading) {
        await openTopic(null);
        status.textContent = failure.message;
      } else report(failure);
    }
  }

  document.querySelector('.hidden-board-title-link').addEventListener('click', event => {
    if (!token || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== '#all') history.pushState(null, '', '#all');
    categoryId = '';
    postOffset = 0;
    renderSidebar();
    openTopic(null);
  });
  renderSidebar();
  window.addEventListener('popstate', changeCategory);
  window.addEventListener('hashchange', changeCategory);
  if (token && entryName) refresh();
  else if (token) requestEntryName();
  else unlock();
})();
