import { env } from '../env.js';
import { slapHeadline } from '../type.js';
import { chatPacks, createThread, clockTime } from '../chat-model.js';
import { appearanceToggle } from '../appearance.js';

// A chat screen with the three packs in the sticker keyboard. Tapping a sticker sends it into the thread.

function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
  n.append(...kids);
  return n;
}
function svg(markup) { const s = el('span', { 'aria-hidden': 'true', class: 'chat__ico' }); s.innerHTML = markup; return s; }

const ICON = {
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.5v9M7.5 12h9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  smile: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 14c1 1.6 2.4 2.4 4 2.4s3-.8 4-2.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="9" cy="10" r="1.2" fill="currentColor"/><circle cx="15" cy="10" r="1.2" fill="currentColor"/></svg>',
  mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3.5" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M6 11.5a6 6 0 0012 0M12 17.5v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  ticks: '<svg viewBox="0 0 24 14"><path d="M1.5 7.5l4 4 8-9M10 11.5l1 .6 8-9.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  bars: '<svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1" fill="currentColor"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="currentColor"/><rect x="10" y="3" width="3" height="9" rx="1" fill="currentColor"/><rect x="15" y="0" width="3" height="12" rx="1" fill="currentColor"/></svg>',
  wifi: '<svg viewBox="0 0 16 12"><path d="M8 11.5l2.2-2.6a3.2 3.2 0 00-4.4 0zM3.4 6.6a6.6 6.6 0 019.2 0l1.6-1.9a9.2 9.2 0 00-12.4 0zM.2 2.8a11.2 11.2 0 0115.6 0" fill="currentColor"/></svg>',
  battery: '<svg viewBox="0 0 26 12"><rect x=".75" y=".75" width="22" height="10.5" rx="3" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".45"/><rect x="2.5" y="2.5" width="18.5" height="7" rx="1.6" fill="currentColor"/><rect x="24" y="4" width="1.6" height="4" rx=".8" fill="currentColor" opacity=".45"/></svg>',
};

// Bestie answers now and then, in the mood of the pack the sticker came from.
const REPLIES = {
  fire: ['ok who are we roasting', 'the drama. I love it', 'you are on fire today', 'evil. sending this to everyone'],
  ice: ['it is freezing here too', 'cozy mode on', 'need this for the group chat', 'too cute, stealing it'],
  mood: ['that is exactly my mood', 'why is this so accurate', 'the cat. I cannot', 'saving this one'],
};
const FIRST = 'so… how did the sticker packs turn out?';

export function mountChat(section, { manifest }) {
  if (!section) return null;
  const packs = chatPacks(manifest).filter(p => p.stickers.length);
  if (!packs.length) return null;
  const thread = createThread(40);
  const now = () => clockTime(new Date());

  // ---- headline
  const heading = slapHeadline(el('h2', { class: 'display chat__title' }), 'Say it with stickers');
  heading.style.setProperty('--slap-state', 'paused');
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { heading.style.setProperty('--slap-state', 'running'); o.disconnect(); } }, { threshold: 0.4 }).observe(heading);

  // ---- phone chrome
  const clock = el('span', { class: 'chat__clock' }, now());
  setInterval(() => { clock.textContent = now(); }, 20000);
  const status = el('div', { class: 'chat__status', 'aria-hidden': 'true' }, clock, el('span', { class: 'chat__signal' }, svg(ICON.bars), svg(ICON.wifi), svg(ICON.battery)));
  const head = el('div', { class: 'chat__head' },
    el('span', { class: 'chat__back', 'aria-hidden': 'true' }, svg(ICON.back)),
    el('span', { class: 'chat__avatar', 'aria-hidden': 'true' }, 'B'),
    el('span', { class: 'chat__who' }, el('strong', {}, 'Bestie'), el('span', { class: 'chat__online' }, 'online')));

  // ---- thread
  const log = el('ol', { class: 'chat__log', role: 'log', 'aria-live': 'polite', 'aria-label': 'Chat with Bestie' });
  const incoming = text => el('li', { class: 'msg msg--in' }, el('p', { class: 'msg__bubble' }, text), el('span', { class: 'msg__time' }, now()));
  log.append(incoming(FIRST));
  const scroller = el('div', { class: 'chat__thread' }, el('span', { class: 'chat__day' }, 'Today'), log);
  // a nudge towards the sticker keyboard, gone once the first sticker is sent
  const hint = el('p', { class: 'chat__hint', 'aria-hidden': 'true' }, 'Try sending a sticker');

  function send(pack, s) {
    hint.classList.add('is-gone');
    const img = el('img', { src: s.src, alt: `${pack.name} sticker ${s.n}`, draggable: 'false' });
    const li = el('li', { class: 'msg msg--out msg--sticker is-new' }, img,
      el('span', { class: 'msg__pill' }, now(), svg(ICON.ticks)));
    log.append(li);
    for (const old of thread.add(li)) old.remove();
    requestAnimationFrame(() => scroller.scrollTo({ top: scroller.scrollHeight, behavior: env.reducedMotion ? 'auto' : 'smooth' }));
    img.addEventListener('load', () => scroller.scrollTo({ top: scroller.scrollHeight, behavior: env.reducedMotion ? 'auto' : 'smooth' }), { once: true });
    li.addEventListener('animationend', () => li.classList.remove('is-new'), { once: true });
    reply(pack);
  }

  // one reply at a time: Bestie types for a moment, then answers
  const online = head.querySelector('.chat__online');
  const sent = {}; let typing = 0;
  function reply(pack) {
    if (typing) return;
    const lines = REPLIES[pack.tint]; if (!lines) return;
    const n = sent[pack.id] = (sent[pack.id] || 0) + 1;
    if (n > 1 && n % 2 === 0) return; // not every sticker needs an answer
    online.textContent = 'typing…';
    typing = setTimeout(() => {
      typing = 0; online.textContent = 'online';
      const li = incoming(lines[Math.floor(n / 2) % lines.length]); li.classList.add('is-new');
      log.append(li);
      for (const old of thread.add(li)) old.remove();
      li.addEventListener('animationend', () => li.classList.remove('is-new'), { once: true });
      scroller.scrollTo({ top: scroller.scrollHeight, behavior: env.reducedMotion ? 'auto' : 'smooth' });
    }, 1100 + Math.random() * 500);
  }

  // ---- composer
  const composer = el('div', { class: 'chat__composer', 'aria-hidden': 'true' },
    svg(ICON.plus),
    el('span', { class: 'chat__field' }, el('span', { class: 'chat__placeholder' }, 'Message…'), el('span', { class: 'chat__smile' }, svg(ICON.smile))),
    el('span', { class: 'chat__mic' }, svg(ICON.mic)));

  // ---- keyboard: one tab per pack, a grid of its stickers
  const tabs = el('div', { class: 'kb__tabs', role: 'tablist', 'aria-label': 'Sticker packs' });
  const grid = el('div', { class: 'kb__grid', role: 'tabpanel' });
  const tabBtns = packs.map((p, i) => {
    const b = el('button', { class: 'kb__tab', type: 'button', role: 'tab', id: `kb-tab-${p.id}`, 'aria-selected': 'false', tabindex: '-1', 'aria-label': p.name, title: p.name, 'data-tint': p.tint },
      p.icon ? el('img', { src: p.icon, alt: '', draggable: 'false' }) : '');
    b.addEventListener('click', () => select(i));
    tabs.append(b);
    return b;
  });
  tabs.addEventListener('keydown', e => {
    const cur = tabBtns.indexOf(document.activeElement);
    if (cur < 0) return;
    const next = e.key === 'ArrowRight' ? cur + 1 : e.key === 'ArrowLeft' ? cur - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabBtns.length - 1 : null;
    if (next == null) return;
    e.preventDefault();
    const i = (next + tabBtns.length) % tabBtns.length;
    select(i); tabBtns[i].focus();
  });

  let active = -1;
  function select(i) {
    if (i === active) return;
    active = i;
    tabBtns.forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
    const pack = packs[i];
    grid.setAttribute('aria-labelledby', tabBtns[i].id);
    grid.replaceChildren(...pack.stickers.map(s => {
      const b = el('button', { class: 'kb__sticker', type: 'button', 'aria-label': `Send ${pack.name} sticker ${s.n}` },
        el('img', { src: s.src, alt: '', loading: 'lazy', draggable: 'false' }));
      b.addEventListener('click', () => {
        send(pack, s);
        b.classList.remove('is-sent'); void b.offsetWidth; b.classList.add('is-sent');
      });
      return b;
    }));
    grid.scrollTop = 0;
  }
  select(0);
  // coming from a pack's last sticker ("Try them in chat"): show that pack's stickers; otherwise the last choice stays
  document.addEventListener('showcase:chat-pack', e => { const i = packs.findIndex(p => p.id === e.detail); if (i >= 0) select(i); });

  const keyboard = el('div', { class: 'kb' }, tabs, grid);
  const screen = el('div', { class: 'chat__screen' }, status, head, scroller, hint, composer, keyboard);
  const phone = el('div', { class: 'chat__phone' }, screen);

  // ---- light / dark screen, to see the stickers on both: a sun/moon switch beside the phone (above it on phones).
  // The conversation stays as it is when the appearance or the sticker pack changes.
  const modes = appearanceToggle({ label: 'Chat appearance', what: 'chat', className: 'chat__ap', onChange: m => phone.classList.toggle('is-dark', m === 'dark') });
  const lede = el('p', { class: 'chat__lede' }, 'Because sometimes a thousand words is still too much typing.');
  const side = el('div', { class: 'chat__side' }, modes, phone);
  section.append(el('div', { class: 'chat' }, el('div', { class: 'chat__intro' }, heading, lede), side));
  // desktop: the phone (and everything in it) scales to the screen height: 32px under the nav, 24px above the bottom,
  // up to 12% larger than drawn where there is room
  const PHONE_H = 812, ROOM = 24 + 52 + 32 + 24;
  const fit = () => {
    const z = innerWidth < 768 ? 1 : Math.min(1.12, Math.max(0.5, (innerHeight - ROOM) / PHONE_H));
    phone.style.zoom = z === 1 ? '' : String(+z.toFixed(3));
  };
  fit(); addEventListener('resize', fit);
  // phones: while someone is using the phone, the floating nav steps out of the way of the sticker keyboard;
  // a page scroll or a tap anywhere outside the phone brings it straight back
  const nav = document.querySelector('.topnav');
  let navRaf = 0, engaged = false, engagedAt = 0;
  const tuck = () => {
    navRaf = 0;
    if (!nav) return;
    if (innerWidth >= 768 || !engaged) { nav.classList.remove('is-tucked'); return; }
    const k = keyboard.getBoundingClientRect(), zone = innerHeight - 104; // the nav and 16px around it
    nav.classList.toggle('is-tucked', k.bottom > zone && k.top < innerHeight);
  };
  const queueTuck = () => { if (!navRaf) navRaf = requestAnimationFrame(tuck); };
  document.addEventListener('pointerdown', e => {
    engaged = phone.contains(e.target); engagedAt = scrollY; queueTuck();
  }, { passive: true, capture: true });
  addEventListener('scroll', () => {
    if (engaged && Math.abs(scrollY - engagedAt) > 24) engaged = false; // the page moved, not the chat inside the phone
    queueTuck();
  }, { passive: true });
  addEventListener('resize', queueTuck);
  return { heading, send };
}
