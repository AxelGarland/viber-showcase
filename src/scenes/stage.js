import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createPhone, PHONE } from '../stage/phone.js';
import { env } from '../env.js';
import { frameDelta } from '../stage/stage-mode.js';

const MOBILE = 768;
const PHONE_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.6" fill="FILL" stroke="currentColor" stroke-width="1.8"/></svg>';

function shadowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(40,28,110,.42)'); r.addColorStop(.55, 'rgba(40,28,110,.14)'); r.addColorStop(1, 'rgba(40,28,110,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeVideo(webm, mp4) {
  const v = document.createElement('video');
  v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous';
  v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
  for (const [url, type] of [[webm, 'video/webm'], [mp4, 'video/mp4']]) {
    if (!url) continue; const s = document.createElement('source'); s.src = url; s.type = type; v.append(s);
  }
  return v;
}

export function createStage(section, manifest) {
  const a = manifest.animation;
  section.innerHTML = '';
  section.classList.add('stage3d');
  const pin = document.createElement('div'); pin.className = 'stage__pin';
  const canvas = document.createElement('canvas'); canvas.className = 'stage__canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Two phones playing the cozy fox winter greeting, light mode and dark mode');
  // giant words behind the phones: the type is the stage set
  const words = document.createElement('div'); words.className = 'stage__words'; words.setAttribute('aria-hidden', 'true');
  // the words name the two themes
  words.innerHTML = '<span class="stage__word stage__word--light">Light</span><span class="stage__word stage__word--dark">Dark</span>';
  pin.append(words, canvas);
  section.append(pin);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, env.touch ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.75;
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-1.5, 2.2, 3); scene.add(key);
  scene.add(new THREE.HemisphereLight(0xF2EEFF, 0xD8D2EC, 0.5));
  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 50);

  const shadowTex = shadowTexture();
  const loader = new THREE.TextureLoader();
  const phones = ['light', 'dark'].map((theme, i) => {
    const p = createPhone({ theme });
    const video = makeVideo(theme === 'light' ? a.lightWebm : a.darkWebm, theme === 'light' ? a.light : a.dark);
    const vtex = new THREE.VideoTexture(video); vtex.colorSpace = THREE.SRGBColorSpace;
    // The screen holds the video's own first frame until it plays. The poster has the fox in it, so it is only a fallback.
    p.screen.material.opacity = 0;
    const show = tex => { p.screen.material.map = tex; p.screen.material.opacity = 1; p.screen.material.needsUpdate = true; };
    const showVideo = () => { if (p.screen.material.map !== vtex) { vtex.needsUpdate = true; show(vtex); } };
    const showPoster = () => {
      if (p.screen.material.map) return;
      loader.load(theme === 'light' ? a.poster : a.posterDark, tex => { tex.colorSpace = THREE.SRGBColorSpace; if (!p.screen.material.map) show(tex); });
    };
    if (video.readyState >= 2) showVideo(); else video.addEventListener('loadeddata', showVideo, { once: true });
    video.lastElementChild?.addEventListener('error', showPoster); // no source could be played
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.26), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = -0.53;
    const holder = new THREE.Group(); holder.add(p.mesh, shadow); scene.add(holder);
    return Object.assign(p, { video, vtex, showVideo, showPoster, holder, side: i ? 1 : -1, playing: false, playedThrough: false, lastTime: 0, x: null });
  });

  // ---------- video ----------
  let needsTap = false;
  function play(p) {
    return p.video.play().then(() => { p.playing = true; p.showVideo(); }, () => { if (p.video.readyState < 2) p.showPoster(); needsTap = true; pin.classList.add('needs-tap'); });
  }
  for (const p of phones) {
    p.video.addEventListener('timeupdate', () => {
      if (p.video.currentTime + 0.25 < p.lastTime) p.playedThrough = true; // wrapped round the loop
      p.lastTime = p.video.currentTime;
    });
    p.video.addEventListener('ended', () => { p.playedThrough = true; });
  }

  // ---------- reveal ----------
  let revealed = false, revealAt = 0;
  function reveal() {
    if (revealed) return; revealed = true; revealAt = performance.now();
    for (const p of phones) play(p);
  }

  // ---------- layout & scroll ----------
  let w = 1, h = 1, mobile = false, active = 0, mode = 'video', sep = 0.36;
  const toggle = document.createElement('div'); toggle.className = 'stage__toggle'; toggle.setAttribute('role', 'group'); toggle.setAttribute('aria-label', 'Show light or dark mode');
  const toggles = ['light', 'dark'].map((t, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = `stage__mode stage__mode--${t}`;
    b.innerHTML = PHONE_ICON.replace('FILL', t === 'dark' ? 'currentColor' : 'none');
    b.setAttribute('aria-label', `${t === 'light' ? 'Light' : 'Dark'} mode`);
    b.addEventListener('click', () => setActive(i));
    toggle.append(b); return b;
  });
  pin.append(toggle);
  // desktop: a small label over each phone, one Replay under the pair
  const labels = ['Light mode', 'Dark mode'].map(text => { const l = document.createElement('span'); l.className = 'stage__label'; l.textContent = text; l.setAttribute('aria-hidden', 'true'); pin.append(l); return l; });
  const replay = document.createElement('button'); replay.type = 'button'; replay.className = 'stage__replay';
  replay.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v4h4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Replay</span>';
  replay.setAttribute('aria-label', 'Replay both animations');
  replay.addEventListener('click', () => { for (const p of phones) { p.video.currentTime = 0; play(p); } });
  pin.append(replay);
  const v3 = new THREE.Vector3();
  const toScreen = (x, y) => { v3.set(x, y, 0).project(camera); return [(v3.x + 1) / 2 * w, (1 - v3.y) / 2 * h]; };
  function placeOverlay() {
    if (mobile) return;
    phones.forEach((p, i) => { const [x, y] = toScreen(p.x ?? p.side * sep, PHONE.H / 2); labels[i].style.left = `${x}px`; labels[i].style.top = `${y}px`; });
    const [, yb] = toScreen(0, -PHONE.H / 2);
    replay.style.top = `${yb + 28}px`;
  }
  function setActive(i) { active = i; pin.dataset.active = i ? 'dark' : 'light'; toggles.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); }
  setActive(0);

  function resize() {
    w = pin.clientWidth; h = pin.clientHeight;
    mobile = w < MOBILE;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // fit: the phones fill ~70% of the height (room for labels above and Replay below) and at most ~86% of the width,
    // with a fixed 56px gap between them on screen
    const tall = 1.16, GAP = 56;
    const vfov = THREE.MathUtils.degToRad(camera.fov), t = Math.tan(vfov / 2);
    const dH = (tall / 2) / t / (mobile ? 0.7 : 0.7);
    const sepAt = d => (PHONE.W + GAP / (h / (2 * d * t))) / 2; // half the distance between phone centres, in scene units
    let d = dH;
    if (!mobile) { const span = 2 * sepAt(d) + PHONE.W; const dW = (span / 2) / (t * camera.aspect) / 0.86; d = Math.max(dH, dW); sep = sepAt(d); }
    else d = Math.max(dH, (0.62 / 2) / (t * camera.aspect) / 0.86);
    const lift = mobile ? -0.03 : -0.02; // on phones, room for the word above and the toggle below
    camera.position.set(0, 0.02 + lift, d);
    camera.lookAt(0, lift, 0);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(() => requestAnimationFrame(resize)).observe(pin);
  resize();

  // swipe between phones on mobile; vertical drags stay with the page
  let sw = null;
  canvas.addEventListener('pointerdown', e => { sw = { x: e.clientX, y: e.clientY }; });
  // a refused autoplay retries on a tap: click counts as a user gesture on iOS, pointerdown does not
  function retry() { if (!needsTap) return; needsTap = false; pin.classList.remove('needs-tap'); phones.forEach(p => { if (!p.playing) play(p); }); }
  canvas.addEventListener('click', retry);
  const playBadge = document.createElement('button'); playBadge.type = 'button'; playBadge.className = 'stage__play';
  playBadge.setAttribute('aria-label', 'Play the animation');
  playBadge.innerHTML = '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
  playBadge.addEventListener('click', retry);
  pin.append(playBadge);
  canvas.addEventListener('pointerup', e => {
    if (!sw || !mobile || mode === 'play') { sw = null; return; }
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y; sw = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > 1.5 * Math.abs(dy)) setActive(dx < 0 ? 1 : 0);
  });

  function progress() {
    const r = section.getBoundingClientRect();
    const enter = THREE.MathUtils.clamp((innerHeight - r.top) / innerHeight, 0, 1);
    const pinP = THREE.MathUtils.clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1);
    return { enter, pinP };
  }

  const listeners = new Set();
  function setMode(m) {
    if (m === mode) return; mode = m;
    for (const p of phones) p.setScreen(m === 'play' ? 'black' : 'video');
    section.classList.toggle('is-play', m === 'play');
    for (const f of listeners) f(m);
  }

  // ---------- loop ----------
  let raf = 0, last = 0, inView = false, spin = [0, 0];
  const clock = t => { const dt = frameDelta(t, last); last = Math.max(last, t); return dt; };
  function frame(t) {
    const dt = clock(t);
    const { enter } = progress();
    if (enter > 0.6) reveal();
    const turn = THREE.MathUtils.degToRad(25) * (1 - THREE.MathUtils.smoothstep(enter, 0.2, 1));
    pin.style.setProperty('--enter', THREE.MathUtils.smoothstep(enter, 0.1, 0.95).toFixed(3));
    phones.forEach((p, i) => {
      const targetX = mobile ? (i - active) * 1.4 : p.side * sep;
      p.x = p.x == null ? targetX : p.x + (targetX - p.x) * Math.min(1, dt * 7); // start in place, then glide
      p.holder.position.x = p.x;
      if (mode === 'video') spin[i] *= Math.max(0, 1 - dt * 3); // ease back to facing the viewer
      p.mesh.rotation.y = -p.side * turn + spin[i];
      p.mesh.rotation.x = 0.06 * (1 - enter);
      p.mesh.position.y = Math.sin(t / 1600 + i) * 0.008;
      p.update(dt);
    });
    // keep the videos running only while they show
    for (const p of phones) {
      const shows = mode === 'video' || !p.isBlack;
      if (p.playing && !shows && !p.video.paused) p.video.pause();
      if (p.playing && shows && p.video.paused) p.video.play().catch(() => {});
    }
    placeOverlay();
    renderer.render(scene, camera);
    if (inView) raf = requestAnimationFrame(frame);
  }
  const io = new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    if (inView) { last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }
    else { cancelAnimationFrame(raf); for (const p of phones) if (!p.video.paused) p.video.pause(); }
  });
  io.observe(section);

  return {
    phones, renderer, camera, scene, canvas, pin, setMode,
    get mode() { return mode; }, get mobile() { return mobile; }, get active() { return active; },
    onMode(f) { listeners.add(f); return () => listeners.delete(f); },
    spin,
    dispose() { inView = false; io.disconnect(); cancelAnimationFrame(raf); for (const p of phones) { p.video.pause(); p.video.removeAttribute('src'); p.video.load(); } renderer.dispose(); pmrem.dispose(); section.innerHTML = ''; },
  };
}
