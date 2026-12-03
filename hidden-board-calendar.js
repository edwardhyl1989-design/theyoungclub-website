(() => {
  'use strict';

  const dateLabel = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
  const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const boardDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Los_Angeles' });
  const dateKey = date => date.toISOString().slice(0, 10);

  window.startHiddenBoardCalendar = ({ rpc, token, make, button, onLocked }) => {
    const widget = make('aside', '', 'cpt-calendar');
    widget.setAttribute('aria-label', 'Live reading calendar');
    const toggle = button('Reading calendar', () => {
      panel.hidden = !panel.hidden;
      toggle.setAttribute('aria-expanded', String(!panel.hidden));
      toggle.textContent = panel.hidden ? 'Reading calendar +' : 'Reading calendar −';
      if (!panel.hidden) void refresh();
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
        widget.remove();
      }
    };
  };
})();
