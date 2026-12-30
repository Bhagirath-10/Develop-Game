// The map page of the pause menu: the map (map.js draws it), the list of its signs, its buttons (docs/design/27-better-map.md, 9.3;
// package M2).  Taken out of ui.js as it was; ui: the Ui of ui.js.
import { PauseMap, iconCanvas, routeCanvas } from './map.js';
import { BLIP_KINDS, kindLabel, RADAR_WORDS } from './radar_kinds.js';
import { gpsRoute, heatCircle } from './radar.js';
import { showsRoute } from './guidance.js';
import { POI_HI } from './strings.js';
import { glyph } from './padmode.js';
import { padw } from './pad_words.js';
import { mapCss } from './map_css.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };

export function buildMapPage(ui, body, res) {
  mapCss();
  body.classList.add('mp');
  const host = el('div', 'mp-host', body);
  const side = el('aside', 'mp-side', body);
  const g = ui.game; const m = ui.c.manifest(); const w = ui.c.world();
  if (!ui.data) { host.textContent = '…'; return; }
  const places = (m.pois || []).map((p) => ({ kind: p.kind, x: p.pos_km[0], y: p.pos_km[1], id: p.id, label: ui.lang === 'hi' ? (POI_HI[p.id] || p.name) : p.name }));
  const blips = () => {
    const out = [];
    if (g) for (const [id, b] of g.hud.blips) {
      if (id === 'ui:waypoint') continue;
      const p = g.blipPos(b); if (!p) continue;
      out.push({ kind: b.kind === 'giver' ? 'giver' : b.kind === 'side' ? 'side' : b.kind === 'event' ? (b.color === 'red' ? 'event_red' : 'event') : b.kind === 'npc' ? 'person' : BLIP_KINDS[b.kind] && b.kind !== 'area' && b.kind !== 'waypoint' ? b.kind : 'objective', x: p.x, y: p.y, letter: b.letter, label: b.label, color: b.color, shape: b.shape, area: b.area, seen: b.seen, note: b.note });
    }
    return out;
  };
  const player = () => { const k = w.toWorldKm(ui.c.state.pos); return { x: k.x, y: k.y, yaw: ui.c.state.yaw }; };
  ui.map = new PauseMap(host, {
    data: ui.data.map, manifest: m, base: ui.c.base, player, blips, places: () => places,
    chapter: () => (g ? g.progress.chapter : 1), lang: () => ui.lang, t: (k) => ui.t(k),
    waypoint: () => ui.waypoint, onWaypoint: (km) => ui.setWaypoint(km), resume: () => ui.resume(),
  });
  ui.map.view.s = 420; ui.map.centreOnPlayer();
  // legend: select a kind to jump to the nearest one
  const kinds = [['you', 'you'], ['giver', 'giver'], ['side', 'side_blip'], ['event', 'event_blip'], ['event_red', 'event_blip'], ['objective', 'objective_blip'], ['person', 'person'], ['waypoint', 'waypoint'],
    ['tirtha', 'tirtha'], ['ferry', 'ferry'], ['landmark', 'landmark'], ['activity', 'activity'], ['story_place', 'story_place'], ['viewpoint', 'viewpoint'],
    ...Object.keys(BLIP_KINDS).filter((k) => !['waypoint', 'objective', 'area', 'npc', 'giver', 'side', 'event'].includes(k)).map((k) => [k, () => kindLabel(k, ui.lang)])];
  el('h4', 'mp-h', side, esc(ui.t('legend')));
  const leg = el('div', 'mp-leg', side);
  for (const [k, label] of kinds) {
    const all = () => k === 'you' ? [player()] : k === 'waypoint' ? (ui.waypoint ? [ui.waypoint] : []) : [...blips(), ...places].filter((b) => b.kind === k);
    if (!all().length && k !== 'waypoint') continue;
    const b = el('button', 'mp-item', leg); b.type = 'button'; b.dataset.f = 'p'; b.dataset.ui = 'legend_' + k;
    b.appendChild(iconCanvas(k, k === 'giver' ? { letter: 'A' } : {})); el('span', '', b, esc(typeof label === 'function' ? label() : ui.t(label)));
    b.addEventListener('click', () => {
      const list = all(); if (!list.length) return; const me = player();
      list.sort((a, c) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(c.x - me.x, c.y - me.y));
      ui.map.view.x = list[0].x; ui.map.view.y = list[0].y; ui.map.view.s = Math.max(ui.map.view.s, 900); ui.map.redraw();
    });
  }
  ui.map.landLegend(leg, el);          // the land's towns, roads, rivers, fords and fog (src/ui/map.js, mapland.js)
  for (const [k, on] of [['route', () => !!gpsRoute() && showsRoute()], ['search', () => !!heatCircle()]]) {
    if (!on()) continue;
    const b = el('div', 'mp-item', leg); b.dataset.ui = 'legend_' + k; b.appendChild(routeCanvas(k)); el('span', '', b, esc(RADAR_WORDS[k][ui.lang] || RADAR_WORDS[k].en));
  }
  const tools = el('div', 'mp-tools', host);
  const tool = (id, label, fn, cls = '') => { const b = el('button', 'mp-tool ' + cls, tools, label); b.type = 'button'; b.title = ui.t(id); b.dataset.ui = 'map_' + id; b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); };
  tool('zoom_in', '+', () => ui.map.zoom(1.5)); tool('zoom_out', '−', () => ui.map.zoom(1 / 1.5));
  tool('centre', '◎', () => ui.map.centreOnPlayer());
  // names on and off, in a word (it said "Aa"); a small phone's legend is a tap away (shown over the map, tap again to hide)
  tool('labels', esc(ui.t('labels')), () => { ui.map.labels = !ui.map.labels; ui.map.redraw(); }, 'small word');
  tool('legend', esc(ui.t('legend')), () => { body.classList.toggle('leg-on'); }, 'small word leg');
  el('div', 'mp-cross', host);         // with a controller: the stick moves the map under this cross, X marks it
  el('div', 'mp-help', host, ui.mapHelp());
  res.mapKeys = true;
}
export function mapHelp(ui) { return ui.device === 'pad' ? `${glyph('X')}${esc(padw(ui.lang, 'mark'))} · ${glyph('Y')}${esc(padw(ui.lang, 'me'))} · ${glyph('LT')}${glyph('RT')}${esc(padw(ui.lang, 'zoom'))}` : esc(ui.t(ui.device === 'touch' ? 'map_help_touch' : 'map_help')); }
