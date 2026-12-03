(() => {
  'use strict';

  window.startHiddenBoardChat = (rpc, token, onLocked, entryName) => {
    const visitor = Array.from(crypto.getRandomValues(new Uint8Array(32)),
      byte => byte.toString(16).padStart(2, '0')).join('');
    const name = number => 'Future CPT ' + number;
    const node = (tag, text = '', className = '') => {
      const element = document.createElement(tag);
      element.textContent = text;
      element.className = className;
      return element;
    };

    const widget = node('aside', '', 'cpt-chat');
    widget.setAttribute('aria-label', 'CPT group chat');
    const toggle = node('button', 'CPT Chat', 'cpt-chat-toggle');
    toggle.type = 'button';
    toggle.setAttribute('aria-controls', 'cpt-chat-panel');
    const panel = node('section', '', 'cpt-chat-panel');
    panel.id = 'cpt-chat-panel';
    panel.setAttribute('aria-labelledby', 'cpt-chat-title');
    const header = node('header');
    const title = node('h2', 'CPT Chat');
    title.id = 'cpt-chat-title';
    const close = node('button', '−', 'cpt-chat-close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Minimize chat');
    header.append(title, close);
    const presence = node('details', '', 'cpt-chat-presence');
    presence.open = true;
    const summary = node('summary', 'Connecting…');
    const visitors = node('ul');
    presence.append(summary, visitors);
    const log = node('div', '', 'cpt-chat-log');
    log.setAttribute('role', 'log');
    log.setAttribute('aria-label', 'Chat messages');
    log.tabIndex = 0;
    const feedback = node('p', '', 'cpt-chat-feedback');
    feedback.setAttribute('role', 'status');
    const form = node('form');
    const input = node('input');
    input.placeholder = 'Write a message…';
    input.setAttribute('aria-label', 'Message');
    input.maxLength = 500;
    input.required = true;
    input.autocomplete = 'off';
    const send = node('button', 'Send');
    send.disabled = true;
    form.append(input, send);
    panel.append(header, presence, log, feedback, form);
    widget.append(panel, toggle);
    document.body.append(widget);

    const onlineCount = node('div', '', 'hidden-board-online-count');
    onlineCount.setAttribute('role', 'status');
    onlineCount.setAttribute('aria-live', 'polite');
    const gallery = document.querySelector('.hidden-board-gallery');
    gallery?.before(onlineCount);
    function showOnlineCount(count) {
      const label = Number.isInteger(count) ? count + ' online now' : 'Connecting…';
      onlineCount.dataset.state = Number.isInteger(count) ? 'online' : 'pending';
      if (onlineCount.textContent !== label) onlineCount.textContent = label;
    }
    showOnlineCount();

    let stopped = false;
    let away = false;
    let ready = false;
    let sending = false;
    let timer;
    let requested = false;
    let request;
    let messageSignature;
    let visitorSignature;
    const params = action => ({ p_token: token, p_visitor: visitor, p_action: action, p_body: null, p_name: entryName });

    function render(data) {
      const nextVisitors = JSON.stringify([data.visitor, data.online, data.names]);
      if (visitorSignature !== nextVisitors) {
        visitorSignature = nextVisitors;
        visitors.replaceChildren(...data.online.map(number => {
          const row = node('li');
          row.append(node('span', (data.names?.[number] || name(number)) + (number === data.visitor ? ' (you)' : '')),
            node('span', 'Online', 'cpt-chat-online'));
          return row;
        }));
      }
      showOnlineCount(data.online.length);
      summary.textContent = data.online.length + ' online';
      toggle.textContent = 'CPT Chat · ' + summary.textContent;
      if (!data.messages) return;
      const nextMessages = data.messages.map(message => message.id).join(',');
      if (nextMessages === messageSignature) return;
      const pinned = messageSignature === undefined || log.scrollHeight - log.scrollTop - log.clientHeight < 48;
      messageSignature = nextMessages;
      log.replaceChildren(...data.messages.map(message => {
        const row = node('article');
        const time = node('time', new Date(message.created_at).toLocaleTimeString([], {
          hour: 'numeric', minute: '2-digit'
        }));
        time.dateTime = message.created_at;
        row.append(node('strong', message.sender_name || name(message.sender)), time, node('p', message.body));
        return row;
      }));
      if (!data.messages.length) log.append(node('p', 'No recent messages. Start the conversation.'));
      if (pinned) log.scrollTop = log.scrollHeight;
    }

    function setOpen(open) {
      toggle.hidden = open;
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (open) {
        if (messageSignature !== undefined) log.scrollTop = log.scrollHeight;
        poll();
        close.focus();
      }
    }

    function poll() {
      clearTimeout(timer);
      if (stopped || away) return;
      if (request) {
        requested = true;
        return;
      }
      request = rpc('chat', params(panel.hidden ? 'heartbeat' : 'sync'))
        .then(data => {
          if (stopped || away) return;
          render(data);
          if (!ready) feedback.textContent = '';
          ready = true;
          send.disabled = sending;
        })
        .catch(failure => {
          if (stopped || away) return;
          if (failure.code === 'locked') return onLocked();
          ready = false;
          send.disabled = true;
          showOnlineCount();
          summary.textContent = 'Reconnecting…';
          toggle.textContent = 'CPT Chat · Reconnecting…';
          feedback.textContent = 'Chat disconnected. Reconnecting…';
          visitors.replaceChildren();
          visitorSignature = undefined;
        })
        .finally(() => {
          request = null;
          if (stopped || away) return;
          const delay = requested ? 0 : panel.hidden || document.hidden ? 12000 : 2500;
          requested = false;
          timer = setTimeout(poll, delay);
        });
    }

    function leave() {
      away = true;
      showOnlineCount();
      clearTimeout(timer);
      // Keep the final request alive after navigation. The server also expires stale visits.
      const key = window.TYC_SUPABASE_PUBLISHABLE_KEY;
      void fetch(window.TYC_SUPABASE_URL + '/rest/v1/rpc/tyc_hidden_board_chat', {
        method: 'POST', keepalive: true,
        headers: { apikey: key, 'Content-Type': 'application/json' },
        body: JSON.stringify(params('leave'))
      }).catch(() => {});
    }

    function resume() {
      away = false;
      poll();
    }

    form.addEventListener('submit', async event => {
      event.preventDefault();
      const body = input.value.trim();
      if (!body || !ready || sending || stopped) return;
      sending = true;
      send.disabled = true;
      feedback.textContent = '';
      try {
        if (request) await request;
        if (stopped || away || !ready) return;
        await rpc('chat', { ...params('send'), p_body: body });
        if (input.value.trim() === body) input.value = '';
        poll();
        input.focus();
      } catch (failure) {
        if (failure.code === 'locked') onLocked();
        else feedback.textContent = failure.code === 'rate_limit'
          ? 'Wait a moment before sending again.' : 'Message could not be sent. Try again.';
      } finally {
        sending = false;
        send.disabled = !ready;
      }
    });

    toggle.addEventListener('click', () => setOpen(true));
    close.addEventListener('click', () => { setOpen(false); toggle.focus(); });
    window.addEventListener('pagehide', leave);
    window.addEventListener('pageshow', resume);
    document.addEventListener('visibilitychange', poll);
    setOpen(false);
    poll();
    return {
      stop() {
        stopped = true;
        leave();
        window.removeEventListener('pagehide', leave);
        window.removeEventListener('pageshow', resume);
        document.removeEventListener('visibilitychange', poll);
        onlineCount.remove();
        widget.remove();
      }
    };
  };
})();
