(() => {
  'use strict';

  const star = document.querySelector('.hidden-board-star');
  const content = document.querySelector('#hidden-board-content');
  if (!star && !content) return;

  const tokenKey = 'tyc-hidden-board-access';
  const guestKey = 'tyc-hidden-board-author';
  const messages = {
    invalid_pin: 'That password is incorrect.',
    rate_limit: 'Too many attempts. Please try again in a few minutes.',
    unavailable: 'The board is temporarily unavailable.',
    locked: 'Enter the password to continue.',
    missing: 'This post is no longer available.',
    permission: 'You can only change content you own.',
    invalid: 'Check the title and message, then try again.',
    identity: 'Enable browser storage to post as a guest.'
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
  let token = readStorage('sessionStorage', tokenKey);
  let guest = readStorage('localStorage', guestKey);
  let topic = null;
  let postOffset = 0;
  let replyOffset = 0;
  let currentRequest = 0;
  let gate;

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
    const { box, form } = dialog('NASM CPT BOARD');
    gate = box;
    const pin = field(form, '4-digit password', 'input', {
      type: 'password', inputMode: 'numeric', pattern: '[0-9]{4}',
      maxLength: 4, required: true, autocomplete: 'off'
    });
    submit(form, 'Enter', button(content ? 'Back to Home' : 'Cancel', () => box.close()), async () => {
      const result = await rpc('unlock', { p_pin: pin.value });
      token = result.token;
      if (!saveStorage('sessionStorage', tokenKey, token) && star) {
        token = null;
        throw new Error('Enable browser storage to open the board from Home.');
      }
      box.close('entered');
      if (star) location.assign(star.href);
      else await refresh();
    });
    box.addEventListener('close', () => {
      if (content && box.returnValue !== 'entered') location.assign('index.html');
    }, { once: true });
    box.showModal();
    pin.focus();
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
      return await rpc('action', { p_token: token, p_guest: guest, p_action: action, ...params });
    } catch (failure) {
      if (failure.code === 'locked') {
        token = null;
        saveStorage('sessionStorage', tokenKey, null);
        content.hidden = true;
        content.replaceChildren();
      }
      throw failure;
    }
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

  async function writeForm(mode, entry) {
    if (!db) return report(new Error(messages.unavailable));
    const { data } = await db.auth.getSession();
    if (mode !== 'edit' && !data.session && !guest) return report(new Error(messages.identity));
    const labels = { post: 'New post', reply: 'Write a comment', edit: 'Edit ' + (entry?.title ? 'post' : 'comment') };
    const { box, form } = dialog(labels[mode]);
    const title = mode === 'post' || entry?.title
      ? field(form, 'Title', 'input', { required: true, maxLength: 150, value: entry?.title || '' })
      : null;
    const name = mode !== 'edit' && !data.session
      ? field(form, 'Display name (optional)', 'input', { maxLength: 40, placeholder: 'Guest' })
      : null;
    const body = field(form, 'Message', 'textarea', {
      required: true, rows: mode === 'reply' ? 4 : 7, maxLength: 10000, value: entry?.body || ''
    });
    submit(form, mode === 'edit' ? 'Save changes' : mode === 'post' ? 'Publish' : 'Post comment',
      button('Cancel', () => box.close()), async () => {
        if (!body.value.trim() || (title && !title.value.trim())) throw new Error(messages.invalid);
        try {
          const result = await board(mode, {
            p_id: entry?.id || topic, p_title: title?.value, p_body: body.value, p_name: name?.value
          });
          box.close();
          if (mode === 'post') openTopic(result.id);
          else await refresh();
        } catch (failure) {
          if (failure.code === 'locked') {
            box.close();
            report(failure);
          } else throw failure;
        }
      });
    box.showModal();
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

  function entryCard(entry) {
    const card = make('article', '', 'hidden-board-panel');
    if (entry.title) card.append(make('h2', entry.title, 'hidden-board-title'));
    card.append(metadata(entry), make('p', entry.body, 'hidden-board-text'));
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

  function renderList(posts) {
    const list = make('div', '', 'hidden-board-panel');
    if (!posts.length) list.append(make('p', 'No posts yet.'));
    for (const post of posts.slice(0, 20)) {
      const row = make('button', '', 'hidden-board-row');
      row.type = 'button';
      row.append(make('strong', post.title, 'hidden-board-title'),
        metadata(post, post.reply_count + (post.reply_count === 1 ? ' comment' : ' comments')));
      row.addEventListener('click', () => openTopic(post.id));
      list.append(row);
    }
    content.replaceChildren(button('New post', () => writeForm('post'), true), list,
      pagination(posts, postOffset, offset => { postOffset = offset; refresh(); }));
  }

  function renderTopic({ post, replies }) {
    content.replaceChildren(button('Back to posts', () => openTopic(null)), entryCard(post),
      make('h2', 'Comments'), button('Write a comment', () => writeForm('reply'), true),
      ...replies.slice(0, 20).map(entryCard),
      pagination(replies, replyOffset, offset => { replyOffset = offset; refresh(); }));
  }

  async function refresh() {
    const request = ++currentRequest;
    const reading = topic;
    status.textContent = 'Loading…';
    try {
      const data = await board(reading ? 'read' : 'list', {
        p_id: reading, p_offset: reading ? replyOffset : postOffset
      });
      if (request !== currentRequest) return;
      if (reading) renderTopic(data);
      else renderList(data);
      content.hidden = false;
      status.textContent = '';
    } catch (failure) {
      if (request !== currentRequest) return;
      if (failure.code === 'missing' && reading) {
        await openTopic(null);
        status.textContent = failure.message;
      } else report(failure);
    }
  }

  if (token) refresh();
  else unlock();
})();
