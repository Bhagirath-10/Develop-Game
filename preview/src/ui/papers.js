// The two papers that come with the store app: the privacy policy (privacy.html) and the licences of other people's work
// (licences.txt), opened from the Credits page inside the game.  release.yml puts both files beside the page; a page
// without them (the review preview) shows no buttons.
const CSS = `.pp-links { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; margin: 10px 0 4px; }
.pp-links button { font: inherit; min-height: 40px; padding: 6px 16px; border-radius: 20px; border: 1px solid rgba(243, 208, 138, 0.5); background: rgba(0, 0, 0, 0.35); color: #f3e6c8; cursor: pointer; }
.pp { max-width: 42rem; margin: 0 auto; padding: 4px 16px 40px; font-size: 15px; line-height: 1.6; user-select: text; -webkit-user-select: text; overflow-wrap: anywhere; }
.pp h1 { font-size: 20px; } .pp h2 { font-size: 16px; } .pp h1, .pp h2 { color: #e0ad4f; margin: 18px 0 4px; }
.pp pre { white-space: pre-wrap; font: 12px/1.5 ui-monospace, monospace; margin: 0; }`;
export const PAPERS = { privacy: 'privacy.html', licences: 'licences.txt' };
const got = {};
// the file's text, or null when it did not come with this page (a server may answer with the game's own page instead)
function read(id) {
  return got[id] ||= fetch(PAPERS[id]).then((r) => (r.ok ? r.text() : null)).then((t) => (t && (id === 'privacy' ? /<section[^>]*lang=/.test(t) : !/^\s*</.test(t)) ? t : null)).catch(() => { got[id] = null; return null; });
}
function style() { if (document.getElementById('pp-css')) return; const s = document.createElement('style'); s.id = 'pp-css'; s.textContent = CSS; document.head.appendChild(s); }

export function paperLinks(ui, parent) {
  style(); const row = document.createElement('div'); row.className = 'pp-links'; parent.querySelector('.cr-sub').after(row);
  for (const id of Object.keys(PAPERS)) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.ui = id; b.textContent = ui.t(id); b.hidden = true; row.appendChild(b);
    b.addEventListener('click', () => ui.push(id)); read(id).then((t) => { b.hidden = !t; });
  }
}
export function buildPaper(ui, body, id) {
  style(); const box = document.createElement('div'); box.className = 'pp'; box.dataset.ui = 'paper'; body.appendChild(box);
  read(id).then((t) => {
    if (!t) return;
    if (id === 'licences') { const p = document.createElement('pre'); p.textContent = t; box.appendChild(p); return; }
    const doc = new DOMParser().parseFromString(t, 'text/html'), s = doc.querySelector(`section[lang="${ui.lang === 'hi' ? 'hi' : 'en'}"]`) || doc.querySelector('section'); if (!s) return;
    for (const x of s.querySelectorAll('script, style, iframe')) x.remove();
    for (const a of s.querySelectorAll('a')) if ((a.getAttribute('href') || '').startsWith('#')) (a.closest('p') || a).remove(); else a.replaceWith(a.textContent);       // no page opens outside the game: the address stands there as words
    box.append(...[...s.childNodes].map((x) => document.importNode(x, true)));
  });
}
