/* AUREL · progressive enhancements. No analytics, storage, network form submission or dependencies. */
(() => {
  'use strict';
  const all = (node, selector) => Array.from(node.querySelectorAll(selector));
  const owned = (node, selector, scope) => all(node, selector).filter(el => el.closest(scope) === node);
  const number = n => String(n).padStart(2, '0');
  const wrap = (i, length) => ((i % length) + length) % length;
  const setCurrent = (el, active) => {
    el.classList.toggle('is-active', active);
    if (active) el.setAttribute('aria-current', 'true');
    else el.removeAttribute('aria-current');
  };
  const id = (node, value) => (node.id || (node.id = value));
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function reveal(node) {
    if (!motion.matches && node?.animate) node.animate([{ opacity: .63 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
  }
  const editing = el => el instanceof Element && el.closest('input, textarea, select, [contenteditable="true"]');
  const plainClick = evt => !evt.defaultPrevented && !evt.ctrlKey && !evt.metaKey && !evt.shiftKey && !evt.altKey && evt.button === 0;
  document.documentElement.classList.add('js');

  // Native page links remain navigable; only the narrow-screen disclosure is collapsible.
  for (const toggle of all(document, '[data-menu-toggle]')) {
    const menu = document.getElementById(toggle.getAttribute('aria-controls') || 'mobile-menu');
    if (!menu) continue;
    const narrow = () => toggle.getClientRects().length > 0 && getComputedStyle(toggle).visibility !== 'hidden';
    let open = false, previousNarrow = null;
    const show = value => {
      const isNarrow = narrow();
      open = isNarrow && value;
      document.body.classList.toggle('menu-open', open);
      menu.classList.toggle('is-open', open);
      menu.toggleAttribute('inert', isNarrow && !open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
      previousNarrow = isNarrow;
    };
    show(false);
    toggle.addEventListener('click', () => show(!open));
    menu.addEventListener('click', e => {
      if (e.target.closest('a[href]') && open) show(false);
    });
    document.addEventListener('pointerdown', e => {
      if (open && !menu.contains(e.target) && !toggle.contains(e.target)) show(false);
    });
    document.addEventListener('focusin', e => {
      if (open && !menu.contains(e.target) && !toggle.contains(e.target)) show(false);
    });
    document.addEventListener('keydown', e => {
      if (open && e.key === 'Escape') {
        e.preventDefault(); show(false); toggle.focus();
      }
    });
    window.addEventListener('resize', () => { if (previousNarrow !== narrow()) show(false); }, { passive: true });
  }

  // Buttons work without dragging. Swipe is an optional shortcut and never captures vertical scroll.
  function swipe(node, move) {
    let point = null, blockClickUntil = 0;
    node.addEventListener('touchstart', event => {
      if (node.matches('[data-carousel]') && event.target.closest('[data-carousel]') !== node) { point = null; return; }
      const touch = event.touches[0];
      point = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
    }, { passive: true });
    node.addEventListener('touchcancel', () => { point = null; }, { passive: true });
    node.addEventListener('touchend', event => {
      if (!point || event.touches.length || !event.changedTouches.length) { point = null; return; }
      const touch = event.changedTouches[0], dx = touch.clientX - point.x, dy = touch.clientY - point.y;
      point = null;
      if (Math.abs(dx) < 52 || Math.abs(dy) * 1.65 > Math.abs(dx)) return;
      blockClickUntil = performance.now() + 300;
      move(dx < 0 ? 1 : -1);
    }, { passive: true });
    node.addEventListener('click', e => {
      if (e.detail && performance.now() < blockClickUntil) { e.preventDefault(); e.stopPropagation(); }
    }, true);
  }

  for (const [ci, box] of all(document, '[data-carousel]').entries()) {
    const find = sel => owned(box, sel, '[data-carousel]');
    const slides = find('[data-slide]'), dots = find('[data-dot]');
    if (!slides.length) continue;
    const ctrls = [...find('[data-prev]'), ...find('[data-next]')];
    const counts = find('[data-count]');
    let current = Math.max(0, slides.findIndex(s => !s.hidden));
    slides.forEach((s, j) => {
      id(s, 'au-slide-' + ci + '-' + j);
      if (!s.hasAttribute('role')) s.setAttribute('role', 'group');
      s.setAttribute('aria-roledescription', 'слайд');
      if (!s.hasAttribute('aria-label') && !s.hasAttribute('aria-labelledby'))
        s.setAttribute('aria-label', (j + 1) + ' из ' + slides.length);
    });
    if (!box.hasAttribute('role')) box.setAttribute('role', 'group');
    box.setAttribute('aria-roledescription', 'карусель');
    counts.forEach(el => { el.setAttribute('aria-live', 'polite'); el.setAttribute('aria-atomic', 'true'); });
    let announcement;
    if (!counts.length && slides.length > 1) {
      announcement = document.createElement('span');
      announcement.setAttribute('role', 'status');
      announcement.setAttribute('aria-atomic', 'true');
      announcement.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
      box.append(announcement);
    }
    function set(i) {
      const before = current; current = wrap(i, slides.length);
      const lostFocus = slides.some((s, j) => j !== current && s.contains(document.activeElement));
      slides.forEach((s, j) => { s.hidden = j !== current; s.classList.toggle('is-active', j === current); });
      if (current !== before) {
        reveal(slides[current]);
        if (announcement) {
          const label = dots[current]?.getAttribute('aria-label') || slides[current].querySelector('h3')?.textContent?.trim();
          announcement.textContent = 'Слайд ' + (current + 1) + ' из ' + slides.length + (label ? '. ' + label : '');
        }
      }
      dots.forEach((d, j) => setCurrent(d, j === current));
      counts.forEach(el => {
        const text = number(current + 1) + ' / ' + number(slides.length);
        if (el.textContent !== text) el.textContent = text;
      });
      if (lostFocus) (dots[current] || ctrls[0] || box).focus({ preventScroll: true });
    }
    for (const c of ctrls) {
      const previous = c.hasAttribute('data-prev');
      if (slides.length === 1) { c.hidden = true; continue; }
      if (!c.getAttribute('aria-label') && !c.textContent.trim()) c.setAttribute('aria-label', previous ? 'Предыдущий слайд' : 'Следующий слайд');
      c.addEventListener('click', e => { e.preventDefault(); set(current + (previous ? -1 : 1)); });
    }
    dots.forEach((d, j) => {
      if (!slides[j]) { d.hidden = true; return; }
      d.setAttribute('aria-controls', slides[j].id);
      if (!d.hasAttribute('aria-label')) d.setAttribute('aria-label', 'Перейти к слайду ' + (j + 1));
      d.addEventListener('click', e => { e.preventDefault(); set(j); });
    });
    const keyIndex = key => ({ ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: slides.length - 1 })[key];
    box.addEventListener('keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey || editing(e.target) || e.target.closest('[data-carousel]') !== box) return;
      const i = keyIndex(e.key);
      if (i !== undefined) { e.preventDefault(); set(i); if (e.target.hasAttribute('data-dot')) dots[current]?.focus(); }
    });
    if (slides.length > 1) swipe(box, dx => set(current + dx));
    set(current);
  }

  for (const [setIdx, box] of all(document, '[data-tabs]').entries()) {
    const tabs = owned(box, '[data-tab]', '[data-tabs]'), panels = owned(box, '[data-panel]', '[data-tabs]');
    const pairs = tabs.map(t => [t, panels.find(p => p.dataset.panel === t.dataset.tab) || document.getElementById(t.getAttribute('aria-controls'))])
      .filter(pair => pair[1] && box.contains(pair[1]));
    if (!pairs.length) continue;
    const row = pairs[0][0].parentElement;
    if (pairs.every(([tab]) => tab.parentElement === row) && row !== box && !panels.some(panel => row.contains(panel))) {
      row.setAttribute('role', 'tablist');
      if (!row.getAttribute('aria-label') && !row.getAttribute('aria-labelledby')) row.setAttribute('aria-label', 'Направления работы');
    }
    let current = Math.max(0, pairs.findIndex(([t]) => t.getAttribute('aria-selected') === 'true' || t.classList.contains('is-active')));
    const activate = (i, focus = false) => {
      const before = current; current = wrap(i, pairs.length);
      pairs.forEach(([t, p], j) => {
        t.setAttribute('aria-selected', String(j === current)); t.classList.toggle('is-active', j === current);
        t.tabIndex = j === current ? 0 : -1; p.hidden = j !== current; p.classList.toggle('is-active', j === current);
      });
      if (current !== before) reveal(pairs[current][1]);
      if (focus) pairs[current][0].focus({ preventScroll: true });
    };
    pairs.forEach(([t, p], j) => {
      t.setAttribute('role', 'tab'); p.setAttribute('role', 'tabpanel');
      if (!p.querySelector('a[href],button:not([disabled]),input:not([disabled]),[tabindex="0"]')) p.tabIndex = 0;
      t.setAttribute('aria-controls', id(p, 'au-panel-' + setIdx + '-' + j));
      p.setAttribute('aria-labelledby', id(t, 'au-tab-' + setIdx + '-' + j));
      t.addEventListener('click', e => { e.preventDefault(); activate(j); });
      t.addEventListener('keydown', e => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        const i = ({ Home: 0, End: pairs.length - 1, ArrowLeft: current - 1, ArrowRight: current + 1 })[e.key];
        if (i !== undefined) { e.preventDefault(); activate(i, true); }
      });
    });
    activate(current);
  }

  // The viewer is optional. Anchors still open the image natively without this code.
  const cards = all(document, 'a[data-gallery][href]');
  if (cards.length && typeof HTMLDialogElement !== 'undefined' && HTMLDialogElement.prototype.showModal) {
    const groups = new Map(), indexOf = new WeakMap();
    function localPicture(raw) {
      try {
        const src = new URL(raw, document.baseURI);
        return (src.origin === location.origin && /\.(?:avif|webp|jpe?g|png)$/i.test(src.pathname)) ? src.href : null;
      } catch { return null; }
    }
    for (const a of cards) {
      const name = a.dataset.gallery, group = groups.get(name) || [];
      groups.set(name, group);
      const title = a.dataset.title || a.querySelector('h3,h4')?.textContent?.trim() || 'Проект AUREL';
      const desc = a.dataset.caption || '';
      const image = a.querySelector('img');
      const list = [a.getAttribute('href'), ...(a.dataset.images || '').split('|')].map(v => v?.trim()).filter(Boolean);
      for (const [imageIndex, raw] of list.entries()) {
        const src = localPicture(raw); if (!src) continue;
        let pos = group.findIndex(s => s.src === src && s.title === title);
        if (pos < 0) { group.push({ src, title, desc, alt: imageIndex === 0 ? (image?.alt?.trim() || title) : title + ', вид ' + (imageIndex + 1) }); pos = group.length - 1; }
        if (!indexOf.has(a)) indexOf.set(a, pos);
      }
    }
    let dialog = null, trigger = null, album = [], index = 0;
    let ui;
    const chevron = sign => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="' + (sign < 0 ? 'm15 5-7 7 7 7' : 'm9 5 7 7-7 7') + '"/></svg>';
    function buildViewer() {
      const style = document.createElement('style'); style.textContent = `
.au-view{background:#12110f;border:1px solid #6c5a40;color:#f8f6f1;margin:auto;box-sizing:border-box;padding:0;width:min(1080px,calc(100% - 3rem));max-width:100%;max-height:calc(100dvh - 2rem);font:inherit;overscroll-behavior:contain}
.au-view::backdrop{background:rgba(7,7,6,.89)}
.au-view[open]{display:flex;flex-direction:column;animation:au-film-in .18s ease-out both}
.au-view-top,.au-view-caption{padding:.75rem 1.2rem;display:flex;align-items:center;justify-content:space-between;gap:1rem}
.au-view-top{border-bottom:1px solid #514632;color:#d9bd88}
.au-view-mark{font:500 .75rem/1.3 Arial,sans-serif;letter-spacing:.18em;text-transform:uppercase}
.au-view-actions{display:flex;align-items:center;gap:.45rem}
.au-view button{border:1px solid #675c4d;background:transparent;color:#f5ebd7;width:44px;height:44px;min-width:44px;display:inline-grid;place-items:center;cursor:pointer;margin:0;padding:0}
.au-view button:hover{border-color:#e4c78c;background:#302a22}.au-view button:focus-visible{outline:2px solid #ffd99c;outline-offset:2px}
.au-view button[hidden]{display:none}.au-view svg{width:20px;height:20px}
.au-view-stage{position:relative;display:grid;place-items:center;background:#090909;min-height:0;overflow:hidden}
.au-view-img-message{position:absolute;inset:auto 0 0;background:#211e18;color:#f5eee4;padding:1rem;text-align:center}.au-view-img-message[hidden]{display:none}.au-view-caption{overflow-wrap:anywhere}
.au-view-stage img{width:100%;height:min(65vh,700px);height:min(65dvh,700px);object-fit:contain;display:block}
.au-view-caption{justify-content:flex-start;align-items:flex-start;border-top:1px solid #514632}
.au-view-caption h2{color:#f5eee4;line-height:1.16;font-size:clamp(1.25rem,2.1vw,1.9rem);font-weight:500;letter-spacing:normal;text-transform:none;margin:0}
.au-view-caption p{color:#bfb5a7;line-height:1.45;margin:.35rem 0 0;font-size:.93rem;max-width:65ch}
.au-view-no{margin-left:auto;white-space:nowrap;letter-spacing:.08em;font:500 .85rem/1.5 Arial,sans-serif;color:#d9bd88;font-variant-numeric:tabular-nums}
.au-sr-only{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip-path:inset(50%)!important;white-space:nowrap!important;border:0!important}
html.au-lightbox{overflow:hidden}
@keyframes au-film-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
@media(max-width:600px){.au-view{width:calc(100% - 20px)}.au-view-top,.au-view-caption{padding:.6rem .7rem}.au-view-mark{max-width:10em;line-height:1.5}.au-view-actions{gap:.25rem}.au-view-stage img{height:min(48dvh,24rem)}}
@media(prefers-reduced-motion:reduce){.au-view[open]{animation:none}}`;
      document.head.append(style);
      dialog = document.createElement('dialog'); dialog.className = 'au-view'; dialog.id = 'au-viewer';
      dialog.setAttribute('aria-labelledby', 'au-view-title');
      dialog.innerHTML = '<header class="au-view-top"><span class="au-view-mark">AUREL / Галерея</span><div class="au-view-actions"><button type="button" data-view-prev aria-label="Предыдущая фотография">' + chevron(-1) + '</button><button type="button" data-view-next aria-label="Следующая фотография">' + chevron(1) + '</button><button type="button" data-view-close aria-label="Закрыть галерею" autofocus><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m5 5 14 14m0-14L5 19"/></svg></button></div></header><div class="au-view-stage"><img alt="" decoding="async"><span class="au-view-img-message" role="status" hidden>Не удалось загрузить фотографию. Откройте другой кадр или галерею ещё раз.</span></div><div class="au-view-caption"><div><h2 id="au-view-title"></h2><p></p></div><span class="au-view-no"></span></div><span class="au-sr-only" role="status" aria-live="polite"></span>';
      document.body.append(dialog);
      ui = { photo: dialog.querySelector('img'), title: dialog.querySelector('h2'), caption: dialog.querySelector('p'), no: dialog.querySelector('.au-view-no'), live: dialog.querySelector('.au-sr-only[role=status]'), close: dialog.querySelector('[data-view-close]'), prev: dialog.querySelector('[data-view-prev]'), next: dialog.querySelector('[data-view-next]') };
      ui.message = dialog.querySelector('.au-view-img-message');
      ui.photo.addEventListener('error', () => { if (!ui.photo.naturalWidth) ui.message.hidden = false; });
      ui.photo.addEventListener('load', () => { ui.message.hidden = true; });
      ui.close.addEventListener('click', () => dialog.close());
      ui.prev.addEventListener('click', () => show(index - 1)); ui.next.addEventListener('click', () => show(index + 1));
      dialog.addEventListener('keydown', e => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        const next = ({ ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: album.length - 1 })[e.key];
        if (next !== undefined && album.length > 1) { e.preventDefault(); show(next); }
        if (e.key === 'Tab') {
          const actions = [ui.prev, ui.next, ui.close].filter(el => !el.hidden);
          if (e.shiftKey && document.activeElement === actions[0]) { e.preventDefault(); actions.at(-1).focus(); }
          else if (!e.shiftKey && document.activeElement === actions.at(-1)) { e.preventDefault(); actions[0].focus(); }
        }
      });
      const outside = e => {
        if (e.target !== dialog) return false;
        const rect = dialog.getBoundingClientRect(); return e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom;
      };
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', e => { pressedOutside = outside(e); });
      dialog.addEventListener('click', e => { if (pressedOutside && outside(e)) dialog.close(); pressedOutside = false; });
      dialog.addEventListener('close', () => {
        if (dialog.open) return;
        document.documentElement.classList.remove('au-lightbox'); trigger?.focus({ preventScroll: true }); trigger = null;
      });
      swipe(dialog.querySelector('.au-view-stage'), direction => { if (album.length > 1) show(index + direction); });
    }
    function show(i) {
      index = wrap(i, album.length); const s = album[index];
      ui.message.hidden = true; ui.photo.alt = s.alt; ui.photo.src = s.src; ui.title.textContent = s.title; ui.caption.textContent = s.desc; ui.caption.hidden = !s.desc;
      ui.no.textContent = number(index + 1) + ' / ' + number(album.length);
      ui.prev.hidden = ui.next.hidden = album.length < 2;
      ui.live.textContent = 'Фотография ' + (index + 1) + ' из ' + album.length + ': ' + s.title;
    }
    for (const a of cards) {
      if (!indexOf.has(a)) continue;
      a.setAttribute('aria-haspopup', 'dialog');
      a.addEventListener('click', e => {
        if (!plainClick(e)) return;
        if (!dialog) buildViewer();
        e.preventDefault(); trigger = a; album = groups.get(a.dataset.gallery); show(indexOf.get(a));
        dialog.showModal(); document.documentElement.classList.add('au-lightbox'); ui.close.focus({ preventScroll: true });
      });
    }
  }

  // Private to this page: no endpoint, downloads, browser storage or contact echo.
  for (const panel of all(document, '[data-inquiry-panel]')) {
    const form = panel.querySelector('[data-inquiry-form]');
    const fields = form.querySelector('.inquiry-fields');
    const name = form.querySelector('#inquiry-name'), contact = form.querySelector('#inquiry-contact');
    const methodLabel = form.querySelector('[data-contact-label]');
    const receipt = panel.querySelector('[data-inquiry-ready]');
    const methods = {
      phone: {title:'Звонок', label:'Номер телефона', placeholder:'Номер с кодом страны'},
      telegram: {title:'Telegram', label:'Имя пользователя в Telegram', placeholder:'@username'},
      whatsapp: {title:'WhatsApp', label:'Номер в WhatsApp', placeholder:'Номер с кодом страны'}
    };
    const currentMethod = () => form.querySelector('[name="reply-method"]:checked').value;
    const showError = (input, message) => {
      input.setCustomValidity(message);
      if (message) input.setAttribute('aria-invalid','true'); else input.removeAttribute('aria-invalid');
      document.getElementById(input.getAttribute('aria-describedby')).textContent = message;
    };
    function syncMethod(clearContact = false) {
      const key = currentMethod(), method = methods[key], tg = key === 'telegram';
      if (clearContact && contact.type !== (tg ? 'text' : 'tel')) contact.value = '';
      contact.type = tg ? 'text' : 'tel'; contact.inputMode = tg ? 'text' : 'tel';
      contact.spellcheck = false; contact.autocapitalize = 'none';
      contact.maxLength = tg ? 33 : 35;
      methodLabel.textContent = method.label; contact.placeholder = method.placeholder; showError(contact,'');
    }
    function startOver(focus = false) {
      form.reset(); showError(name,''); syncMethod();
      receipt.hidden = true; form.hidden = false;
      panel.querySelector('[data-ready-channel]').textContent = '';
      panel.querySelector('[data-ready-type]').textContent = '';
      if (focus) name.focus();
    }
    form.addEventListener('change', e => { if (e.target.name === 'reply-method') syncMethod(true); });
    for (const input of [name, contact]) input.addEventListener('input', () => showError(input,''));
    form.addEventListener('submit', event => {
      event.preventDefault();
      const key = currentMethod(), v = contact.value.trim();
      const validContact = key === 'telegram' ? /^@?[A-Za-z][A-Za-z0-9_]{3,31}$/.test(v)
        : /^\+?[\d ()-]+$/.test(v) && /^\d{7,15}$/.test(v.replace(/\D/g,''));
      showError(name, name.value.trim() ? '' : 'Введите имя.');
      showError(contact, validContact ? '' : key === 'telegram'
        ? 'Укажите имя пользователя, например @username.'
        : 'Введите номер телефона: от 7 до 15 цифр.');
      if (!form.checkValidity()) { (name.validity.valid ? contact : name).focus(); return; }
      // Only these non-identifying display choices survive completion.
      panel.querySelector('[data-ready-channel]').textContent = methods[key].title;
      panel.querySelector('[data-ready-type]').textContent = form.querySelector('#inquiry-type').value;
      form.reset(); form.hidden = true; receipt.hidden = false;
      receipt.querySelector('[data-ready-title]').focus();
    });
    panel.querySelector('[data-inquiry-new]').addEventListener('click', () => startOver(true));
    window.addEventListener('pagehide', () => startOver());
    window.addEventListener('pageshow', event => { if (event.persisted) startOver(); });
    form.noValidate = true; fields.disabled = false; syncMethod();
  }
})();
