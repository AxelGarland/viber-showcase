import { assignmentUrl } from '../downloads.js';
import { slapHeadline } from '../type.js';

function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
  n.append(...kids);
  return n;
}

// The close: THANK YOU, one line of thanks, one download for the whole assignment, and who made it.
export function mountOutro(section, { site, downloads }) {
  const heading = slapHeadline(el('h2', { class: 'display outro__thanks', tabindex: '-1' }), site.outro.thanks, { sticker: () => false });
  const thanksSub = el('p', { class: 'outro__sub-thanks' }, site.outro.thanksSub || '');
  // the slap waits until the heading is on screen
  heading.style.setProperty('--slap-state', 'paused');
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { heading.style.setProperty('--slap-state', 'running'); o.disconnect(); } }, { threshold: 0.4 }).observe(heading);
  const href = assignmentUrl(downloads);
  const label = 'Download assignment';
  const all = href
    ? el('a', { class: 'outro__all', href, download: '', target: '_blank', rel: 'noopener' }, label)
    : el('button', { class: 'outro__all', type: 'button', disabled: '' }, label);
  const includes = el('p', { class: 'outro__includes' }, 'Includes all 48 stickers as layered PSDs and PNG exports, the Hot Stuff sketches and process, and the After Effects projects and MP4s.');
  const site_ = site.outro.contact || '';
  const foot = el('footer', { class: 'outro__foot' }, el('span', { class: 'outro__name' }, site.outro.signoff));
  if (site_) foot.append(el('a', { class: 'outro__site', href: site_, target: '_blank', rel: 'noopener' }, site_.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')));
  section.append(el('div', { class: 'outro' }, heading, thanksSub, all, includes), foot);
  return { heading };
}
