import { createFoil, startTilt } from '../foil.js';
import { createGiftState } from '../gift-state.js';
import { env } from '../env.js';
import { counterText } from '../type.js';
import { stackIndex, depthPose, openHeight } from '../stack-math.js';
import { openProcessView } from './process-view.js';

const EASE_OUT = 'cubic-bezier(.16,1,.3,1)';
const CLOSE = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
const PREV = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const NEXT = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function h(tag, cls, html) { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// deterministic tilt per pack + slot, so a sticker keeps its angle when the pack is reopened
export const compact = () => innerWidth < 768; // phones: swipe through the stack, the page scrolls normally
const view = { current: 'stack' }; // stack or grid; a newly opened pack keeps the last choice
const tilt = (p, n) => (((p * 7 + n * 5) % 13) - 6);

export function packElement(pack, index) {
  const b = h('button', 'pack foil');
  b.type = 'button';
  b.dataset.pack = pack.id;
  const count = pack.stickers.filter(s => s.src).length || 16;
  b.setAttribute('aria-label', `Open pack ${index + 1}, ${pack.name}${pack.kind ? `. ${pack.kind}, ${count} stickers` : ''}`);
  b.setAttribute('aria-expanded', 'false');
  b.innerHTML = `
    <span class="pack__crimp pack__crimp--top" aria-hidden="true"></span>
    <span class="pack__notch" aria-hidden="true"></span>
    <span class="pack__print" aria-hidden="true">
      <span class="pack__no">Pack ${index + 1}</span>
      <span class="pack__name">${esc(pack.name).replace(' ', '<br>')}</span>
      <span class="pack__line">${esc(pack.line || '')}</span>
    </span>
    <span class="pack__crimp pack__crimp--bottom" aria-hidden="true"></span>
    <span class="pack__pattern" aria-hidden="true"></span>
    <span class="foil__grain" aria-hidden="true"></span>
    <span class="foil__shine" aria-hidden="true"></span>`;
  return b;
}

function stickerCard(pack, pi, s) {
  const li = h('li', 'slide__item');
  const btn = h('button', `sticker${s.back ? ' sticker--flips' : ''}`);
  btn.type = 'button';
  btn.style.setProperty('--tilt', `${tilt(pi, s.n)}deg`);
  const label = `${pack.name}, sticker ${s.n}`;
  btn.setAttribute('aria-label', s.back ? `${label}. Select to enlarge, select again to turn over` : `${label}. Select to enlarge`);
  const front = h('span', 'sticker__face sticker__front');
  if (s.src) { const i = new Image(); i.src = s.src; i.alt = ''; i.decoding = 'async'; i.loading = 'lazy'; front.append(i); }
  else { front.classList.add('foil', 'sticker__placeholder'); front.dataset.tint = pack.tint; front.append(h('span', 'sticker__num', String(s.n).padStart(2, '0'))); }
  btn.append(front);
  if (s.back) {
    const back = h('span', `sticker__face sticker__back sticker__back--${s.back.kind}`);
    if (s.back.kind === 'sketch') { const i = new Image(); i.src = s.back.src; i.alt = `Pencil sketch for sticker ${s.n}`; i.loading = 'lazy'; back.append(i); }
    else back.append(h('span', 'sticker__text', esc(s.back.text)));
    btn.append(back);
  }
  li.append(btn);
  return li;
}

// the opened pack: its stickers stacked in depth; page scroll brings the next one forward
function buildStack(pack, pi, { onStep, onJump, onSwitch, onChat, onView, all = [], mini = () => null }) {
  const wrap = h('div', 'opened');
  wrap.dataset.tint = pack.tint;
  const bar = h('div', 'opened__bar');
  const title = h('h3', 'opened__title', `<span class="opened__no">Pack ${pi + 1}</span> ${esc(pack.name)}`);
  title.tabIndex = -1; // keyboard focus lands here when the pack opens
  const head = h('div', 'opened__head'); head.append(title);
  const n = pack.stickers.filter(s => s.src).length || pack.stickers.length;
  const meta = pack.kind ? `<span class="opened__meta">${esc(pack.kind)} · ${n}&nbsp;stickers</span>` : ''; // touch screens: what the hover label says on desktop
  if (pack.brief) {
    // phones fold the brief away behind its label; wider screens always show it
    const brief = h('details', 'opened__brief', `<summary><span class="opened__brief-label">About<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>${meta}</summary><p>${esc(pack.brief)}</p>`);
    const sync = () => { brief.open = !compact(); };
    sync(); addEventListener('resize', () => { if (!compact()) brief.open = true; });
    brief.querySelector('summary').addEventListener('click', e => { if (!compact()) e.preventDefault(); });
    head.append(brief);
  }
  // the pack's design process (sketches and drawings), opened in a preview box: content/<pack>/design-process-01.webp …
  let designBtn = null;
  if (pack.designProcess?.length) {
    const dp = h('button', 'opened__sketches', 'Design process'); dp.type = 'button';
    dp.setAttribute('aria-haspopup', 'dialog');
    dp.addEventListener('click', () => openProcessView(pack.designProcess, `${pack.name} · Design process`));
    designBtn = dp;
  } else if (pack.process?.length) { // process drawings shown at the start of the stack (process-01.png …)
    const sketches = h('button', 'opened__sketches', 'View sketches &amp; process'); sketches.type = 'button';
    sketches.addEventListener('click', () => { if (view.current === 'grid') { setView('stack'); onView?.('stack', 0); } else onJump(0); });
    head.append(sketches);
  }
  const count = h('p', 'opened__count');
  count.setAttribute('aria-hidden', 'true'); // the list itself says how many stickers there are
  const backdrop = h('div', 'opened__name', esc(pack.name));
  backdrop.setAttribute('aria-hidden', 'true');
  const ctrls = h('div', 'opened__ctrls');
  const prev = h('button', 'round', PREV); prev.type = 'button'; prev.setAttribute('aria-label', 'Previous sticker');
  const next = h('button', 'round', NEXT); next.type = 'button'; next.setAttribute('aria-label', 'Next sticker');
  const close = h('button', 'opened__close', `${CLOSE}<span>Back to packs</span>`); close.type = 'button';
  const views = h('div', 'opened__views'); views.setAttribute('role', 'group'); views.setAttribute('aria-label', 'View');
  const viewBtns = [['stack', 'Stack'], ['grid', `View all ${pack.stickers.length}`]].map(([v, label]) => {
    const b = h('button', 'opened__view', label); b.type = 'button'; b.dataset.view = v;
    b.addEventListener('click', () => { if (view.current !== v) { setView(v); onView?.(v); } }); views.append(b); return b;
  });
  ctrls.append(prev, count, next); // sits centred under the stickers
  const tools = h('div', 'opened__tools');
  // the three wrappers in miniature, to go straight to another pack (phones, and the desktop grid)
  const picker = h('div', 'opened__packs'); picker.setAttribute('role', 'group'); picker.setAttribute('aria-label', 'Packs');
  all.forEach((p, k) => {
    const b = h('button', `opened__pick${k === pi ? ' is-on' : ''}`); b.type = 'button';
    b.setAttribute('aria-label', `Pack ${k + 1}, ${p.name}`);
    if (k === pi) b.setAttribute('aria-current', 'true');
    const m = mini(k); if (m) b.append(m);
    b.addEventListener('click', () => { if (k !== pi) onSwitch?.(k); });
    picker.append(b);
  });
  tools.append(picker, ...(designBtn ? [designBtn] : []), views, close);
  bar.append(head, tools);
  const stack = h('div', 'stack');
  const list = h('ul', 'stack__list');
  list.setAttribute('aria-label', `${pack.name}, ${pack.stickers.length} stickers`);
  for (const src of pack.process || []) {
    const li = h('li', 'stack__item'); const fly = h('span', 'stack__fly');
    const f = h('span', 'process'); const i = new Image(); i.src = src; i.alt = 'Process drawing'; i.loading = 'lazy'; f.append(i);
    fly.append(f); li.append(fly); list.append(li);
  }
  pack.stickers.forEach(s => { const li = stickerCard(pack, pi, s); const fly = h('span', 'stack__fly'); fly.append(...li.childNodes); li.className = 'stack__item'; li.append(fly); list.append(li); });
  const hint = h('p', 'stack__hint', compact() ? `<span>Swipe or use the arrows</span><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 12h13M12 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    : `<span>Scroll or use the arrows</span><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 5v13M6 12l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
  hint.setAttribute('aria-hidden', 'true'); // the buttons and arrow keys already say how to move
  // at the last sticker: on to the next pack, or after the last pack, into the chat
  const nextPack = all[pi + 1];
  const nextBtn = h('button', 'opened__next');
  nextBtn.type = 'button';
  if (nextPack) { const m = mini(pi + 1); if (m) nextBtn.append(m); nextBtn.append(h('span', null, `Next pack: <b>${esc(nextPack.name)}</b>`)); }
  else nextBtn.append(h('span', null, '<b>Try them in chat</b>'));
  nextBtn.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12h13M12 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>');
  nextBtn.addEventListener('click', () => (nextPack ? onSwitch?.(pi + 1) : onChat?.(pack.id)));
  stack.append(list, hint, nextBtn);
  // all the stickers at once, for a quick look at the whole collection; a tap goes back to that sticker in the stack
  const grid = h('ul', 'opened__grid');
  grid.setAttribute('aria-label', `${pack.name}, all ${pack.stickers.length} stickers`);
  const items = [...list.children];
  items.forEach((li, k) => {
    const img = li.querySelector('.sticker__front img'); if (!img) return;
    const cell = h('li'); const b = h('button', 'opened__cell'); b.type = 'button';
    b.setAttribute('aria-label', `${pack.name}, sticker ${k + 1 - (pack.process || []).length}. Show in the stack`);
    const im = new Image(); im.src = img.src; im.alt = ''; im.loading = 'lazy'; b.append(im);
    b.addEventListener('click', () => { setView('stack'); onView?.('stack', k); }); // straight to that sticker, at its normal size, inside its own band
    cell.append(b); grid.append(cell);
  });
  wrap.append(backdrop, bar, stack, grid, ctrls);
  const cells = [...grid.querySelectorAll('.opened__cell')];
  function setView(v) {
    view.current = v;
    wrap.classList.toggle('is-grid', v === 'grid');
    viewBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === v)));
    if (v === 'grid') requestAnimationFrame(fitGrid);
  }
  // desktop grid: four square columns, as big as the first screen allows but never tiny; the page scrolls for the rest
  function fitGrid() {
    if (compact() || !wrap.isConnected || !wrap.classList.contains('is-grid')) { grid.style.width = grid.style.maxHeight = ''; return; }
    const host = wrap.getBoundingClientRect(), barB = bar.getBoundingClientRect().bottom - wrap.closest('section').getBoundingClientRect().top;
    const avail = Math.floor(innerHeight - barB - 32 - 40);
    grid.style.width = `${Math.min(680, host.width, Math.max(448, avail))}px`; grid.style.maxHeight = '';
  }
  addEventListener('resize', () => requestAnimationFrame(fitGrid));
  let front = -1;
  setView(view.current);

  function setPos(f) {
    if (f > 0.35) hint.classList.add('is-gone'); // once they've started scrolling, the hint has done its job
    items.forEach((li, k) => {
      const d = k - f, p = depthPose(d);
      const jx = (((k * 37) % 9) - 4) * 7 * Math.min(Math.max(d, 0), 1);
      li.style.transform = `perspective(1100px) translate3d(${jx}px, ${p.y}px, ${p.z}px) scale(${p.scale})`; // own perspective; paint order comes from z-index
      li.style.opacity = p.opacity;
      li.style.zIndex = p.zIndex;
      li.style.visibility = p.visible ? 'visible' : 'hidden';
    });
    const k = Math.round(f);
    if (k !== front) {
      const hadFocus = list.contains(document.activeElement);
      front = k;
      items.forEach((li, j) => {
        li.classList.toggle('is-front', j === k);
        const b = li.querySelector('button'); if (b) b.tabIndex = j === k ? 0 : -1;
        if (j !== k) li.querySelector('.sticker.is-big')?.classList.remove('is-big', 'is-flipped');
      });
      count.textContent = counterText(k, items.length);
      wrap.classList.toggle('is-end', k === items.length - 1);
      next.setAttribute('aria-label', k === items.length - 1 ? (nextPack ? `Next pack: ${nextPack.name}` : 'Try them in chat') : 'Next sticker');
      cells.forEach((c, j) => c.toggleAttribute('aria-current', j === k));
      if (hadFocus) items[k].querySelector('button')?.focus({ preventScroll: true });
    }
  }

  prev.addEventListener('click', () => onStep(-1));
  // at the last sticker the right arrow does what the end-of-pack button says: next pack, or the chat
  next.addEventListener('click', () => (wrap.classList.contains('is-end') ? nextBtn.click() : onStep(1)));
  list.addEventListener('click', e => {
    const li = e.target.closest('.stack__item'); if (!li) return;
    const k = items.indexOf(li);
    if (k !== front) { onJump(k); return; } // a sticker further back: bring it forward
    const st = li.querySelector('.sticker'); if (!st) return;
    if (!st.classList.contains('is-big')) st.classList.add('is-big');
    else if (st.classList.contains('sticker--flips')) st.classList.toggle('is-flipped');
    else st.classList.remove('is-big');
  });
  // phones: a sideways swipe moves exactly one sticker; up and down stay with the page
  let sw = null, swiped = false;
  stack.addEventListener('touchstart', e => { const t = e.touches[0]; sw = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null; swiped = false; }, { passive: true });
  stack.addEventListener('touchend', e => {
    if (!sw || !compact()) return;
    const t = e.changedTouches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y; sw = null;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.3) { swiped = true; hint.classList.add('is-gone'); onStep(dx < 0 ? 1 : -1); }
  }, { passive: true });
  list.addEventListener('click', e => { if (swiped) { swiped = false; e.stopImmediatePropagation(); } }, { capture: true });
  list.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); onStep(1); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); onStep(-1); }
    else if (e.key === 'Escape') list.querySelectorAll('.sticker.is-big').forEach(o => o.classList.remove('is-big', 'is-flipped'));
  });
  setPos(0);
  return { wrap, list, items, close, setPos, front: () => front, fitGrid, isGrid: () => wrap.classList.contains('is-grid') };
}

export function mountGift(section, { site, manifest }) {
  section.innerHTML = '';
  const state = createGiftState({ packCount: manifest.packs.length });
  const stage = h('div', 'gift');
  const row = h('div', 'packs');
  const holder = h('div', 'gift__opened');
  const running = new Set(); // animations to finish at once if the reader scrolls away
  let current = null; // { index, wrap, api, originOff }
  let pos = 0;        // smoothed stack position
  let idx = 0;        // phones: the sticker asked for by a swipe, an arrow or the grid
  let want = null, wantTimer = 0; // desktop: where the arrows are heading

  const animate = (el, frames, opts) => { const a = el.animate(frames, opts); running.add(a); a.finished.catch(() => {}).then(() => running.delete(a)); return a; };

  const packs = manifest.packs.map((p, i) => {
    const wrap = h('div', 'pack-wrap');
    const el = packElement(p, i);
    createFoil(el, { tint: p.tint, idle: !env.reducedMotion });
    el.addEventListener('pointerdown', () => { state.touched(); if (env.touch) env.requestMotion().then(ok => ok && startTilt()); });
    el.addEventListener('click', () => { if (!el.dataset.dragTore) open(i); delete el.dataset.dragTore; });
    dragToTear(el, () => { el.dataset.dragTore = '1'; open(i); });
    const poke = h('span', 'pack__poke'); poke.setAttribute('aria-hidden', 'true');
    p.stickers.filter(st => st.src).slice(0, 3).forEach(st => { const im = new Image(); im.src = st.src; im.alt = ''; im.decoding = 'async'; poke.append(im); });
    // on hover or keyboard focus, a small label under the pack says what is inside (touch: the opened pack says it)
    const tip = h('span', 'pack__tip', `<b>${esc(p.kind || '')}</b><span>${p.stickers.filter(st => st.src).length || 16} stickers</span>`);
    tip.setAttribute('aria-hidden', 'true');
    wrap.append(poke, el, tip); row.append(wrap);
    return { wrap, el };
  });

  function dragToTear(el, done) {
    let s = null;
    el.addEventListener('pointerdown', e => {
      const r = el.getBoundingClientRect();
      if (e.clientY - r.top < r.height * 0.2) s = { x: e.clientX, y: e.clientY, id: e.pointerId };
    });
    el.addEventListener('pointermove', e => {
      if (!s || e.pointerId !== s.id) return;
      const dx = Math.abs(e.clientX - s.x), dy = Math.abs(e.clientY - s.y);
      if (Math.hypot(dx, dy) < 12) return;
      if (dx > 2 * dy) { s = null; done(); } else s = null; // vertical: leave it to the page scroll
    });
    el.addEventListener('pointerup', () => { s = null; });
    el.addEventListener('pointercancel', () => { s = null; });
  }

  // a miniature wrapper, for the pack selector and the next-pack action: a static image of the pack's own artwork
  // (assets/packs/<id>.png), so it renders the same everywhere, with no live foil layers, blends or filters
  const mini = k => {
    const m = h('span', 'pack-mini'); m.setAttribute('aria-hidden', 'true');
    const im = new Image(); im.src = `assets/packs/${manifest.packs[k].id}.png`; im.alt = ''; im.width = 112; im.height = 180; im.decoding = 'async';
    m.append(im); return m;
  };

  const step = () => Math.round(innerHeight * (innerWidth < 768 ? 0.2 : 0.24));
  const sectionTop = () => section.getBoundingClientRect().top + scrollY;
  const scrollOpts = top => ({ top, behavior: env.reducedMotion ? 'auto' : 'smooth' });
  function fitHeight() {
    if (!current) return;
    if (compact()) { stage.classList.remove('is-gridview'); section.style.height = `${innerHeight}px`; return; } // just the open pack, then the page carries on
    // desktop grid: no scroll-driven stack, so no extra height; the section is as tall as the gallery and the page scrolls through it
    const grid = current.api.isGrid(); stage.classList.toggle('is-gridview', grid);
    if (grid) { section.style.height = 'auto'; return; }
    const n = current.api.items.length;
    section.style.height = `${openHeight({ originOff: current.originOff, vh: innerHeight, step: step(), count: n, tail: innerHeight * 0.35 })}px`;
  }
  // crossing between swipe (phone) and scroll (desktop) layouts with a pack open: stay on the same sticker, in view
  let wasCompact = compact();
  addEventListener('resize', () => {
    const c = compact();
    if (current && c !== wasCompact) {
      const k = Math.round(pos);
      want = null; idx = k; current.originOff = 0;
      fitHeight();
      scrollTo({ top: sectionTop() + (c ? 0 : k * step()), behavior: 'auto' });
    } else fitHeight();
    wasCompact = c;
  });

  function setPackLook(i, look) { // closed | active | spent
    packs[i].wrap.classList.toggle('is-active', look === 'active');
    packs[i].wrap.classList.toggle('is-spent', look === 'spent');
    packs[i].el.setAttribute('aria-expanded', String(look === 'active'));
  }

  // while a pack is open it disappears into its stack, and the other packs move out to the sides
  function placeSides(active) {
    const others = packs.map((_, k) => k).filter(k => k !== active);
    packs.forEach((p, k) => {
      p.wrap.classList.toggle('is-left', active != null && k === others[0]);
      p.wrap.classList.toggle('is-right', active != null && k === others[1]);
    });
  }

  function dropCurrent() {
    if (!current) return;
    const { index, wrap } = current;
    state.close(index); // so it can be opened again
    setPackLook(index, 'spent');
    wrap.remove();
    current = null;
  }

  // back to the packs: the whole hero again, packs in their resting arrangement, nothing left mid-animation
  // the one way back to the homepage packs: every route (close button, section nav, scrolling back up) ends here.
  // Safe to call any number of times; it never scrolls
  function restoreHome() {
    for (const a of [...running]) a.finish();                 // no pack left mid-tear
    document.querySelectorAll('.pack--hero, .pack--strip, .glint').forEach(n => n.remove());
    dropCurrent();                                            // the open pack and its DOM go
    stage.classList.remove('has-open', 'is-gridview');
    placeSides(null);
    section.style.height = '';
    stage.style.removeProperty('--reveal');
    pos = 0; idx = 0; want = null;
  }

  function closeCurrent() {
    if (!current) return;
    restoreHome();
    scrollTo({ top: 0, behavior: env.reducedMotion ? 'auto' : 'smooth' });
    if (!env.reducedMotion) animate(row, [{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: EASE_OUT });
  }

  function makeStack(i) {
    const api = buildStack(manifest.packs[i], i, {
      all: manifest.packs, mini,
      onSwitch: k => switchTo(k),
      onChat: id => {
        document.dispatchEvent(new CustomEvent('showcase:chat-pack', { detail: id })); // the keyboard opens on this pack
        document.dispatchEvent(new CustomEvent('showcase:goto', { detail: '#chat' }));
      },
      onStep: dir => {
        if (!current) return;
        const last = current.api.items.length - 1;
        if (compact()) { idx = Math.max(0, Math.min(last, idx + dir)); return; }
        // quick repeated taps add up, even while the page is still scrolling to the previous one
        want = Math.max(0, Math.min(last, (want ?? Math.round(pos)) + dir));
        clearTimeout(wantTimer); wantTimer = setTimeout(() => { want = null; }, 900);
        scrollTo(scrollOpts(sectionTop() + current.originOff + want * step()));
      },
      // Grid <-> Stack on desktop: the grid scrolls with the page; back in the stack, the same pack, on the chosen sticker
      onView: (v, k) => {
        if (!current) return;
        if (compact()) { if (k != null) idx = k; return; }
        if (v === 'grid') { fitHeight(); scrollTo({ top: sectionTop(), behavior: 'auto' }); requestAnimationFrame(current.api.fitGrid); return; }
        const at = k ?? current.api.front();
        current.originOff = 0; fitHeight();
        pos = at; want = null; current.api.setPos(at);
        scrollTo({ top: sectionTop() + at * step(), behavior: 'auto' });
      },
      onJump: k => { if (!current) return; if (compact()) idx = k; else { want = null; scrollTo(scrollOpts(sectionTop() + current.originOff + k * step())); } },
    });
    api.close.addEventListener('click', () => { const pi = current?.index; closeCurrent(); if (pi != null) packs[pi].el.focus({ preventScroll: true }); });
    return api;
  }

  // straight from one open pack to another: same place on the page, same Stack or Grid view, a short cross-fade
  function switchTo(k) {
    if (!current || current.index === k) return;
    for (const a of [...running]) a.finish();
    const old = current;
    state.close(old.index); setPackLook(old.index, 'spent');
    state.close(k); state.tear(k); state.opened(k);
    const api = makeStack(k);
    setPackLook(k, 'active'); placeSides(k);
    old.wrap.replaceWith(api.wrap);
    current = { index: k, wrap: api.wrap, api, originOff: compact() ? 0 : Math.max(0, scrollY - sectionTop()), armed: old.armed };
    pos = 0; idx = 0; want = null; api.setPos(0); fitHeight(); api.fitGrid();
    if (!compact() && api.isGrid()) scrollTo({ top: sectionTop(), behavior: 'auto' }); // a new pack's gallery starts at its top
    if (!env.reducedMotion) animate(api.wrap, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE_OUT });
    api.wrap.querySelector(compact() ? '.opened__pick.is-on' : '.opened__title')?.focus?.({ preventScroll: true });
    document.dispatchEvent(new CustomEvent('stickers:opened', { detail: { packId: manifest.packs[k].id } }));
  }

  // PICK A PACK: the three packs bounce, left to right; a second click during the bounce does nothing
  let bouncing = false;
  document.addEventListener('showcase:pick', () => {
    if (current || bouncing) return;
    if (env.reducedMotion) { packs[0].el.focus({ preventScroll: true }); return; }
    bouncing = true;
    const as = packs.map((p, k) => p.el.animate([
      { transform: 'none' }, { transform: 'translateY(-20px) rotate(-2deg)', offset: 0.32 },
      { transform: 'translateY(0)', offset: 0.62 }, { transform: 'translateY(-7px) rotate(1deg)', offset: 0.8 }, { transform: 'none' },
    ], { duration: 640, delay: k * 90, easing: 'cubic-bezier(.3,.7,.4,1)' }));
    Promise.all(as.map(a => a.finished.catch(() => {}))).then(() => { bouncing = false; });
  });

  function open(i) {
    state.touched();
    if (current?.index === i) return;
    if (!state.tear(i)) return;
    dropCurrent();
    const pack = manifest.packs[i];
    const { el } = packs[i];
    const from = el.getBoundingClientRect();
    const api = makeStack(i);
    setPackLook(i, 'active');
    placeSides(i);
    const wasOpen = stage.classList.contains('has-open');
    stage.classList.add('has-open');
    holder.append(api.wrap);
    // the stack starts where the reader is now (or at the top of the scene if they're above it)
    const top = sectionTop(), inside = !compact() && scrollY >= top - 2;
    current = { index: i, wrap: api.wrap, api, originOff: inside ? scrollY - top : 0, armed: false };
    // scrolling back up only closes it once the opening has played out: the pack reached the top of the screen, or 1.4 s passed
    const opened = current; setTimeout(() => { if (current === opened) { opened.armed = true; checkHome(); } }, 1400);
    pos = 0; idx = 0; api.setPos(0);
    fitHeight(); requestAnimationFrame(api.fitGrid);
    if (!inside) scrollTo(scrollOpts(sectionTop()));
    if (!wasOpen && !env.reducedMotion) animate(row, [{ opacity: 0, transform: 'translateY(40px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: 200, easing: EASE_OUT, fill: 'backwards' });
    const finish = () => {
      state.opened(i);
      if (current?.index === i && [el, document.body, null].includes(document.activeElement)) api.wrap.querySelector('.opened__title').focus({ preventScroll: true });
      document.dispatchEvent(new CustomEvent('stickers:opened', { detail: { packId: pack.id } }));
    };
    if (env.reducedMotion) { finish(); return; }
    openFromCentre(el, from, api).then(finish, finish);
  }

  // the pack grows into the middle of the screen, its top tears away, and the stickers fly out into the stack
  const GROW = 620, TEAR = 760;
  const CUT = '10% 11.5%, 19% 8.5%, 28% 11%, 37% 9%, 46% 11.5%, 55% 8.5%, 63% 11%, 72% 9%, 80% 11.5%, 88% 8.5%, 94% 11%';
  const WHOLE = 'polygon(0 0, ' + CUT.replace(/ [\d.]+%/g, ' 0') + ', 100% 0, 100% 100%, 0 100%)';
  const BODY = `polygon(0 9.5%, ${CUT}, 100% 9%, 100% 100%, 0 100%)`;

  function openFromCentre(el, r, api) {
    const s = Math.min(innerHeight * 0.56 / r.height, innerWidth * 0.6 / r.width, 3.2);
    const dx = innerWidth / 2 - (r.left + r.width / 2), dy = innerHeight / 2 - (r.top + r.height / 2);
    const mid = `translate(${dx * 0.92}px, ${dy * 0.92 - 24}px) scale(${s * 1.05}) rotate(-3deg)`;
    const at = `translate(${dx}px, ${dy}px) scale(${s})`;
    const copy = cls => {
      const c = el.cloneNode(true);
      c.removeAttribute('aria-label'); c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1; c.classList.add(cls);
      Object.assign(c.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: 0, zIndex: 50, pointerEvents: 'none', transformOrigin: '50% 50%' });
      document.body.append(c);
      return c;
    };
    const done = n => () => n.remove();

    // the pack body: grows to the centre, loses its top, then sinks away as the stickers come out
    const hero = copy('pack--hero');
    animate(hero, [{ transform: 'none' }, { transform: mid, offset: 0.7 }, { transform: at }], { duration: GROW, easing: EASE_OUT, fill: 'forwards' });
    animate(hero, [{ clipPath: WHOLE }, { clipPath: BODY }], { duration: 1, delay: GROW, fill: 'both' });
    animate(hero, [{ transform: at, opacity: 1 }, { transform: `${at} translateY(${r.height * 0.22}px)`, opacity: 0 }], { duration: 520, delay: GROW + 380, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' })
      .finished.then(done(hero), done(hero));

    // the strip: travels with the pack, then tears off to one side, white inner side showing
    const strip = copy('pack--strip');
    strip.append(h('span', 'strip__inner'));
    strip.lastChild.style.animationDelay = `${GROW}ms`;
    const dir = r.left + r.width / 2 > innerWidth / 2 ? -1 : 1;
    animate(strip, [{ transform: 'none' }, { transform: mid, offset: 0.7 }, { transform: at }], { duration: GROW, easing: EASE_OUT, fill: 'forwards' });
    animate(strip, [
      { transform: at, opacity: 1 },
      { transform: `${at} translate(${dir * r.width * 0.3}px, ${-r.height * 0.22}px) rotate(${dir * 24}deg)`, opacity: 1, offset: 0.5 },
      { transform: `${at} translate(${dir * r.width * 0.75}px, ${-r.height * 0.1}px) rotate(${dir * 52}deg)`, opacity: 0 },
    ], { duration: TEAR, delay: GROW, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'forwards' }).finished.then(done(strip), done(strip));

    // glints along the tear
    const w = r.width * s, top = innerHeight / 2 - r.height * s / 2 + r.height * s * 0.1;
    const n = 7 + Math.floor(Math.random() * 5);
    for (let k = 0; k < n; k++) {
      const g = h('span', 'glint');
      Object.assign(g.style, { left: `${innerWidth / 2 - w / 2 + w * (0.08 + Math.random() * 0.84)}px`, top: `${top}px` });
      document.body.append(g);
      const a = Math.random() * Math.PI - Math.PI, d = 40 + Math.random() * 80;
      animate(g, [
        { transform: 'translate(-50%,-50%) scale(0) rotate(0deg)', opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) scale(1.2) rotate(90deg)`, opacity: 1, offset: 0.5 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * d * 1.3}px), calc(-50% + ${Math.sin(a) * d * 1.3}px)) scale(0) rotate(180deg)`, opacity: 0 },
      ], { duration: 640 + Math.random() * 300, delay: GROW + 60 + k * 25, easing: EASE_OUT, fill: 'backwards' }).finished.then(done(g), done(g));
    }

    return burst(innerWidth / 2, top + r.height * s * 0.06, api, GROW + 140);
  }

  // the first few stickers fly out of the pack mouth into the stack
  function burst(ox, oy, api, base) {
    const anims = api.items.slice(0, 5).map((li, k) => {
      const fly = li.querySelector('.stack__fly');
      const r = li.getBoundingClientRect();
      const dx = ox - (r.left + r.width / 2), dy = oy - (r.top + r.height / 2);
      const spin = (k % 2 ? 1 : -1) * (14 + k * 6);
      return animate(fly, [
        { transform: `translate(${dx}px, ${dy}px) scale(.25) rotate(${spin}deg)`, opacity: 0 },
        { opacity: 1, offset: 0.12 },
        { transform: `translate(${dx * 0.35}px, ${Math.min(dy * 0.35, 0) - 110}px) scale(.95) rotate(${-spin / 3}deg)`, offset: 0.55 },
        { transform: 'none', opacity: 1 },
      ], { duration: 820, delay: base + (4 - k) * 70, easing: EASE_OUT, fill: 'backwards' }).finished;
    });
    for (const [sel, dy] of [['.opened__bar', -10], ['.opened__ctrls', 10], ['.opened__name', 0]])
      animate(api.wrap.querySelector(sel), [{ opacity: 0, transform: `translateY(${dy}px)` }, { opacity: 1, transform: 'none' }], { duration: 420, delay: base + 380, easing: EASE_OUT, fill: 'backwards' });
    return Promise.all(anims);
  }

    stage.append(row, holder); // the PICK A PACK sticker lives in the hero (index.html)
  section.append(stage);
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !current) return;
    if (current.wrap.querySelector('.sticker.is-big')) return; // the stack's own Escape shrinks the sticker first
    const r = section.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
    const pi = current.index; closeCurrent(); packs[pi].el.focus({ preventScroll: true });
  });

  // scrolled back up to the homepage with a pack still open: the open pack has faded out (--reveal 0) once its top is
  // 20% of the screen down, so that is where the packs come back. Only where the section sits below the introduction
  // (phones, tablets); on wide screens it overlaps the introduction and the pack stays open at the top.
  let homeRaf = 0;
  function checkHome() {
    homeRaf = 0;
    if (!current) return;
    const top = section.getBoundingClientRect().top;
    if (top <= 2) { current.armed = true; return; }           // arrived: from now on, scrolling up can close it
    if (current.armed && top + scrollY > 1 && top >= innerHeight * 0.2) restoreHome();
  }
  const queueHome = () => { if (current && !homeRaf) homeRaf = requestAnimationFrame(checkHome); };
  addEventListener('scroll', queueHome, { passive: true });
  addEventListener('resize', queueHome);

  // while a pack is open, page scroll moves through its stack (nothing opens by itself)
  let raf = 0;
  function loop(t) {
    const r = section.getBoundingClientRect();
    // the section overlaps the intro: the open stack only shows once it reaches the top of the screen
    stage.style.setProperty('--reveal', r.top <= 2 ? '1' : Math.min(1, Math.max(0, 1 - r.top / (innerHeight * 0.2))).toFixed(3)); // at the top it is fully there (Safari can sit a pixel off)
    if (current) {
      const n = current.api.items.length;
      const origin = sectionTop() + current.originOff;
      if (!compact() && current.api.isGrid()) { raf = requestAnimationFrame(loop); return; } // grid: the page scroll belongs to the gallery
      let target = compact() ? idx : stackIndex(scrollY, origin, step(), n);
      const near = Math.round(target); if (Math.abs(target - near) < 0.06) target = near; // a scroll that stops a hair off still rests on one whole sticker
      // ease towards the target; close enough snaps, so a sticker always comes to rest whole and sharp
      pos = env.reducedMotion || Math.abs(target - pos) < 0.01 ? target : pos + (target - pos) * (compact() ? 0.26 : 0.2);
      current.api.setPos(pos);
    }
    raf = requestAnimationFrame(loop);
  }
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { if (!raf) raf = requestAnimationFrame(loop); }
    else {
      cancelAnimationFrame(raf); raf = 0;
      for (const a of [...running]) a.finish(); // a fast flick never leaves a pack mid-tear
    }
  }).observe(section);

  // the section nav: drop whatever pack is open, finish its animations, give the page back its normal height
  function leave() {
    state.touched(); // no auto-open on the way past
    restoreHome();
  }

  return { row, state, open, leave };
}
