// Light / dark appearance switch: a sun and a moon in one capsule. Vertical beside the desktop chat phone,
// horizontal on phones (the CSS decides by the .ap--v / .ap--h class and the breakpoint).
const SUN = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M5.3 18.7L7 17M17 7l1.7-1.7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const MOON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M20 14.6A8.3 8.3 0 019.4 4a8.3 8.3 0 1010.6 10.6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';

export function appearanceToggle({ label = 'Appearance', what = '', initial = 'light', onChange, className = '' } = {}) {
  const box = document.createElement('div');
  box.className = `ap ${className}`.trim();
  box.setAttribute('role', 'group'); box.setAttribute('aria-label', label);
  const btns = [['light', 'Light', SUN], ['dark', 'Dark', MOON]].map(([mode, name, icon]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ap__btn'; b.dataset.mode = mode; b.innerHTML = icon;
    const text = `${name} ${what}`.trim();
    b.setAttribute('aria-label', text); b.title = text;
    b.setAttribute('aria-pressed', String(mode === initial));
    b.addEventListener('click', () => {
      btns.forEach(o => o.setAttribute('aria-pressed', String(o === b)));
      box.dataset.mode = mode;
      onChange?.(mode);
    });
    box.append(b);
    return b;
  });
  box.dataset.mode = initial;
  return box;
}
