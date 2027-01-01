// The map page of the pause menu (docs/design/27-better-map.md, 9.3; package M2): the map (map.js draws it) over the whole screen; over it float Back and
// More (the other pages), the name of the land he looks at, + and -, Me, Show, the goal, and a card for what he tapped.  The sheet "Show" has six switches
// and says what each sign means.  ui: the Ui of ui.js.
import { PauseMap, iconCanvas, routeCanvas } from './map.js';
import { BLIP_KINDS, kindLabel, RADAR_WORDS } from './radar_kinds.js';
import { gpsRoute, heatCircle } from './radar.js';
import { showsRoute } from './guidance.js';
import { POI_HI } from './strings.js';
import { glyph } from './padmode.js';
import { padw } from './pad_words.js';
import { mapCss } from './map_css.js';
import { signCanvas, dress, TONE, SHOW } from './map_signs.js';
import { mw, farText } from './map_words.js';
import { realmAt } from './mapland.js';
import { lw } from '../land/words.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const KEEP = 'mapshow', OPENED = 'mapopened', kept = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* (no storage: as new each time) */ } return null; };
const SAMPLE = { story: { kind: 'giver' }, work: { kind: 'side', job: 'courier', color: TONE.work }, shops: { kind: 'shop' }, finds: { kind: 'landmark' }, travel: { kind: 'ferry' }, names: { kind: 'near', pic: 'tale', color: '#6b4a2a' } };

export function buildMapPage(ui, body, res) {
  mapCss();
  body.classList.add('mp');
  const host = el('div', 'mp-host', body), side = el('aside', 'mp-side', body), panel = body.parentElement, head = panel && panel.querySelector('.p-head');
  const g = ui.game, m = ui.c.manifest(), w = ui.c.world(), lang = ui.lang, hi = lang === 'hi';
  if (!ui.data) { host.textContent = '…'; return; }
  const text = (t) => (t ? (hi ? t.hi || t.en : t.en) || '' : ''), places = (m.pois || []).map((p) => dress({ kind: p.kind, x: p.pos_km[0], y: p.pos_km[1], id: p.id, label: hi ? POI_HI[p.id] || p.name : p.name.replace(/ \(.*\)$/, '') }));
  const blips = () => {
    const out = [];
    if (g) for (const [id, b] of g.hud.blips) {
      if (id === 'ui:waypoint') continue;
      const p = g.blipPos(b); if (!p) continue;
      out.push({ id, kind: b.kind === 'event' ? (b.color === 'red' ? 'event_red' : 'event') : b.kind === 'npc' ? 'person' : BLIP_KINDS[b.kind] && b.kind !== 'area' && b.kind !== 'waypoint' ? b.kind : 'objective', x: p.x, y: p.y, job: b.job, label: b.label, color: b.color, area: b.area, seen: b.seen, note: b.note, missionId: b.missionId, location: b.location });
    }
    return out;
  };
  const player = () => { const k = w.toWorldKm(ui.c.state.pos); return { x: k.x, y: k.y, yaw: ui.c.state.yaw }; };
  // where he has to go now: the goal of the screen's upper left, else the next story (ui/goal_card.js)
  const goal = () => {
    const c = g && g.goalCard; if (!c) return null; let n = null, at = null; try { n = c.now(); at = n && c.place(n); } catch { return null; } if (!n || !at || n.kind === 'mark') return null;
    const k = g.f0ToKm(at.p); return { text: n.kind === 'next' ? n.title : n.text || n.title, name: at.name, x: k.x, y: k.y, next: n.kind === 'next' };
  };
  const names = new Map(), missionName = (id) => { if (!names.has(id)) { const d = g && g.campaign && g.campaign.defs && g.campaign.defs.get(id), q = ui.data.missions && ui.data.missions.find((x) => x.id === id); names.set(id, text((d && d.title) || (q && q.title))); } return names.get(id); };
  let plate = null, chip = null, chipAt = null, was = '';
  const closeTop = () => { if (head && head.classList.contains('open')) { more(false); return true; } if (body.classList.contains('leg-on')) { sheet(false); return true; } return false; };
  const map = ui.map = new PauseMap(host, {
    data: ui.data.map, manifest: m, base: ui.c.base, player, blips, places: () => places,
    chapter: () => (g ? g.progress.chapter : 1), lang: () => ui.lang, t: (k) => ui.t(k),
    waypoint: () => ui.waypoint, onWaypoint: (km) => ui.setWaypoint(km), resume: () => ui.resume(),
    location: (id) => { try { return g ? g.rawLocation(id, 0) || g.sys.rawPlace(id) : null; } catch { return null; } }, locName: (id) => { const l = g && g.locs && g.locs.get(id); return l && l.name; }, missionName, goal,
    nextId: () => { const nx = g && g.campaign && g.runner && !g.runner.busy ? g.campaign.next() : null; return nx ? 'giver:' + nx.id : null; },
    tapped: closeTop, changed: (pm) => said(pm), overs: () => [...(head ? head.children : [])].map((e) => e.getBoundingClientRect()),
    carded: (c) => { host.classList.toggle('carded', !!c); if (ui.device !== 'touch') { const f = c ? c.querySelector('.gold:not([disabled])') || c.querySelector('[data-ui=map_gate], [data-ui=map_mark], [data-ui=map_row]') || c.querySelector('[data-f]') : tools.lastChild; if (f && ui.focusEl) ui.focusEl(f, true); } },
  });
  map.view.s = 420; try { Object.assign(map.show, JSON.parse(kept(KEEP) || '{}')); map.labels = map.show.names !== false; delete map.show.names; } catch { /* (an old or broken note: all on) */ }

  // ---- More: the other pages of the pause
  const more = (on) => { if (!head) return; head.classList.toggle('open', on); mb.classList.toggle('on', on); map.redraw(); };
  const mb = head ? el('button', 'mp-more', null, esc(mw(lang, 'more'))) : null; if (mb) { mb.type = 'button'; mb.dataset.ui = 'map_more'; mb.dataset.f = 'p'; head.insertBefore(mb, head.children[1] || null); mb.addEventListener('click', () => more(!head.classList.contains('open'))); }
  // ---- + - Me Show
  plate = el('div', 'mp-plate mp-over', host, '<b></b><small></small>');
  const tools = el('div', 'mp-tools', host), tool = (id, label, title, fn, cls = '') => { const b = el('button', 'mp-tool mp-over ' + cls, tools, esc(label)); b.type = 'button'; b.title = title; b.dataset.f = 'p'; b.dataset.ui = 'map_' + id; b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); return b; };
  tool('zoom_in', '+', ui.t('zoom_in'), () => map.zoom(1.6)); tool('zoom_out', '−', ui.t('zoom_out'), () => map.zoom(1 / 1.6)); tool('centre', mw(lang, 'me'), ui.t('centre'), () => map.centreOnPlayer(), 'word');
  tool('legend', mw(lang, 'show'), ui.t('legend'), () => sheet(!body.classList.contains('leg-on')), 'word');
  // ---- the goal, at the lower left: a tap goes there and opens its card
  chip = el('button', 'mp-goal mp-over', host, '<span></span>'); chip.type = 'button'; chip.dataset.f = 'p'; chip.dataset.ui = 'map_goal'; chip.hidden = true; chip.style.display = 'none';
  chip.addEventListener('click', (e) => {
    e.stopPropagation(); if (!chipAt) return; const p = chipAt; if (map.ml) map.ml.pageFor(p); map.glide(p.x, p.y, Math.max(300, map.view.s)); const b = blips().filter((q) => (p.next ? q.kind === 'giver' : q.kind === 'objective')).sort((a, c) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(c.x - p.x, c.y - p.y))[0];
    if (p.mine) map.markCard(); else map.signCard(b && Math.hypot(b.x - p.x, b.y - p.y) < 0.08 ? b : { kind: 'objective', x: p.x, y: p.y, label: p.text });
  });
  const goalNow = () => { const mark = ui.waypoint; chipAt = mark ? { ...mark, mine: true, text: mw(lang, 'your_mark') } : goal(); const show = !!chipAt; chip.hidden = !show; chip.style.display = show ? '' : 'none'; if (!show) return; const me = player(), far = farText(Math.hypot(chipAt.x - me.x, chipAt.y - me.y) * 1000, lang), key = chipAt.text + far + !!mark; if (chip.dataset.k === key) return; chip.dataset.k = key; chip.innerHTML = `<span><b>${esc(chipAt.text)}</b><small>${esc([chipAt.next ? mw(lang, 'next') : '', far].filter(Boolean).join(' · '))}</small></span>`; chip.prepend(mark ? iconCanvas('waypoint', 32) : signCanvas({ kind: chipAt.next ? 'giver' : 'objective' }, 32)); };
  // ---- what land he looks at
  const said = (pm) => {
    if (!plate) return; const v = pm.view, k = `${Math.round(v.x * 20)},${Math.round(v.y * 20)},${v.s < 19},${v.s < 60},${pm.ml && pm.ml.page}`; goalNow(); if (k === was) return; was = k;
    let a = '', b = ''; const L = pm.ml && pm.ml.land; if (L) {
      if (v.s < 19) { a = lw(lang, 'bharata'); } else {
        const t = v.s >= 90 ? L.spec.settlements.filter((q) => q.name && pm.ml.shows(q)).map((q) => ({ q, d: Math.hypot(q.x - v.x, q.y - v.y) })).filter((q) => q.d < (q.q.wallS || q.q.size * 0.5) * 1.15 + 0.03).sort((p, q) => p.d - q.d)[0] : null;
        const r = ui.data.map.regions.find((q) => v.x >= q.bbox[0] && v.x < q.bbox[2] && v.y >= q.bbox[1] && v.y < q.bbox[3] && (q.map === 'heartland' || realmAt(v.x, v.y))), ch = g ? g.progress.chapter : 1;
        if (t) { a = pm.ml.nameOf(t.q, lang)[0]; b = lw(lang, t.q.kind); } else if (r && v.s >= 60) { a = hi ? r.name.hi || r.name.en : r.name.en; b = (r.chapter || 1) > ch ? mw(lang, 'opens', { n: r.chapter }) + (g && g.finds && g.finds() && g.finds().count(r.id).n ? ' · ' + g.finds().card(r.id, lang) : '') : pm.ml.seen(v.x, v.y) ? (g && g.finds && g.finds() ? g.finds().card(r.id, lang) : '') : mw(lang, 'unseen'); } else a = pm.ml.page ? (r ? (hi ? r.name.hi || r.name.en : r.name.en) : '') : lw(lang, 'heartland');
      }
    }
    plate.firstChild.textContent = a; plate.lastChild.textContent = b; plate.style.display = a ? '' : 'none';
  };
  el('div', 'mp-cross', host);         // with a controller: the stick moves the map under this cross, X marks it
  // the help line: on touch and keys only the first three times
  const n = Number(kept(OPENED) || 0); kept(OPENED, String(Math.min(9, n + 1))); el('div', 'mp-help' + (n >= 3 && ui.device !== 'pad' ? ' off' : '') + ' mp-over', host, ui.mapHelp());
  // the line of the keys at the foot of the screen (no touch): the lower parts stand over it
  const low = () => { const h = ui.layer.querySelector('.ui-hints'), v = h && getComputedStyle(h).display !== 'none' ? 34 : 0; if (map.low !== v) { map.low = v; host.style.setProperty('--mp-low', v + 'px'); map.redraw(); } };
  map.low = ui.device === 'touch' ? 0 : 34; host.style.setProperty('--mp-low', map.low + 'px'); setTimeout(low, 60);
  goalNow(); map.centreOnPlayer();

  // ---- the sheet "Show"
  let built = false; const build = () => {
    if (built || map.gone) return; built = true;
    const sh = el('div', 'mp-sh', side, `<b>${esc(mw(lang, 'show'))}</b>`), x = el('button', 'mc-x', sh, '✕'); x.type = 'button'; x.dataset.f = 'p'; x.dataset.ui = 'map_sheet_close'; x.title = mw(lang, 'close'); x.addEventListener('click', () => sheet(false));
    const sw = el('div', 'mp-sw', side); for (const k of [...SHOW, 'names']) {
      const on = () => (k === 'names' ? map.labels : map.show[k]), b = el('button', on() ? 'on' : '', sw, `<span>${esc(mw(lang, k))}</span><i>✓</i>`); b.type = 'button'; b.dataset.f = 'p'; b.dataset.ui = k === 'names' ? 'map_labels' : 'map_show_' + k; b.setAttribute('aria-pressed', String(!!on())); b.prepend(signCanvas(SAMPLE[k], 30));
      b.addEventListener('click', () => { if (k === 'names') map.labels = !map.labels; else map.show[k] = !map.show[k]; b.classList.toggle('on', on()); b.setAttribute('aria-pressed', String(!!on())); kept(KEEP, JSON.stringify({ ...map.show, names: map.labels })); map.closeCard(); map.redraw(); });
    }
    el('h4', 'mp-h', side, esc(mw(lang, 'signs'))); const leg = el('div', 'mp-leg', side);
    // a tap on a sign's row goes to the nearest one
    const kinds = [['you', 'you'], ['giver', 'giver'], ['objective', 'objective_blip'], ['waypoint', 'waypoint'], ['side', 'side_blip'], ['event', 'event_blip'], ['event_red', 'event_blip'], ['person', 'person'], ['tirtha', 'tirtha'], ['ferry', 'ferry'], ['landmark', 'landmark'], ['activity', 'activity'], ['story_place', 'story_place'], ['viewpoint', 'viewpoint'],
      ...Object.keys(BLIP_KINDS).filter((k) => !['waypoint', 'objective', 'area', 'npc', 'giver', 'side', 'event'].includes(k)).map((k) => [k, () => kindLabel(k, lang)])];
    for (const [k, label] of kinds) {
      const all = () => (k === 'you' ? [player()] : k === 'waypoint' ? (ui.waypoint ? [ui.waypoint] : []) : [...blips(), ...places].filter((b) => b.kind === k)), first = all()[0]; if (!first && k !== 'waypoint') continue;
      const b = el('button', 'mp-item', leg); b.type = 'button'; b.dataset.f = 'p'; b.dataset.ui = 'legend_' + k; b.appendChild(k === 'you' || k === 'waypoint' ? iconCanvas(k) : signCanvas(PLACES.has(k) ? { kind: k } : { kind: k, job: first.job, color: first.color })); el('span', '', b, esc(typeof label === 'function' ? label() : ui.t(label)));
      b.addEventListener('click', () => { const list = all(); if (!list.length) return; const me = player(); list.sort((a, c) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(c.x - me.x, c.y - me.y)); sheet(false); map.view.x = list[0].x; map.view.y = list[0].y; map.view.s = Math.max(map.view.s, 900); map.redraw(); });
    }
    map.landLegend(leg, el);          // the land's towns, roads, rivers, fords and fog (map.js, mapland.js)
    for (const [k, on] of [['route', () => !!gpsRoute() && showsRoute()], ['search', () => !!heatCircle()]]) { if (!on()) continue; const b = el('div', 'mp-item', leg); b.dataset.ui = 'legend_' + k; b.appendChild(routeCanvas(k)); el('span', '', b, esc(RADAR_WORDS[k][lang] || RADAR_WORDS[k].en)); }
  };
  function sheet(on) { if (on) { build(); map.closeCard(); more(false); } body.classList.toggle('leg-on', on); if (ui.device !== 'touch') { const f = on ? side.querySelector('.mp-sw button') : tools.lastChild; if (f) ui.focusEl(f, true); } map.redraw(); }
  setTimeout(build, 400);          // (made a moment after the map is there: it opens at once)
  // Back closes what is open first; the pad's left and right go along the buttons of the card
  res.innerBack = () => { if (closeTop()) return true; if (map.cardEl) { map.closeCard(); map.redraw(); return true; } return false; };
  const step = (d) => () => { if (!map.cardEl && !body.classList.contains('leg-on') && !(head && head.classList.contains('open'))) return false; ui.move(d, 'v'); return true; };
  res.right = step(1); res.left = step(-1); res.focusFirst = () => tools.lastChild; res.mapKeys = true;
}
const PLACES = new Set(['tirtha', 'ferry', 'landmark', 'activity', 'story_place', 'viewpoint']);
export function mapHelp(ui) { return ui.device === 'pad' ? `${glyph('X')}${esc(padw(ui.lang, 'mark'))} · ${glyph('Y')}${esc(padw(ui.lang, 'me'))} · ${glyph('LT')}${glyph('RT')}${esc(padw(ui.lang, 'zoom'))}` : esc(ui.t(ui.device === 'touch' ? 'map_help_touch' : 'map_help')); }
