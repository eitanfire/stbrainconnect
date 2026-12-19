// Email links: clicking copies the address and offers Gmail, Outlook or the mail app, instead of
// firing mailto: at whatever desktop app happens to be the default. Links keep their mailto: href
// so they still work if this script doesn't load.
(function () {
  var css = `
    .email-pop {
      position: fixed; z-index: 1000; min-width: 260px; max-width: calc(100vw - 32px);
      padding: 14px 16px; background: #fff; color: #1F1F1F;
      border: 2.5px solid #1F1F1F; border-radius: 6px; box-shadow: 3px 3px 0 #1F1F1F;
      font: 14px/1.5 "IBM Plex Mono", ui-monospace, Menlo, monospace; text-align: left;
    }
    .email-pop p { margin: 0 0 10px; font-weight: 700; overflow-wrap: anywhere; }
    .email-pop .addr { user-select: all; }
    .email-pop .opts { display: flex; flex-wrap: wrap; gap: 6px 14px; padding-top: 10px; border-top: 1.5px dashed #BDBDB9; }
    .email-pop .opts span { color: #4A4A48; }
    .email-pop a { color: #1F1F1F; text-underline-offset: 3px; }
    .email-pop a:focus-visible { outline: 3px solid #1F1F1F; outline-offset: 2px; }
  `;
  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  var pop = null, trigger = null, openY = 0, openW = 0;

  function close() {
    if (!pop) return;
    pop.remove(); pop = null;
    if (trigger) { trigger.setAttribute('aria-expanded', 'false'); trigger.focus({ preventScroll: true }); trigger = null; }
  }

  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) {
      // if the browser never answers, show the address instead of hanging on "Copying…"
      var timeout = new Promise(function (resolve) { setTimeout(function () { resolve(false); }, 1500); });
      var write = navigator.clipboard.writeText(text).then(function () { return true; }, function () { return false; });
      return Promise.race([write, timeout]);
    }
    var t = document.createElement('textarea');
    t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select();
    var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
    t.remove();
    return Promise.resolve(ok);
  }

  function link(label, href) {
    var a = document.createElement('a');
    a.textContent = label; a.href = href;
    if (href.indexOf('http') === 0) { a.target = '_blank'; a.rel = 'noopener'; }
    a.addEventListener('click', close);
    return a;
  }

  function open(el) {
    var addr = el.dataset.email;
    var subj = el.dataset.subject || '';
    var to = encodeURIComponent(addr), su = encodeURIComponent(subj);

    pop = document.createElement('div');
    pop.className = 'email-pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Email ' + addr);

    var msg = document.createElement('p');
    msg.setAttribute('aria-live', 'polite');
    msg.textContent = 'Copying…';
    pop.appendChild(msg);

    var opts = document.createElement('div');
    opts.className = 'opts';
    var lead = document.createElement('span'); lead.textContent = 'Open in:';
    opts.appendChild(lead);
    opts.appendChild(link('Gmail', 'https://mail.google.com/mail/?view=cm&fs=1&to=' + to + (su ? '&su=' + su : '')));
    opts.appendChild(link('Outlook', 'https://outlook.office.com/mail/deeplink/compose?to=' + to + (su ? '&subject=' + su : '')));
    opts.appendChild(link('Mail app', 'mailto:' + addr + (su ? '?subject=' + su : '')));
    pop.appendChild(opts);
    document.body.appendChild(pop);

    // place below the link, kept inside the viewport
    var r = el.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    var left = Math.min(Math.max(16, r.left + r.width / 2 - w / 2), window.innerWidth - w - 16);
    var top = r.bottom + 10;
    if (top + h > window.innerHeight - 16) top = Math.max(16, r.top - h - 10);
    pop.style.left = left + 'px'; pop.style.top = top + 'px';

    trigger = el; openY = window.scrollY; openW = window.innerWidth;
    el.setAttribute('aria-expanded', 'true');
    opts.querySelector('a').focus({ preventScroll: true });

    copy(addr).then(function (ok) {
      if (!pop) return;
      msg.textContent = '';
      if (ok) {
        msg.appendChild(document.createTextNode('✓ Copied '));
      } else {
        msg.appendChild(document.createTextNode('Copy this address: '));
      }
      var s = document.createElement('span'); s.className = 'addr'; s.textContent = addr;
      msg.appendChild(s);
      opts.querySelector('a').focus({ preventScroll: true });
    });
  }

  document.querySelectorAll('[data-email]').forEach(function (el) {
    el.setAttribute('aria-haspopup', 'dialog');
    el.setAttribute('aria-expanded', 'false');
    el.addEventListener('click', function (e) {
      e.preventDefault();
      var same = trigger === el;
      close();
      if (!same) open(el);
    });
  });

  document.addEventListener('click', function (e) {
    if (pop && !pop.contains(e.target) && !(trigger && trigger.contains(e.target))) close();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  // close on a real scroll or width change, not on the small ones browsers fire on their own
  window.addEventListener('resize', function () { if (pop && window.innerWidth !== openW) close(); });
  window.addEventListener('scroll', function () { if (pop && Math.abs(window.scrollY - openY) > 40) close(); }, { passive: true });
})();
