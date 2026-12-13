// Small helpers for kinetic headlines and the slide counter.
export function splitWords(text) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  return words.map((t, i) => ({ text: t, i, last: i === words.length - 1 }));
}

export function nearestIndex(centers, mid) {
  let best = -1, d = Infinity;
  centers.forEach((c, i) => { const k = Math.abs(c - mid); if (k < d) { d = k; best = i; } });
  return best;
}

export function counterText(index, total) {
  const pad = n => String(n).padStart(2, '0');
  return `${pad(Math.max(0, index) + 1)} / ${pad(total)}`;
}

// Builds a headline whose words slap in one by one. `sticker` picks which word gets the die-cut sticker look.
export function slapHeadline(el, text, { sticker = w => w.last } = {}) {
  el.textContent = '';
  el.setAttribute('aria-label', text);
  for (const w of splitWords(text)) {
    const s = document.createElement('span');
    s.className = `slap${sticker(w) ? ' sticker-word' : ''}`;
    s.setAttribute('aria-hidden', 'true');
    s.style.setProperty('--i', w.i);
    s.textContent = w.text;
    el.append(s, ' ');
  }
  return el;
}
