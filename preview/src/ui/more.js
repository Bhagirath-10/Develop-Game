// "There is more below": a list that is longer than the screen fades at the edge where it goes on and shows a small
// arrow there (the pause menu and the chapters on a phone held sideways ended at the screen's edge as if that were all).
// watchMore(box) keeps the classes `more-up` / `more-dn` on the scrolling box; the look is in site/index.html.
let ro = null;
const seen = new WeakSet();
function look(box) {
  if (!box) return;          // (a row of a list that was drawn anew: it is watched once more after it has left the page)
  const room = box.scrollHeight - box.clientHeight;
  box.classList.toggle('more-up', room > 6 && box.scrollTop > 6);
  box.classList.toggle('more-dn', room > 6 && box.scrollTop < room - 6);
}
export function watchMore(box) {
  if (!box || seen.has(box)) return;
  seen.add(box); box.classList.add('u-more');
  const arrow = (c) => { const i = document.createElement('i'); i.className = c; i.setAttribute('aria-hidden', 'true'); return i; }, sign = arrow('u-more-dn'), up = arrow('u-more-up'); box.appendChild(sign); box.prepend(up); { const st = getComputedStyle(box); box.style.setProperty('--more-pb', st.paddingBottom); box.style.setProperty('--more-gap', /\d/.test(st.rowGap) ? st.rowGap : '0px'); }
  box.addEventListener('scroll', () => look(box), { passive: true });
  ro ||= typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((es) => { for (const e of es) look(e.target.classList.contains('u-more') ? e.target : e.target.parentElement); });
  if (ro) { ro.observe(box); for (const c of box.children) if (c !== sign && c !== up) ro.observe(c); }
  look(box);
}
