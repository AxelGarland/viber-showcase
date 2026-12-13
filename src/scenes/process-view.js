// A preview box for a pack's design process: one image at a time, arrows / swipe / keys to move, thumbnails to jump.
// Built on <dialog>, so focus stays inside, Esc closes it and the page behind is inert.
const ARROW = d => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const PREV = ARROW('M15 5l-7 7 7 7'), NEXT = ARROW('M9 5l7 7-7 7'), CLOSE = ARROW('M6 6l12 12M18 6L6 18');

function h(tag, cls, html) { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; }

let box = null;

export function openProcessView(images, title) {
  if (!images?.length) return;
  box?.remove();
  const dlg = h('dialog', 'pview'); box = dlg;
  dlg.setAttribute('aria-label', title);
  const head = h('div', 'pview__head');
  const name = h('p', 'pview__title'); name.textContent = title;
  const count = h('p', 'pview__count'); count.setAttribute('aria-live', 'polite');
  const close = h('button', 'pview__close round', CLOSE); close.type = 'button'; close.setAttribute('aria-label', 'Close');
  head.append(name, count, close);

  const stage = h('div', 'pview__stage');
  const img = new Image(); img.className = 'pview__img'; img.decoding = 'async';
  const prev = h('button', 'pview__nav pview__nav--prev round', PREV); prev.type = 'button'; prev.setAttribute('aria-label', 'Previous image');
  const next = h('button', 'pview__nav pview__nav--next round', NEXT); next.type = 'button'; next.setAttribute('aria-label', 'Next image');
  stage.append(img, prev, next);

  const thumbs = h('div', 'pview__thumbs'); thumbs.setAttribute('role', 'group'); thumbs.setAttribute('aria-label', 'Images');
  const tbs = images.map((src, k) => {
    const b = h('button', 'pview__thumb'); b.type = 'button'; b.setAttribute('aria-label', `Image ${k + 1} of ${images.length}`);
    const t = new Image(); t.src = src; t.alt = ''; t.loading = 'lazy'; b.append(t);
    b.addEventListener('click', () => show(k)); thumbs.append(b); return b;
  });
  if (images.length < 2) { prev.hidden = true; next.hidden = true; thumbs.hidden = true; }

  dlg.append(head, stage, thumbs);
  document.body.append(dlg);

  let at = 0;
  function show(k) {
    at = (k + images.length) % images.length;
    img.src = images[at];
    img.alt = `${title}, image ${at + 1} of ${images.length}`;
    count.textContent = `${String(at + 1).padStart(2, '0')} / ${String(images.length).padStart(2, '0')}`;
    tbs.forEach((b, i) => { b.classList.toggle('is-on', i === at); if (i === at) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    images.forEach((src, i) => { if (Math.abs(i - at) === 1) { const p = new Image(); p.src = src; } }); // neighbours load ahead
  }
  prev.addEventListener('click', () => show(at - 1));
  next.addEventListener('click', () => show(at + 1));
  close.addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target === stage) dlg.close(); }); // a click beside the image closes
  dlg.addEventListener('keydown', e => {
    e.stopPropagation(); // keys belong to the box: Esc closes only the box, not the pack behind it
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(at - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); show(at + 1); }
  });
  // swipe on touch screens
  let sx = null, sy = 0;
  stage.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { sx = e.clientX; sy = e.clientY; } });
  stage.addEventListener('pointerup', e => {
    if (sx == null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) show(at + (dx < 0 ? 1 : -1));
  });
  stage.addEventListener('pointercancel', () => { sx = null; });

  const root = document.documentElement, was = root.style.overflow;
  const opener = document.activeElement;
  dlg.addEventListener('close', () => { root.style.overflow = was; dlg.remove(); if (box === dlg) box = null; opener?.focus?.({ preventScroll: true }); });
  show(0);
  root.style.overflow = 'hidden'; // the page doesn't scroll behind the box
  dlg.showModal();
  close.focus();
}
