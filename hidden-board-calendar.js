(() => {
  'use strict';

  const dateLabel = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
  const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const boardDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Los_Angeles' });
  const dateKey = date => date.toISOString().slice(0, 10);


  function startAssignments({ rpc, token, make, button, onLocked, entryName, panel, onDueToday }) {
    const root = make('section', '', 'cpt-assignments');
    root.setAttribute('aria-label', 'Assignments');
    const head = make('div', '', 'cpt-assignment-head');
    const list = make('div', '', 'cpt-assignment-list');
    const alert = make('p', '', 'cpt-assignment-alert');
    alert.setAttribute('role', 'status');
    alert.hidden = true;
    function dueLabel(value, today) {
      if (!value) return null;
      const state = value === today ? 'today' : value < today ? 'past' : 'future';
      const formatted = dateLabel.format(new Date(value + 'T00:00:00Z'));
      const label = make('span', (state === 'today' ? 'DUE TODAY · ' : state === 'past' ? 'Due date passed · ' : 'Due · ') + formatted, 'cpt-assignment-due');
      label.dataset.state = state;
      return label;
    }
    const status = make('p', '', 'cpt-calendar-feedback');
    status.setAttribute('role', 'status');
    let offset = 0, stopped = false, version = 0, active = null;
    const call = (action, args = {}) => rpc('assignment_v2', { p_token: token, p_action: action, ...args });
    const date = value => new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
    const fail = (error, target) => {
      if (stopped) return;
      if (error.code === 'locked') { active?.close(); onLocked(); }
      else target.textContent = error.message || 'Could not sync assignments.';
    };
    function modal(heading) {
      active?.close();
      const box = make('dialog', '', 'hidden-board-dialog cpt-assignment-dialog');
      const title = make('h2', heading);
      title.id = 'cpt-assignment-dialog-title';
      box.setAttribute('aria-labelledby', title.id);
      const bar = make('div', '', 'cpt-assignment-head');
      const body = make('div', '', 'cpt-assignment-body');
      const close = button('Close', () => box.close());
      bar.append(title, close);
      box.append(bar, body);
      document.body.append(box);
      active = box;
      box.addEventListener('close', () => { if (active === box) active = null; box.remove(); }, { once: true });
      box.showModal();
      return { box, body, title };
    }
    function field(form, labelText, tag, maxLength, rows) {
      const label = make('label', labelText);
      const input = make(tag);
      input.required = true;
      input.maxLength = maxLength;
      if (rows) input.rows = rows;
      label.append(input);
      form.append(label);
      return input;
    }
    function formSubmit(form, label, callback) {
      const feedback = make('p', '', 'cpt-calendar-feedback');
      feedback.setAttribute('role', 'status');
      const save = button(label, null, true);
      save.type = 'submit';
      form.append(save, feedback);
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (save.disabled || stopped) return;
        save.disabled = true;
        feedback.textContent = '';
        try { await callback(); } catch (error) { fail(error, feedback); }
        finally { save.disabled = false; }
      });
    }
    function newPost() {
      const { box, body } = modal('New assignment');
      const form = make('form', '', 'hidden-board-form');
      const title = field(form, 'Title', 'input', 150);
      const message = field(form, 'Assignment instructions', 'textarea', 10000, 6);
      const deadline = field(form, 'Due date (optional · Pacific Time)', 'input', 10);
      deadline.type = 'date';
      deadline.required = false;
      deadline.min = boardDate.format();
      deadline.max = '9999-12-31';
      form.append(make('p', 'Posting as ' + entryName, 'hidden-board-meta'));
      formSubmit(form, 'Publish', async () => {
        if (!title.value.trim() || !message.value.trim()) throw new Error('Enter a title and assignment.');
        const result = await call('post', { p_title: title.value.trim(), p_body: message.value.trim(), p_name: entryName, p_due_date: deadline.value || null });
        if (stopped) return;
        box.close();
        offset = 0;
        void refresh();
        void openAssignment(result.id);
      });
      body.append(form);
      title.focus();
    }
    async function openAssignment(id) {
      const { box, body, title } = modal('Assignment');
      const content = make('div');
      const comments = make('section', '', 'cpt-assignment-comments');
      const feedback = make('p', 'Loading…', 'cpt-calendar-feedback');
      feedback.setAttribute('role', 'status');
      body.append(content, comments, feedback);
      let commentOffset = 0, request = 0;
      let initialized = false;
      async function load() {
        const current = ++request;
        try {
          const data = await call('read', { p_id: id, p_offset: commentOffset });
          if (stopped || !box.open || current !== request) return;
          const a = data.assignment;
          if (!initialized) {
            title.textContent = a.title;
            content.append(make('p', a.author + ' · ' + date(a.created_at), 'hidden-board-meta'),
              make('p', a.body, 'cpt-assignment-text'));
            const deadline = dueLabel(a.due_date, data.today);
            if (deadline) content.prepend(deadline);
            const form = make('form', '', 'hidden-board-form');
            const answer = field(form, 'Your answer / comment', 'textarea', 10000, 4);
            form.append(make('p', 'Replying as ' + entryName, 'hidden-board-meta'));
            formSubmit(form, 'Post comment', async () => {
              if (!answer.value.trim()) throw new Error('Enter your answer.');
              await call('comment', { p_id: id, p_body: answer.value.trim(), p_name: entryName });
              answer.value = '';
              await load();
              void refresh();
            });
            body.append(form);
            initialized = true;
          }
          const rows = data.comments;
          comments.replaceChildren(make('h3', 'Comments'));
          if (!rows.length) comments.append(make('p', 'No comments yet.', 'cpt-calendar-empty'));
          for (const c of rows.slice(0, 50)) {
            const item = make('article', '', 'cpt-assignment-comment');
            item.append(make('strong', c.author), make('small', date(c.created_at), 'hidden-board-meta'),
              make('p', c.body, 'cpt-assignment-text'));
            comments.append(item);
          }
          if (commentOffset || rows.length > 50) {
            const nav = make('div', '', 'cpt-assignment-head');
            const prev = button('Previous', () => { commentOffset = Math.max(0, commentOffset - 50); void load(); });
            const next = button('Next', () => { commentOffset += 50; void load(); });
            prev.disabled = commentOffset === 0;
            next.disabled = rows.length <= 50;
            nav.append(prev, next);
            comments.append(nav);
          }
          feedback.textContent = '';
        } catch (error) { if (box.open && current === request) fail(error, feedback); }
      }
      await load();
    }
    async function refresh() {
      if (stopped || document.hidden) return;
      const current = ++version;
      try {
        const data = await call('list', { p_offset: offset });
        if (stopped || current !== version) return;
        const rows = data.rows;
        const count = Number(data.due_today) || 0;
        const message = count ? (count === 1 ? '1 assignment is due today!' : count + ' assignments are due today!') : '';
        if (alert.textContent !== message) alert.textContent = message;
        alert.hidden = !count;
        onDueToday(count);
        list.replaceChildren();
        if (!rows.length) list.append(make('p', 'No assignments yet.', 'cpt-calendar-empty'));
        for (const item of rows.slice(0, 20)) {
          const row = button('', () => void openAssignment(item.id));
          row.classList.add('cpt-assignment-row');
          row.append(make('strong', item.title), make('small', item.author + ' · ' + item.comment_count + ' comments'));
          const deadline = dueLabel(item.due_date, data.today);
          if (deadline) row.append(deadline);
          list.append(row);
        }
        if (offset || rows.length > 20) {
          const nav = make('div', '', 'cpt-assignment-head');
          const prev = button('‹', () => { offset = Math.max(0, offset - 20); void refresh(); });
          const next = button('›', () => { offset += 20; void refresh(); });
          prev.disabled = offset === 0;
          next.disabled = rows.length <= 20;
          nav.append(prev, make('span', 'Page ' + (offset / 20 + 1)), next);
          list.append(nav);
        }
        status.textContent = '';
      } catch (error) { if (current === version) fail(error, status); }
    }
    head.append(make('h3', 'Assignment'), button('Post', newPost, true));
    root.append(head, alert, list, status);
    panel.append(root);
    const timer = setInterval(refresh, 10000);
    document.addEventListener('visibilitychange', refresh);
    void refresh();
    return { refresh, stop() {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      active?.close();
      root.remove();
    } };
  }

  window.startHiddenBoardCalendar = ({ rpc, token, make, button, onLocked, entryName }) => {
    const widget = make('aside', '', 'cpt-calendar');
    widget.setAttribute('aria-label', 'Live reading calendar');
    let dueToday = 0;
    function updateToggle() {
      const label = 'Reading calendar' + (dueToday ? ' · ' + dueToday + ' due today' : '') + (panel.hidden ? ' +' : ' −');
      if (toggle.textContent !== label) toggle.textContent = label;
      toggle.dataset.dueToday = String(dueToday > 0);
    }
    const toggle = button('Reading calendar', () => {
      panel.hidden = !panel.hidden;
      toggle.setAttribute('aria-expanded', String(!panel.hidden));
      updateToggle();
      if (!panel.hidden) { void refresh(); void assignments.refresh(); }
    });
    toggle.classList.add('cpt-calendar-toggle');
    toggle.textContent = 'Reading calendar −';
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-controls', 'cpt-calendar-panel');

    const panel = make('div', '', 'cpt-calendar-panel');
    panel.id = 'cpt-calendar-panel';
    const scope = make('p', '', 'cpt-calendar-scope');
    const nav = make('div', '', 'cpt-calendar-nav');
    const label = make('strong');
    const previous = button('‹', () => changeMonth(-1));
    const next = button('›', () => changeMonth(1));
    previous.setAttribute('aria-label', 'Previous month');
    next.setAttribute('aria-label', 'Next month');
    nav.append(previous, label, next);
    const weekdays = make('div', '', 'cpt-calendar-grid cpt-calendar-weekdays');
    for (const day of ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']) weekdays.append(make('span', day));
    const days = make('div', '', 'cpt-calendar-grid');
    const detail = make('div', '', 'cpt-calendar-detail');
    const dayLabel = make('h3');
    const entries = make('ul');
    const feedback = make('p', '', 'cpt-calendar-feedback');
    feedback.setAttribute('role', 'status');
    detail.append(dayLabel, entries, feedback);
    panel.append(scope, nav, weekdays, days, detail);
    widget.append(toggle, panel);
    document.body.append(widget);
    const assignments = startAssignments({ rpc, token, make, button, onLocked, entryName, panel,
      onDueToday(count) { dueToday = count; updateToggle(); } });

    let post = null;
    let today = boardDate.format();
    let selected = today;
    let month = today.slice(0, 7) + '-01';
    let records = [];
    let rendered = '';
    let requestVersion = 0;
    let stopped = false;
    let saving = false;

    function render() {
      const signature = JSON.stringify([month, selected, today, records]);
      if (signature === rendered) return;
      rendered = signature;
      const first = new Date(month + 'T00:00:00Z');
      const marked = new Set(records.map(record => record.date));
      label.textContent = monthLabel.format(first);
      const focused = days.contains(document.activeElement);
      days.replaceChildren();
      for (let i = 0; i < first.getUTCDay(); i++) days.append(make('span'));
      for (const day = new Date(first); day.getUTCMonth() === first.getUTCMonth(); day.setUTCDate(day.getUTCDate() + 1)) {
        const key = dateKey(day);
        const checked = marked.has(key);
        const cell = button(String(day.getUTCDate()), () => {
          selected = key;
          render();
        });
        cell.setAttribute('aria-label', dateLabel.format(day) + (checked ? ', read activity' : ''));
        cell.setAttribute('aria-pressed', String(key === selected));
        if (key === today) cell.setAttribute('aria-current', 'date');
        const mark = make('span', checked ? '✓' : '', 'cpt-calendar-check');
        mark.setAttribute('aria-hidden', 'true');
        cell.append(mark);
        days.append(cell);
        if (focused && key === selected) cell.focus();
      }

      dayLabel.textContent = dateLabel.format(new Date(selected + 'T00:00:00Z'));
      const dayRecords = records.filter(record => record.date === selected);
      entries.replaceChildren(...dayRecords.map(record => {
        const row = make('li');
        row.append(make('span', '✓', 'cpt-calendar-check'), make('strong', record.name));
        if (record.title) row.append(make('small', record.title));
        return row;
      }));
      if (!dayRecords.length) entries.append(make('li', 'No reads recorded.', 'cpt-calendar-empty'));
    }

    function update(data) {
      if (selected === today && month === today.slice(0, 7) + '-01' && today !== data.today) {
        selected = data.today;
      }
      today = data.today;
      selected = data.recorded_date || selected;
      month = data.recorded_date ? data.month : selected.slice(0, 7) + '-01';
      records = data.month === month ? data.receipts : [];
      feedback.textContent = '';
      render();
      if (data.month !== month) void refresh();
    }

    async function refresh() {
      if (stopped || saving || panel.hidden || document.hidden) return;
      const request = ++requestVersion;
      try {
        const data = await rpc('reading_calendar', { p_token: token, p_month: month, p_post: post });
        if (!stopped && request === requestVersion) update(data);
      } catch (failure) {
        if (stopped || request !== requestVersion) return;
        if (failure.code === 'locked') onLocked();
        else feedback.textContent = 'Reading calendar could not sync. Retrying…';
      }
    }

    function changeMonth(step) {
      const first = new Date(month + 'T00:00:00Z');
      first.setUTCMonth(first.getUTCMonth() + step);
      month = dateKey(first);
      selected = month === today.slice(0, 7) + '-01' ? today : month;
      records = [];
      render();
      void refresh();
    }

    const timer = setInterval(refresh, 10000);
    document.addEventListener('visibilitychange', refresh);
    return {
      show(postId) {
        if (postId === post && rendered) return;
        post = postId;
        requestVersion++;
        scope.textContent = post ? 'This post · Live' : 'All posts · Live';
        records = [];
        render();
        void refresh();
      },
      async record(postId, readerName, guest) {
        saving = true;
        requestVersion++;
        try {
          const data = await rpc('reading_calendar', {
            p_token: token, p_month: null, p_post: postId, p_name: readerName, p_guest: guest
          });
          if (!stopped && post === postId) {
            if (panel.hidden) toggle.click();
            update(data);
          }
        } finally {
          saving = false;
          if (post !== postId) void refresh();
        }
      },
      async unrecord(postId, guest) {
        saving = true;
        const request = ++requestVersion;
        try {
          const data = await rpc('mark_unread', {
            p_token: token, p_month: month, p_post: postId, p_guest: guest
          });
          if (!stopped && request === requestVersion) update(data);
        } finally {
          saving = false;
          if (request !== requestVersion) void refresh();
        }
      },
      stop() {
        stopped = true;
        clearInterval(timer);
        document.removeEventListener('visibilitychange', refresh);
        assignments.stop();
        widget.remove();
      }
    };
  };
})();
