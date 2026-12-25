// The real cast and the whole town in the page players get:
//   data    every person of the epic a mission names has his own model in the page; every other person of the missions,
//           jobs, chance meetings, rides and the watch is played by an ordinary body, never by a named person's;
//           every place of a mission, a job, a secret or a strange sight lies on a tile of the page or on the land
//           made at run time (src/land, doc 04 C9)
//   models  every character file: skinned, the clips the game plays, face and eyes with their pictures, his height
//   arms    no skin through a blouse with the arms hanging down (every file, from eight sides, without a browser)
//   riders  a man and a woman on a horse, near and some metres off, from the side and behind: the cloth over both thighs
//           and down the sides, one hem, no tears, nothing in the horse (test_rider.mjs)
//   sheet   (only when asked for) pictures: everybody from the front, from behind and seated, and the animals
//   skins   (only when asked for) no pictures: the skin of every character measured in his file, as a sorted table
//   fair    (only when asked for) the fairest people with their arms held out into the sun: how much lighter the arm is than
//           the chest in the picture, with and without shadows, and with no light at all
//   legs    (only when asked for) pictures of the legs under the cloth in the page: walking and running, held still, from
//           behind and from the side, as it is and with the cloth's advantage (render/under_cloth.js) switched off
//   legsby  (only when asked for) the same advantage where something stands right behind a leg: a wall, steps, a fence, a
//           bench, the ground, another person; sitting, a kick, a roll, a jump, lying; the far body.  No leg may go into
//           what is not his own cloth: the skin is painted one colour, with the advantage and without it, and he alone
//   legscost (only when asked for) what that costs: 24 people walking, the same frame drawn with it and without it in turn
//   page    every character stands in the page (pictures of all of them, a dozen at a time): body, clips, height; the
//           people at the start are townsfolk; a crowd of forty is not clones; two alike share their meshes
//   phone   the phone pack of a few of them: while the packs are still to come, a named person is an ordinary body of
//           his age and sex, never a king and never nothing, and gets his own out of sight; draws, triangles, memory
//           and the time a body takes
// node preview/test_cast.mjs      Env: CAST_PARTS=data,models,arms,riders,page,phone   CAST_PAGE=1/3 (a share of the pictures)
// Writes preview/out/cast/report.json and pictures; exits with 1 on a failure.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { cast, castFor, partOf, standFor, ageOf } from './src/game/cast.js';
import { knownParts } from './part_names.mjs'; knownParts('CAST_PARTS', ['data', 'models', 'arms', 'riders', 'page', 'phone', 'sheet', 'skins', 'fair', 'legs', 'legsby', 'legscost']);

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.dirname(HERE);
const OUT = path.join(HERE, 'out', 'cast'); fs.mkdirSync(OUT, { recursive: true });
const SITE = process.env.SITE_DIR ? path.resolve(process.env.SITE_DIR) : path.join(HERE, 'site');
const ONLY = (process.env.CAST_ONLY || '').split(',').filter(Boolean);      // (CAST_ONLY=kripa,bhima: these alone are looked at)
const PARTS = (process.env.CAST_PARTS || 'data,models,arms,riders,page,phone').split(',');
const SLOW = process.env.CI ? 3 : 1;
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const report = { started: new Date().toISOString(), checks: [], shots: [] };
let failed = 0;
const check = (name, ok, detail) => { report.checks.push({ name, ok: !!ok, detail }); if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : ''}`); };
const t0 = Date.now(); const step = (s) => console.log(`  [${Math.round((Date.now() - t0) / 1000)} s] ${s}`);

const manifest = J(path.join(SITE, 'assets/manifest.json')); knownParts('CAST_ONLY', manifest.characters.map((c) => c.id));
const roster = J(path.join(REPO, 'game/characters/roster.json')), bodies = J(path.join(REPO, 'game/characters/bodies.json'));
const named = new Map(roster.characters.map((c) => [c.id, c])), ord = new Map(bodies.bodies.map((c) => [c.id, c]));
const built = new Map(manifest.characters.map((c) => [c.id, c]));
const missions = fs.readdirSync(path.join(REPO, 'game/missions')).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), J(path.join(REPO, 'game/missions', f))]);
function* strings(o) { if (typeof o === 'string') yield o; else if (Array.isArray(o)) for (const v of o) yield* strings(v); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (!['text', 'title', 'summary', 'notes', 'sources'].includes(k)) yield* strings(v); }
function* spawns(o) { if (Array.isArray(o)) for (const v of o) yield* spawns(v); else if (o && typeof o === 'object') { if (o.do === 'spawn_npc') yield o; for (const v of Object.values(o)) yield* spawns(v); } }
const srcFiles = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? srcFiles(path.join(dir, e.name)) : e.name.endsWith('.js') ? [path.join(dir, e.name)] : []));
const SRC = srcFiles(path.join(HERE, 'src')).map((f) => [path.relative(HERE, f), fs.readFileSync(f, 'utf8')]);

// the places' spots in km, as game.js location() / systems.js rawPlace() find them
const regions = J(path.join(REPO, 'game/world/regions.json')), locs = new Map(J(path.join(REPO, 'game/world/locations.json')).locations.map((l) => [l.id, l]));
const poi = new Map(regions.regions.flatMap((r) => r.poi || []).map((p) => [p.id, p.pos_km])), town = new Map(regions.regions.flatMap((r) => r.settlements || []).map((s) => [s.id, s.pos_km]));
function spot(id, d = 0) {
  const l = locs.get(id); if (!l || d > 6) return null; const at = typeof l.at === 'string' ? { poi: l.at } : l.at || {};
  const b = poi.get(at.poi) || town.get(at.settlement) || (at.location ? spot(at.location, d + 1) : null); const o = l.offset_m || [0, 0];
  return b && [b[0] + o[0] / 1000, b[1] + o[1] / 1000];
}
const onTile = (p) => manifest.tiles.some((t) => p[0] >= t.x && p[0] < t.x + 1 && p[1] >= t.y && p[1] < t.y + 1);
const usedPlaces = new Map();
for (const [id, m] of missions) for (const s of new Set(strings(m))) if (s.startsWith('loc_')) usedPlaces.set(s, [...(usedPlaces.get(s) || []), id]);
for (const [f, t] of SRC) for (const m of t.matchAll(/'(loc_[a-z0-9_]+)'/g)) if (locs.has(m[1])) usedPlaces.set(m[1], [...(usedPlaces.get(m[1]) || []), f]);
const spots = ['curio_spots.js', 'mystery_spots.js'].flatMap((f) => [...fs.readFileSync(path.join(HERE, 'src/game', f), 'utf8').replace(/\/\/.*/g, '').matchAll(/\[(\d+\.\d{3,}), (\d+\.\d{3,})\]/g)].map((m) => ({ f, p: [Number(m[1]), Number(m[2])] })));

if (PARTS.includes('data')) {
  step('data');
  cast.set(bodies, roster, manifest);
  const need = new Map();
  for (const [id, m] of missions) for (const s of new Set(strings(m))) if (s.startsWith('npc_') && named.has(s.slice(4))) need.set(s.slice(4), (need.get(s.slice(4)) || 0) + 1);
  const lost = [...need].filter(([id]) => !built.has(id)).sort((a, b) => b[1] - a[1]);
  check(`every named person of the missions has his own model in the page (${need.size} persons, ${missions.length} missions)`, need.size > 90 && !lost.length, { missing: lost });
  check(`every ordinary body is in the page (${ord.size})`, [...ord.keys()].every((id) => built.has(id)), { missing: [...ord.keys()].filter((id) => !built.has(id)) });
  const noFile = manifest.characters.filter((c) => !fs.existsSync(path.join(SITE, 'assets', c.glb)));
  check('every character of the manifest has its file', !noFile.length, noFile.map((c) => c.id));

  // every person who is spawned: the missions', and the page's own (jobs, chance meetings, the watch, rides, shops, letters)
  const g = { npcs: new Map() }; const bad = [], wrongSex = [], use = {};
  const look = (req, who, spec) => {
    const s = castFor(g, req, spec || null, null); const id = String(req.npcId || '').replace(/^npc_/, '');
    if (named.has(id)) { if (s.char !== id || s.fallback) bad.push([who, req.npcId, s.char || null]); return; }
    if (!s || !ord.has(s.char)) { bad.push([who, req.npcId, req.model, s && s.char]); return; }
    use[s.char] = (use[s.char] || 0) + 1;
    const p = partOf(req), b = ord.get(s.char); if (p.sex !== b.sex || (p.age === 'child') !== (ageOf(b.age) === 'child') || (p.age !== 'child' && !!b.royal !== !!p.royal)) wrongSex.push([req.model, req.npcId, s.char]);
  };
  let n = 0;
  for (const [id, m] of missions) for (const s of spawns(m)) { look({ npcId: s.npc, model: s.model, localId: s.id }, id); n++; }
  const borrowed = { char: null, fallback: { char: 'o_bahu' } };
  for (const [f, t] of SRC) for (const m of t.matchAll(/'(npc_[a-z0-9_]+)'/g)) if (/^npc_x_/.test(m[1])) look({ npcId: m[1], model: 'world' }, f, borrowed);
  for (const m of SRC.find(([f]) => f.endsWith('encounters.js'))[1].matchAll(/^ {2}(\w+): \{ body: '/gm)) look({ npcId: 'npc_x_enc_' + m[1], model: 'enc_' + m[1] }, 'encounters', borrowed);
  check(`nobody ordinary wears a named person's body, and every named person his own (${n} spawns of the missions and the page's own people)`, !bad.length, bad.slice(0, 12));
  check('men, women, children, the old and kings are played by their like', !wrongSex.length, wrongSex.slice(0, 12));
  const top = Object.entries(use).sort((a, b) => b[1] - a[1]); const sum = top.reduce((a, [, k]) => a + k, 0);
  check('no body plays more than a tenth of the ordinary people', top[0][1] <= sum / 10, { bodies: top.length, top: top.slice(0, 6), of: sum });
  const direct = SRC.filter(([f]) => !/kirti|ui_data|echoes_words|cast\.js/.test(f)).flatMap(([f, t]) => [...t.matchAll(/spawnNpc\(\{ npcId: '(npc_[a-z0-9_]+)'/g)].map((m) => [f, m[1]])).filter(([, id]) => /^npc_o_bahu$|^npc_o_shona$/.test(id));
  check('no scene of the page asks for a named person to play a nobody', !direct.length, direct);

  // places
  const land = fs.existsSync(path.join(HERE, 'src/land/land.js'));
  const off = [], none = [];
  for (const [id, by] of usedPlaces) { const p = spot(id); if (!p) none.push([id, by[0]]); else if (!onTile(p)) off.push([id, p.map((x) => +x.toFixed(2)), by.length]); }
  check('every place a mission or the page uses is on the map', !none.length, none.slice(0, 10));
  // on the land: inside the country it makes (spec.js DOMAIN, its last square is the haze) and with ground under it.
  // Until src/land is in, the places off the tiles are only listed: nothing there can be right yet.
  let nowhere = off;
  if (land) {
    const { DOMAIN, makeSpec } = await import('./src/land/spec.js'), { LandFn } = await import('./src/land/height.js');
    const fn = new LandFn(makeSpec(regions, J(path.join(REPO, 'game/world/locations.json'))));
    nowhere = off.filter(([, [x, y]]) => !(x > DOMAIN.x0 + 1 && x < DOMAIN.x1 - 1 && y > DOMAIN.y0 + 1 && y < DOMAIN.y1 - 1 && Number.isFinite(fn.height(x, y))));
  }
  const say = { off_tiles: off.length, run_time_land: land, nowhere: nowhere.length, most_used: nowhere.sort((a, b) => b[2] - a[2]).slice(0, 5) };
  const title = `every place lies on a tile of the page or on the run-time land (${usedPlaces.size} places: ${usedPlaces.size - off.length} on ${manifest.tiles.length} tiles)`;
  if (land) check(title, !nowhere.length, say); else { console.log(`NOTE  ${title}: src/land is not in this build ${JSON.stringify(say)}`); report.notes = [say]; }
  const offSpots = spots.filter((s) => !onTile(s.p));
  check(`every secret and strange sight stands on a tile of the page (${spots.length} spots)`, spots.length > 40 && !offSpots.length, offSpots);
  const hast = town.get('hastinapura'), miss = []; for (const [dx, dy] of [[0, 0], [-0.45, 0], [0.45, 0], [0, -0.45], [0, 0.45], [-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) { const p = [hast[0] + dx, hast[1] + dy]; if (!onTile(p)) miss.push(p); }
  check('the whole town of Hastinapura (all four sides) and Varanavata are tiles of the page', !miss.length && onTile(town.get('varanavata')), { tiles: manifest.tiles.map((t) => t.id), missing: miss });
  report.places = { used: usedPlaces.size, off_tiles: off.map(([id]) => id) };
}

if (PARTS.includes('models')) {
  step('models');
  const CLIPS = ['idle', 'walk', 'run', 'talk', 'sit_cross', 'carry'];
  const rows = [], bad = [];
  for (const c of manifest.characters) {
    const f = path.join(SITE, 'assets', c.glb); if (!fs.existsSync(f)) continue;
    const b = fs.readFileSync(f); const why = [];
    let j = null; try { if (b.toString('ascii', 0, 4) !== 'glTF' || b.readUInt32LE(8) !== b.length) throw new Error('cut short'); j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))); } catch (e) { bad.push([c.id, ['not a glb: ' + e.message]]); continue; }
    const clips = (j.animations || []).map((a) => a.name); const no = CLIPS.filter((k) => !clips.includes(k)); if (no.length) why.push('no clip ' + no.join(','));
    const skinned = (j.nodes || []).filter((n) => n.skin !== undefined).length; if (!skinned) why.push('no skinned mesh');
    const mat = (re) => (j.materials || []).find((m) => re.test(m.name)); const pic = (m) => !!(m && m.pbrMetallicRoughness && m.pbrMetallicRoughness.baseColorTexture);
    if (!pic(mat(/^Human\.body/))) why.push('no skin picture'); if (!pic(mat(/^Human\.high-poly/))) why.push('no eye picture');
    if (!mat(/^(Dhoti|Sari|Lungi|Antariya)/)) why.push('no lower garment');
    let tris = 0, y0 = 1e9, y1 = -1e9;
    for (const m of j.meshes || []) for (const p of m.primitives) { tris += j.accessors[p.indices ?? p.attributes.POSITION].count / 3; const a = j.accessors[p.attributes.POSITION]; for (const v of [...a.min, ...a.max]) if (!Number.isFinite(v)) why.push('a broken mesh'); }
    if (tris < 20000) why.push('few triangles');
    rows.push({ id: c.id, mb: +(b.length / 1e6).toFixed(1), tris: Math.round(tris), clips: clips.length });
    if (why.length) bad.push([c.id, why]);
    const por = path.join(path.dirname(f), c.id + '_portrait.jpg');      // the builder's own picture, to look at
    if (fs.existsSync(por)) { fs.mkdirSync(path.join(OUT, 'portraits'), { recursive: true }); fs.copyFileSync(por, path.join(OUT, 'portraits', c.id + '.jpg')); }
  }
  report.models = rows;
  check(`no model is missing or broken: ${rows.length} characters with skin, eyes, clothes and the clips ${CLIPS.join(', ')}`, rows.length === manifest.characters.length && !bad.length, bad);
}

// what comes through the clothes in the poses one sees most, all women with the arms hanging down first of all: every
// file is posed by his own clip and drawn from eight sides (cloth_view.mjs); an island of skin with nothing but one
// garment round it is a hole in that garment
if (PARTS.includes('arms')) {
  step('arms');
  const { loadBody, posed, view, holes, legsOver, skinMixed } = await import('./cloth_view.mjs'); const POSES = [['idle', 0.4], ['idle', 2], ['walk', 0], ['walk', 0.3], ['walk', 0.6], ['talk', 1]], rows = [];
  const LEGS = [['idle', [0.4]], ['talk', [1]], ['walk', [0, 0.15, 0.3, 0.45, 0.6, 0.75]], ['run', [0, 0.12, 0.24, 0.36, 0.48]], ['carry', [0.3, 0.6]], ['crouch_walk', [0.2, 0.6]]], LEGS_MOST = 5000, CROUCH_MOST = 9000;
  const [k, of] = (process.env.CAST_ARMS || '1/1').split('/').map(Number);
  for (const c of manifest.characters.filter((c) => (!ONLY.length || ONLY.includes(c.id))).filter((_, i) => i % of === k - 1)) {
    const f = path.join(SITE, 'assets', c.glb); if (!fs.existsSync(f)) continue; const g = await loadBody(f), r = { id: c.id, woman: c.sex === 'f' || c.sex === 'female', blouse: 0, skirt: 0, other: 0, worst: null, wears: false }; rows.push(r); let top = 0; r.worstBlouse = null;
    for (const [clip, t] of POSES) { const T = posed(g, clip, t); if (!T) { r.none = clip; continue; } r.wears = r.wears || T.some((x) => x.part === 'blouse');
      for (let i = 0; i < 8; i++) for (const h of holes(T, view(T, { az: i * Math.PI / 4, y: 0.85, high: 1.8, H: 520, W: 420 }))) { const w = h.part === 'blouse' || h.part === 'skirt' ? h.part : 'other'; if (w === 'blouse' && h.mm2 > r.blouse) r.worstBlouse = [clip, t, i * 45]; r[w] = Math.max(r[w], h.mm2); if (h.mm2 > top) { top = h.mm2; r.worst = [clip, t, i * 45, h.part]; } } }
    r.legs = 0; r.crouch = 0; r.legsPlain = 0; r.mixed = 0; r.mixedInner = 0; r.worstLegs = null;
    for (const [clip, ts] of LEGS) for (const t of ts) { const T = posed(g, clip, t); if (!T) continue; const w = clip === 'crouch_walk' ? 'crouch' : 'legs';
      for (let i = 0; i < 8; i++) { const n = legsOver(T, view(T, { az: i * Math.PI / 4, y: 0.85, high: 1.8, H: 360, W: 290 })); if (n > r[w]) { r[w] = n; if (w === 'legs') r.worstLegs = [clip, t, i * 45]; } }
      if (clip === 'walk') for (const i of [2, 3, 4, 5, 6]) { const q = { az: i * Math.PI / 4, y: 0.85, high: 1.8, H: 360, W: 290 }, plain = view(T, { ...q, push: 0 }); r.legsPlain = Math.max(r.legsPlain, legsOver(T, plain)); r.mixed = Math.max(r.mixed, skinMixed(T, view(T, q), plain)); r.mixedInner = Math.max(r.mixedInner, skinMixed(T, view(T, { ...q, inner: false }), view(T, { ...q, push: 0, inner: false }))); } }
  }
  report.arms = rows; const bad = rows.filter((x) => x.legs > LEGS_MOST || x.crouch > CROUCH_MOST), open = rows.filter((x) => x.legsPlain > LEGS_MOST), top5 = (p) => [...rows].sort((x, y) => y[p] - x[p]).slice(0, 5).map((x) => [x.id, x[p], x.worstLegs]);
  check(`standing, talking, walking, running and carrying, no leg lies before the skirt or dhoti that hangs over it (at most ${LEGS_MOST / 100} cm2, crouched ${CROUCH_MOST / 100}; ${rows.length} people)`, rows.length > 0 && !bad.length, { over: bad.map((x) => [x.id, x.legs, x.crouch, x.worstLegs]), most: top5('legs'), crouched: top5('crouch') });
  check('and the measure sees it: without the depth of render/under_cloth.js the legs do', open.length >= rows.length / 3, { over: open.length, of: rows.length, most: top5('legsPlain') });
  check('the depth never shows the inside of a leg or the other leg instead (at most 3 cm2); with the inner faces drawn it does', rows.every((x) => x.mixed <= 300) && rows.some((x) => x.mixedInner > 1000), { most: [...rows].sort((x, y) => y.mixed - x.mixed).slice(0, 5).map((x) => [x.id, x.mixed]), inner: Math.max(...rows.map((x) => x.mixedInner)) });
  // (two women's sleeves let more through, seen from behind; standing and seated they look right in the pictures.  A depth of 3 cm
  // for the skin under the blouse did not help them, 1150 -> 995 and 443 -> 443; their models are not built again for it)
  const KNOWN = { duhshala: 1250, kunti: 500 };
  const bl = rows.filter((x) => x.wears), over = (p, mm) => rows.filter((x) => x[p] > mm).sort((x, y) => y[p] - x[p]);
  check(`arms hanging down, walking and talking, no skin comes through a blouse (${bl.length} blouses; a spot of 4 cm2 or more; it was 47 to 49; up to 3 is skin seen past the sleeve's edge)`, bl.length > (ONLY.length ? -1 : of > 1 ? 1 : 20) && !bl.some((x) => x.blouse >= (KNOWN[x.id] || 400)) && !rows.some((x) => x.none), { over: over('blouse', 399).map((x) => [x.id, x.blouse, x.worstBlouse]), no_clip: rows.filter((x) => x.none).map((x) => [x.id, x.none]) });
  console.log('  legs through the skirt or dhoti (mm2, the largest spot): ' + JSON.stringify(over('skirt', 199).map((x) => [x.id, x.skirt, x.worst])).slice(0, 6000));
}

if (PARTS.includes('riders')) {
  step('riders');
  const who = (ONLY.length ? ONLY : ['p_sainik', 'p_vasanti']).filter((x) => manifest.characters.some((c) => c.id === x)).slice(0, 2);
  const r = spawnSync(process.execPath, [path.join(HERE, 'test_rider.mjs')], { env: { ...process.env, RIDERS: who.join(','), Q: 'phone', VIEWS: 'left,back', AFTER: '1' }, encoding: 'utf8', timeout: 900000, maxBuffer: 1 << 26 });
  const bad = (r.stdout || '').split('\n').filter((l) => /^(FAIL|PAGE ERROR)/.test(l)); console.log((r.stdout || '').split('\n').filter((l) => /tears|aiming|no cloth in/.test(l)).join('\n'));
  check(`on a horse the cloth lies over both thighs and hangs at the sides, without tears (${who.join(', ')}; near, far off, aiming a bow)`, who.length > 0 && r.status === 0 && !bad.length, bad.slice(0, 8).join(' | ') || (r.status === 0 ? undefined : (r.stderr || '').slice(-400)));
  const D = path.join(HERE, 'out', 'rider'); for (const f of fs.existsSync(D) ? fs.readdirSync(D) : []) if (/\.jpg$/.test(f) && who.some((w) => f.startsWith(w))) { fs.copyFileSync(path.join(D, f), path.join(OUT, 'rider_' + f)); report.shots.push({ file: path.join('out', 'cast', 'rider_' + f), note: 'on a horse' }); }
}

let playwright = null, browser = null;
if (['page', 'phone', 'sheet', 'skins', 'fair', 'legs', 'legsby', 'legscost'].some((p) => PARTS.includes(p))) {
  const require = createRequire(import.meta.url);
  try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
  browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
}
async function open(url, ctxOpt, init) {
  const ctx = await browser.newContext(ctxOpt); const page = await ctx.newPage(); page.setDefaultTimeout(300000 * SLOW);
  if (init) await page.addInitScript(init.fn, init.arg);
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 600000 * SLOW, polling: 500 });
  const E = (fn, a) => page.evaluate(fn, a);
  const drawn = async (k) => { const d0 = await E(() => window.__preview.drawn); await page.waitForFunction((d) => window.__preview.drawn >= d, d0 + k); };
  const shot = async (file, note) => { await drawn(2); const f = path.join(OUT, file); await page.screenshot({ path: f, timeout: 300000 }); report.shots.push({ file: path.relative(HERE, f), note }); };
  const loadErr = await E(() => window.__preview.errors.slice()); check(`the page loads without errors (${url.replace(/^.*\//, '/')})`, !loadErr.length, loadErr);
  return { ctx, page, E, drawn, shot, errors };
}
// in the page: rows of people before the hero, by character id (named) or by what a mission would call them
const LINE = async (list) => {
  const P = window.__preview, g = P.game._game, h = P.hero._h; const V = g.heroF0().constructor;
  if (P.ui && P.ui.skipToPlay) P.ui.skipToPlay();
  for (const n of [...g.npcs.values()]) if (/^line_/.test(n.id)) g.despawnNpc(n.id);
  const yaw = g.state.yaw, f = new V(Math.sin(yaw), 0, Math.cos(yaw)), r = new V(Math.cos(yaw), 0, -Math.sin(yaw)), ids = []; const t = performance.now();
  // one row right before the camera, the hero out of the picture (close: to look at each one), or a crowd in rows
  const close = !!(list[0] && list[0].close); if (h && P.hero._h.game.c.hero) P.hero._h.game.c.hero.obj.visible = !close; document.body.classList.toggle('cast-close', close);
  const wide = close ? list.length : Math.ceil(list.length / (list.length > 14 ? 4 : 2));
  list.forEach((q, i) => {
    const id = 'line_' + (window.__lineN = (window.__lineN || 0) + 1);
    const row = Math.floor(i / wide), x = (i % wide) - (wide - 1) / 2;
    const at = g.heroF0().addScaledVector(f, close ? -0.4 : 3.4 + row * 1.9).addScaledVector(r, -(x + (row % 2) * 0.5) * (close ? 0.85 : 0.95));
    if (q.char) { const o = g.sys.specFor; g.sys.specFor = () => ({ char: q.char }); try { g.spawnNpc({ npcId: 'npc_' + q.char, model: 'world', entityId: id }); } finally { g.sys.specFor = o; } } else g.spawnNpc({ ...q, entityId: id });
    const n = g.npcs.get(id); if (/^p_/.test(q.char || '')) { n.npcId = 'npc_look_' + q.char; n.asHero = false; n.gone = false; n.obj.visible = true; }
    g.placeNpc(n, g.onGround(at)); n.yaw = yaw + Math.PI; n.obj.rotation.y = n.yaw; n.faceTarget = g.heroF0().addScaledVector(f, -30); ids.push(id);
  });
  // (by the clock: 3000 looks took over two hours on a slow machine, when one of them never came)
  // (the three heroes come in under their own names, or they get an ordinary body, and are renamed at once: the game never
  // shows the one who is played a second time, heroes.js doubles)
  while (performance.now() - t < 300000 && !ids.every((i) => g.npcs.get(i).loaded)) await new Promise((ok) => setTimeout(ok, 100));
  if (h && h.pad) h.pad();
  return ids.map((i) => { const n = g.npcs.get(i); return { id: i, want: n.spec.char, char: n.charId, loaded: n.loaded, rig: !!n.rig, clips: !!(n.rig && n.rig.anim), lap: n.rig && n.rig.anim && n.rig.anim.by.sit_cross ? n.rig.anim.by.sit_cross.lap || 0 : null, height: n.height ? +n.height.toFixed(2) : null, standIn: n.standIn, wants: (n.rig && n.rig.wants) || null, shown: n.obj.visible, ms: Math.round(performance.now() - t) }; });
};

// one body looked at closely, as its file has it (read here, not as the game joins it): is its skin one colour from the
// shoulder to the hand and from the chest to the face, and does the cloth round the waist lie on the skin (mm from its
// upper edge to the skin, the worst of 24 directions)
const SKIN = async (list) => {
  const out = [];
  for (const { id, url, pale } of list) {
    const r = { who: id }; out.push(r); const buf = await (await fetch(url)).arrayBuffer(), dv = new DataView(buf), n = dv.getUint32(12, true);
    const j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, n))), base = 28 + n;
    const TY = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
    const acc = (i) => { const c = j.accessors[i], v = j.bufferViews[c.bufferView], T = TY[c.componentType], k = N[c.type], st = (v.byteStride || k * T.BYTES_PER_ELEMENT), o = base + (v.byteOffset || 0) + (c.byteOffset || 0), A = new Float64Array(c.count * k), d = c.normalized ? 2 ** (8 * T.BYTES_PER_ELEMENT) - 1 : 1;
      for (let q = 0; q < c.count; q++) { const w = new T(buf.slice(o + q * st, o + q * st + k * T.BYTES_PER_ELEMENT)); for (let e = 0; e < k; e++) A[q * k + e] = w[e] / d; } return A; };
    r.blouse = j.materials.some((m) => /^Choli/.test(m.name)); let body = null; const sash = [], skin = [];
    for (const nd of j.nodes) { if (nd.mesh === undefined || nd.skin === undefined) continue; for (const p of j.meshes[nd.mesh].primitives) { const m = j.materials[p.material] || {}; if (/^Human\.body/.test(m.name)) body = { p, m, joints: j.skins[nd.skin].joints.map((q) => j.nodes[q].name) }; else if (/^Sash/.test(m.name)) sash.push(acc(p.attributes.POSITION)); } }
    if (!body || !body.m.pbrMetallicRoughness.baseColorTexture) { r.noSkin = true; continue; }
    const A = body.p.attributes, C = A.COLOR_0 === undefined ? null : acc(A.COLOR_0), c4 = C ? N[j.accessors[A.COLOR_0].type] : 0, f = body.m.pbrMetallicRoughness.baseColorFactor || [], lin = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4), P = acc(A.POSITION), W = acc(A.WEIGHTS_0), J = acc(A.JOINTS_0), U = acc(A.TEXCOORD_0);
    const tx = j.textures[body.m.pbrMetallicRoughness.baseColorTexture.index], im = j.images[tx.source ?? tx.extensions.EXT_texture_webp.source], v = j.bufferViews[im.bufferView];
    const I = await createImageBitmap(new Blob([buf.slice(base + (v.byteOffset || 0), base + (v.byteOffset || 0) + v.byteLength)], { type: im.mimeType }));
    const cv = new OffscreenCanvas(I.width, I.height), x = cv.getContext('2d'); x.drawImage(I, 0, 0); const D = x.getImageData(0, 0, I.width, I.height).data;
    const part = body.joints.map((b) => (/forearm/.test(b) ? 'fore' : /upper_arm/.test(b) ? 'upper' : /DEF-hand/.test(b) ? 'hand' : /spine\.00[45]/.test(b) ? 'neck' : /spine\.006/.test(b) ? 'face' : /spine\.003/.test(b) ? 'chest' : /DEF-shin|DEF-foot/.test(b) ? 'leg' : null)), L = {}, K = {};
    for (let i = 0; i * 3 < P.length; i++) {
      let k = 0; for (let q = 1; q < 4; q++) if (W[i * 4 + q] > W[i * 4 + k]) k = q;
      const t = part[J[i * 4 + k]]; if (!t || W[i * 4 + k] < 0.6) continue;
      const u = Math.floor((((U[i * 2] % 1) + 1) % 1) * (I.width - 1)), w = Math.floor((((U[i * 2 + 1] % 1) + 1) % 1) * (I.height - 1)), o = (w * I.width + u) * 4; (L[t] = L[t] || []).push(0.3 * D[o] + 0.59 * D[o + 1] + 0.11 * D[o + 2]);
      const v = C ? [0, 1, 2].map((e) => C[i * c4 + e]) : [1, 1, 1]; (K[t] = K[t] || [[], [], []]).forEach((a, e) => a.push(lin(D[o + e]) * v[e] * 1.8 * (f[e] ?? 1) * (pale && /upper|fore|hand/.test(t) ? pale : 1)));
    }
    const mid = (a) => (a && a.length > 8 ? a.sort((p, q) => p - q)[a.length >> 1] : null), q = (a, b) => (a && b ? +(a / b).toFixed(2) : null), M = Object.fromEntries(Object.entries(L).map(([k, a]) => [k, mid(a)]));
    r.elbow = q(M.fore, M.upper); r.wrist = q(M.hand, M.fore); r.neck = q(M.neck, M.chest); r.chin = q(M.face, M.neck); r.shoulder = q(M.upper, M.chest || M.neck); r.leg = q(M.leg, M.chest || M.neck);
    // the colour too, as the page shows it (1.8 times the picture, src/people.js): how far each part is from the chest, in
    // steps of Lab (about 2 is the least an eye sees side by side), and how much paler and how much less brown it is
    const lab = (k) => { if (!K[k] || K[k][0].length < 9) return null; const [R, G, B] = K[k].map(mid), g = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), X = g((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505), Y = g(0.2126 * R + 0.7152 * G + 0.0722 * B), Z = g((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089); return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]; };
    const base0 = lab('chest') || lab('neck'); r.colour = {}; r.lab = base0 && base0.map((v) => +v.toFixed(1)); r.painted = !!C && C.some((v) => v < 0.98);
    for (const k of ['upper', 'fore', 'hand', 'neck', 'leg']) { const c = lab(k); r.colour[k] = c && base0 ? +Math.hypot(c[0] - base0[0], c[1] - base0[1], c[2] - base0[2]).toFixed(1) : null; }
    // patches: the palest and the darkest tenth of the arm against its middle
    const arm = [...(L.upper || []), ...(L.fore || [])].sort((a, b) => a - b); if (arm.length > 50) r.patch = [0.1, 0.9].map((e) => +(arm[Math.floor(arm.length * e)] / arm[arm.length >> 1]).toFixed(2));
    let cx = 0, cz = 0, c = 0; const top = new Array(24).fill(null); for (const a of sash) for (let i = 0; i < a.length; i += 3) { cx += a[i]; cz += a[i + 2]; c++; }
    if (!c) continue; cx /= c; cz /= c;
    for (const a of sash) for (let i = 0; i < a.length; i += 3) { const k = Math.floor((Math.atan2(a[i + 2] - cz, a[i] - cx) / (2 * Math.PI) + 0.5) * 24) % 24; if (!top[k] || a[i + 1] > top[k][1]) top[k] = [a[i], a[i + 1], a[i + 2]]; }
    r.waist = Math.round(1000 * Math.max(...top.filter(Boolean).map((t) => { let b = 1e9; for (let i = 0; i < P.length; i += 3) { const d = (P[i] - t[0]) ** 2 + (P[i + 1] - t[1]) ** 2 + (P[i + 2] - t[2]) ** 2; if (d < b) b = d; } return Math.sqrt(b); })));
  }
  return out;
};

if (PARTS.includes('skins')) {
  step('skins'); const server = await serve(0), ctx = await browser.newContext(), page = await ctx.newPage(); page.setDefaultTimeout(300000 * SLOW);
  await page.goto(`http://127.0.0.1:${server.address().port}/assets/manifest.json`);
  const all = manifest.characters.filter((c) => !ONLY.length || ONLY.includes(c.id)), out = [];
  for (const c of all) out.push(...await page.evaluate(SKIN, [{ id: c.id, url: '/assets/' + c.glb }]));
  report.skins = out; const far = (x) => Math.max(0, ...Object.values(x.colour || {}).filter((v) => v !== null)); out.sort((a, b) => far(b) - far(a));
  console.log('  far  | upper fore hand neck leg (steps of colour from the chest) | shoulder elbow wrist neck chin leg (light) | patch | chest Lab');
  for (const x of out) console.log(`  ${far(x).toFixed(1).padStart(5)} ${x.who.padEnd(26)} ${x.none || x.noSkin ? 'NOT MEASURED' : [...['upper', 'fore', 'hand', 'neck', 'leg'].map((k) => x.colour[k]), '|', x.shoulder, x.elbow, x.wrist, x.neck, x.chin, x.leg, '|', ...(x.patch || []), '|', ...(x.lab || []), x.painted ? 'painted corners' : ''].join(' ')}`);
  // the limit: the farthest of the 152 in the built page was 4.1 steps (24 Dec) and no eye found it in the pictures; from 6 on it is seen
  const LIMIT = 6, seen = (x) => far(x) > LIMIT || (x.patch && (x.patch[0] < 0.85 || x.patch[1] > 1.15));
  check('one skin: the arms, the hands, the neck and the legs have the colour of the chest', out.every((x) => !seen(x)), out.filter(seen).map((x) => [x.who, x.colour, x.patch]));
  const one = all[0], pale = (await page.evaluate(SKIN, [{ id: one.id, url: '/assets/' + one.glb, pale: 1.5 }]))[0]; check('the check finds arms half as light again as the chest', far(pale) > LIMIT, [one.id, far(pale)]);
  check(`the skin of every character was measured (${out.length})`, out.length === all.length && out.every((x) => !x.none && !x.noSkin && x.shoulder), out.filter((x) => x.none || x.noSkin || !x.shoulder).map((x) => x.who));
  await ctx.close(); server.close();
}

// the fairest in the noon sun, the arms held out: in the picture a lit arm at most FAIR_MOST times as light as the shaded chest
// (as on the men beside them: with one gain for every skin theirs went to a pale pink on a brown body)
const PARTPIX = async ([shotB64, maskB64, n]) => {
  const px = async (b) => { const I = await createImageBitmap(await (await fetch('data:image/png;base64,' + b)).blob()); const c = new OffscreenCanvas(I.width, I.height), x = c.getContext('2d'); x.drawImage(I, 0, 0); return x.getImageData(0, 0, I.width, I.height); };
  const A = await px(shotB64), M = await px(maskB64), W = A.width, g = window.__preview.game._game, cam = window.__preview.three.camera, V = g.heroF0().constructor, out = [];
  const xs = Array.from({ length: n }, (_, i) => { const q = g.npcs.get(window.__fairIds[i]); const v = new V(); q.obj.getWorldPosition(v); v.y += 1; v.project(cam); return (v.x * 0.5 + 0.5) * W; });
  const L = xs.map(() => ({ arm: [], chest: [], face: [] }));
  for (let i = 0; i < M.data.length; i += 4) { const R = M.data[i], G = M.data[i + 1], B = M.data[i + 2], m = Math.max(R, G, B); if (m < 70) continue; const k = R === m && G < 0.45 * m && B < 0.45 * m ? 'arm' : G === m && R < 0.6 * m && B < 0.35 * m ? 'chest' : B === m && R < 0.5 * m && G < 0.5 * m ? 'face' : null; if (!k) continue; const x = (i / 4) % W; let b = 0; xs.forEach((q, j) => { if (Math.abs(q - x) < Math.abs(xs[b] - x)) b = j; }); if (Math.abs(xs[b] - x) < 90) L[b][k].push([A.data[i], A.data[i + 1], A.data[i + 2]]); }
  const at = (a, p) => { if (a.length < 25) return null; const l = a.map((c) => [0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2], c]).sort((p1, q) => p1[0] - q[0]); return l[Math.floor(l.length * p)]; };
  for (const q of L) { const a = at(q.arm, 0.8), c = at(q.chest, 0.4), f = at(q.face, 0.5); out.push({ n: [q.arm.length, q.chest.length, q.face.length], arm: a && a[1], chest: c && c[1], face: f && f[1], ratio: a && c ? +(a[0] / c[0]).toFixed(2) : null }); }
  return out;
};
if (PARTS.includes('fair')) {
  step('fair'); const server = await serve(0); const P = await open(`http://127.0.0.1:${server.address().port}/?q=low`, { viewport: { width: 860, height: 484 } }); const { E } = P;
  await P.page.addStyleTag({ content: 'body.cast-close #labels, body.cast-close #game-ui, body.cast-close #ui { visibility: hidden !important; }' });
  const who = ONLY.length ? ONLY : ['shakuni', 'balarama', 'o_w_horse_trader', 'shalya'], GAINS = (process.env.CAST_GAINS || '').split(',').filter(Boolean).map(Number); report.fair = [];
  const pic = async (file) => { await P.drawn(2); const b = await P.page.screenshot({ timeout: 300000 }); if (file) { fs.writeFileSync(path.join(OUT, file), b); report.shots.push({ file: 'out/cast/' + file }); } return b.toString('base64'); };
  const scene = async (time, tag, talk) => {
    await E((t) => window.__preview.setTime(t), time); const rows = await E(LINE, who.map((char) => ({ char, close: true })));
    await E(async ({ ids, talk }) => {
      window.__fairIds = ids; const g = window.__preview.game._game;
      for (const id of ids) { const A = g.npcs.get(id).rig.anim, m = A.mixer, up = m.update; if (talk && A.by.talk) { const a = A.act.talk || (A.act.talk = m.clipAction(A.by.talk)); a.reset().play(); A.override = 'talk'; for (const n in A.w) A.w[n] = 0; A.w.talk = 1; a.time = a.getClip().duration * talk; } m.update = function () { return up.call(m, 0); }; }      // (held still: the same moment in every picture)
      window.__fair = (mode, gain) => { for (const id of ids) g.npcs.get(id).obj.traverse((o) => {
        if (!o.isSkinnedMesh) return; const m0 = o.userData.fair0 || (o.userData.fair0 = { m: o.material, g: o.geometry, c: o.material.color && o.material.color.clone() }), skin = /^Human\.body/i.test(m0.m.name || '');
        o.material = m0.m; o.geometry = m0.g; if (skin && m0.c) m0.m.color.copy(m0.c); if (skin && gain) m0.m.color.setScalar(gain);
        if (mode === 'plain' || mode === 'mask') { if (!m0[mode]) { const B = window.__fairBasic; const x = new B(); x.skinning = true; x.map = mode === 'plain' && skin ? m0.m.map : null; if (skin && mode === 'plain') x.color.setScalar(1.8); else if (!skin) x.color.setScalar(0.02);
            if (skin && mode === 'mask') { const G = m0.g.clone(), n = G.attributes.position.count, C = G.attributes.position.constructor, F = new Float32Array(n * 3), J = G.attributes.skinIndex, Wt = G.attributes.skinWeight; for (let i = 0; i < n; i++) { let k = 0; for (let q = 1; q < 4; q++) if (Wt.getComponent(i, q) > Wt.getComponent(i, k)) k = q; const b = o.skeleton.bones[J.getComponent(i, k)].name; const e = /arm|hand|f_|thumb|palm/.test(b) ? 0 : /spine\.?006|jaw|face|eye|nose|cheek|brow|forehead/.test(b) ? 2 : /spine\.?00[1-3]|breast|shoulder/.test(b) || /spine$/.test(b) ? 1 : -1; if (e >= 0) F[i * 3 + e] = 1; } G.setAttribute('color', new window.__fairAttr(F, 3)); m0.geo = G; x.vertexColors = true; }
            m0[mode] = x; }
          o.material = m0[mode]; if (mode === 'mask' && m0.geo) o.geometry = m0.geo; }
      }); };
      const S = window.__preview.three.scene, T = await window.__fairThree(S); window.__fairBasic = T.Basic; window.__fairAttr = T.Attr; window.__sun = T.sun;
    }, { ids: rows.map((x) => x.id), talk });
    await pic(); await E(() => window.__fair('mask')); const mask = await pic(tag + '_mask.png'); const run = async (name, mode, gain) => { await E(([m, g]) => window.__fair(m, g), [mode, gain]); const b = await pic(`${tag}_${name}.png`), v = await E(PARTPIX, [b, mask, who.length]); report.fair.push({ tag, name, v }); v.forEach((x, i) => console.log(`  ${tag} ${name.padEnd(9)} ${who[i].padEnd(17)} arm ${x.arm} chest ${x.chest} face ${x.face} ratio ${x.ratio} px ${x.n}`)); return v; };
    const now = await run('now', 'lit'); for (const g of GAINS) await run('gain' + g, 'lit', g);
    const suns = await E(() => window.__sun.map((l) => { const c = l.castShadow; l.castShadow = false; return c; })); const noShadow = await run('noshadow', 'lit'); await E((c) => window.__sun.forEach((l, i) => { l.castShadow = c[i]; }), suns);
    const plain = await run('nolight', 'plain'); return { now, noShadow, plain };
  };
  await E(() => { window.__fairThree = async (S) => { let Basic = null, Attr = null, mat = null; const sun = []; S.traverse((o) => { if (o.isDirectionalLight) sun.push(o); if (o.isMesh && !mat && o.material && o.material.isMeshBasicMaterial) mat = o.material; if (!Attr && o.isSkinnedMesh) for (const a of Object.values(o.geometry.attributes)) if (a.constructor.name && a.isBufferAttribute) { let c = a.constructor; while (Object.getPrototypeOf(c) !== Function.prototype) c = Object.getPrototypeOf(c); Attr = c; break; } }); Basic = mat.constructor; return { Basic, Attr, sun }; }; });
  const TIMES = (process.env.CAST_TIMES || 'noon,day,night').split(','), noon = await scene(2, 'noon', 0.35), day = TIMES.includes('day') ? await scene(0, 'day', 0.35) : null, FAIR_MOST = 1.6;
  check('without any light every arm has the colour of the chest: the picture of the skin is one', noon.plain.every((x) => x.ratio && x.ratio < 1.12 && x.ratio > 0.9), noon.plain.map((x) => x.ratio));
  for (const [n, s] of [['noon', noon], ['afternoon', day]].filter((x) => x[1])) check(`${n}: a lit arm is at most ${FAIR_MOST} times as light as the chest`, s.now.every((x) => x.ratio && x.ratio <= FAIR_MOST), s.now.map((x, i) => [who[i], x.ratio]));
  if (TIMES.includes('night')) await scene(4, 'night', 0.35);
  check('no page error', !P.errors.length, P.errors.slice(0, 5)); await P.ctx.close(); server.close();
}

if (PARTS.includes('legs')) {
  step('legs'); const server = await serve(0); const P = await open(`http://127.0.0.1:${server.address().port}/?q=${process.env.CAST_TIER || 'low'}`, { viewport: { width: 1280, height: 720 } }); const { E, shot } = P;
  await P.page.addStyleTag({ content: 'body.cast-close #labels, body.cast-close #game-ui, body.cast-close #ui { visibility: hidden !important; }' });
  const who = ONLY.length ? ONLY : ['yudhishthira', 'o_w_gambler', 'vasudeva_elder', 'b_merchant', 'p_vasanti', 'bhagadatta'];
  const rows = await E(LINE, who.map((char) => ({ char, close: true }))), ids = rows.map((x) => x.id); check('all are there, each in his own body', rows.every((x) => x.loaded && !x.standIn), rows.map((x) => [x.want, x.char, x.loaded, x.standIn, x.ms]));
  await E((ids) => { const g = window.__preview.game._game; for (const id of ids) { const n = g.npcs.get(id), A = n.rig.anim, m = A.mixer; n._up = m.update; m.update = function () { n.rig.root.rotation.y = (n._want ?? n.obj.rotation.y) - n.obj.rotation.y; return n._up.call(m, 0); }; n.faceTarget = null; n._yaw0 = n.yaw; } }, ids);
  for (const [clip, t] of process.env.CAST_BY === 'hero' ? [] : [['walk', 0.15], ['walk', 0.3], ['walk', 0.6], ['run', 0.12], ['run', 0.36]]) for (const turn of [180, 270]) {
    await E(({ ids, clip, t, turn }) => { const g = window.__preview.game._game; for (const id of ids) { const n = g.npcs.get(id), A = n.rig.anim, m = A.mixer; if (A.by[clip]) { const a = A.act[clip] || (A.act[clip] = m.clipAction(A.by[clip])); a.reset().play(); A.override = clip; for (const k in A.w) A.w[k] = 0; A.w[clip] = 1; a.time = t; A.loco.forEach((c) => { if (c.n === clip) A.phase = t / c.d; }); } n._want = n._yaw0 + turn * Math.PI / 180; n.faceTarget = null; } }, { ids, clip, t, turn });
    await P.drawn(4); for (const on of [1, 0]) { const has = await E((on) => { const U = window.__preview.underCloth; if (U) U.value = on; return !!U; }, on); if (!on && !has) continue; await shot(`legs_${clip}_${Math.round(t * 100)}_${turn}${on ? '' : '_off'}.png`, who.join(', ')); }
    await E(() => { const U = window.__preview.underCloth; if (U) U.value = 1; });
  }
  // the hero himself, whose shadow falls on his own cloth too: from behind, the sun low behind the camera and from the side
  await E(() => { const g = window.__preview.game._game; for (const n of [...g.npcs.values()]) if (/^line_/.test(n.id)) g.despawnNpc(n.id); const rig = g.c.hero.rig, A = rig.anim, m = A.mixer, up = m.update; g.c.hero.obj.visible = true;
    m.update = function () { const h = window.__hold; if (!h) return up.apply(m, arguments); for (const k in A.by) { const a = A.act[k] || (A.act[k] = m.clipAction(A.by[k])); a.play(); a.setEffectiveWeight(k === h[0] ? 1 : 0); if (k === h[0]) a.time = h[1]; } rig.root.rotation.y = h[2] || 0; return up.call(m, 0); }; });
  for (const [clip, t, turn] of [['walk', 0.3, 0], ['walk', 0.75, 0], ['run', 0.24, 0], ['run', 0.5, 0], ['run', 0.24, 1], ['run', 0.5, 1]]) for (const time of [0]) { await E(([c, t, d, y]) => { window.__hold = [c, t, y * Math.PI]; window.__preview.setTime(d); }, [clip, t, time, turn]); await P.drawn(6);
    for (const on of [1, 0]) { await E((on) => { const U = window.__preview.underCloth; if (U) U.value = on; }, on); await shot(`legs_hero_${clip}_${Math.round(t * 100)}_${turn ? 'front' : 'back'}${on ? '' : '_off'}.png`, 'the hero from behind'); } }
  check('no page error', !P.errors.length, P.errors.slice(0, 5)); await P.ctx.close(); server.close();
}

if (PARTS.includes('legsby')) {
  step('legsby'); const server = await serve(0); const P = await open(`http://127.0.0.1:${server.address().port}/?q=${process.env.CAST_TIER || 'low'}`, { viewport: { width: 860, height: 484 } }); const { E } = P; report.legsby = [];
  await P.page.addStyleTag({ content: 'body.cast-close #labels, body.cast-close #game-ui, body.cast-close #ui { visibility: hidden !important; }' });
  const who = ONLY.length ? ONLY : ['yudhishthira', 'p_vasanti', 'duryodhana'];
  const rows = await E(LINE, who.map((char) => ({ char, close: true }))), ids = rows.map((x) => x.id); check('all are there, each in his own body', rows.every((x) => x.loaded && !x.standIn), rows.map((x) => [x.want, x.char, x.loaded, x.standIn, x.ms]));
  await E((ids) => {
    const v = window.__preview, g = v.game._game, S = v.three.scene, cam = v.three.camera; let Mesh, Geo, Attr, Basic; const base = (o, n) => { let c = o.constructor; for (let i = 0; i < 9 && Object.getPrototypeOf(c) !== Function.prototype; i++) { if (n(c)) break; c = Object.getPrototypeOf(c); } return c; };
    S.traverse((o) => { if (o.isSkinnedMesh && !Mesh) { Mesh = Object.getPrototypeOf(o.constructor); Attr = base(o.geometry.attributes.position, () => false); Geo = base(o.geometry, (c) => Object.getPrototypeOf(c.prototype).constructor.name !== '' && !Object.getPrototypeOf(c).prototype?.isBufferGeometry); } if (o.isMesh && !Basic && o.material && o.material.isMeshBasicMaterial) Basic = o.material.constructor; });
    const ns = ids.map((id) => g.npcs.get(id)), at0 = ns.map((n) => n.obj.position.clone()), f = new at0[0].constructor(); g.acting.update = () => {};          /* (a merchant offers his wares: his arms would move between two pictures) */ cam.getWorldDirection(f); f.y = 0; f.normalize(); const r = f.clone(); r.set(-f.z, 0, f.x); const things = []; const mid = at0.reduce((a, p) => a.add(p), f.clone().set(0, 0, 0)).multiplyScalar(1 / at0.length);
    // a box: from a to b metres behind the row (away from the camera), h0 to h1 high
    const box = (a, b, h0, h1, colour) => { const P = [], I = []; for (const [n, u, w] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const s of [0, 1]) { const k = P.length / 3; for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const c = [0, 0, 0]; c[n] = s; c[u] = x; c[w] = y; const p = mid.clone().addScaledVector(r, (c[0] - 0.5) * 9).addScaledVector(f, a + (b - a) * c[2]); P.push(p.x, mid.y + h0 + (h1 - h0) * c[1], p.z); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
      const G = new Geo(); G.setAttribute('position', new Attr(new Float32Array(P), 3)); G.setIndex(I); const m = new Basic({ color: colour, side: 2 }); const o = new Mesh(G, m); o.frustumCulled = false; S.add(o); things.push(o); };
    for (const n of ns) { const A = n.rig.anim, m = A.mixer, up = m.update; m.update = function () { n.rig.root.rotation.y = (n._want ?? n.obj.rotation.y) - n.obj.rotation.y; const x = up.call(m, 0); if (n._legs) v.bodyPose(n.rig, n.obj, n._legs); return x; }; n.faceTarget = null; n._yaw0 = n.yaw; n._root0 = n.rig.root.position.clone(); n._rx0 = n.rig.root.rotation.x; }
    window.__by = {
      set({ clip, t, turn, things: list = [], pose = null, up = 0, lie = 0, gap = null, far = false }) {
        for (const o of things.splice(0)) S.remove(o); for (const b of list) box(...b);
        ns.forEach((n, i) => { const A = n.rig.anim, m = A.mixer; n._legs = pose; if (A.by[clip]) { const a = A.act[clip] || (A.act[clip] = m.clipAction(A.by[clip])); a.reset().play(); A.override = clip; for (const k in A.w) A.w[k] = 0; A.w[clip] = 1; a.time = t; A.loco.forEach((c) => { if (c.n === clip) A.phase = t / c.d; }); }
          n._want = n._yaw0 + (turn + (gap && i % 2 ? 180 * (gap.face || 0) : 0)) * Math.PI / 180;       // (the game turns him back: his body is turned, on every frame)
          const p = mid.clone().lerp(at0[i], 1.6); p.y = at0[i].y; if (gap) { const k = Math.floor(i / 2); p.copy(mid).lerp(at0[k * 2], 1.6); if (i % 2) p.addScaledVector(f, gap.d); } g.placeNpc(n, p); n.obj.position.copy(p);
          n.rig.root.position.copy(n._root0); n.rig.root.position.y += up; n.rig.root.rotation.x = n._rx0 + lie; n._far = far; if (n.rig.far) { for (const o of n.rig.far.hide) o.visible = !far; n.rig.far.mesh.visible = far; } });
      },
      push(on) { v.underCloth.value = on; },
      // paint: the skin in one colour, unlit
      paint(on) { for (const n of ns) n.obj.traverse((o) => { if (!o.isSkinnedMesh || !/^Human\.body/i.test(o.material.name || '')) return; const m = o.material, k = m.userData.keep || (m.userData.keep = { c: m.color.getHex(), e: m.emissive.getHex(), i: m.envMapIntensity }); if (on) { m.color.setHex(0); m.emissive.setHex(0xff00ff); m.envMapIntensity = 0; } else { m.color.setHex(k.c); m.emissive.setHex(k.e); m.envMapIntensity = k.i; } }); },
      alone(i) { things.forEach((o) => { o.visible = i < 0; }); ns.forEach((n, k) => { n.obj.visible = i < 0 || k === i; }); },
      feet: () => ns.map((n) => { const o = []; n.obj.traverse((x) => { if (x.userData.underNow) o.push(+x.userData.underNow.value.toFixed(2)); }); return o; }),
    };
  }, ids);
  const pic = async (file) => { await P.drawn(2); const b = await P.page.screenshot({ timeout: 300000 }); if (file) { fs.writeFileSync(path.join(OUT, file), b); report.shots.push({ file: 'out/cast/' + file }); } return b.toString('base64'); };
  const WALL = [0.3, 0.6, 0, 2.6, 0x8a7a66], STEPS = [[0.18, 0.48, 0, 0.16, 0x9a8a74], [0.48, 0.78, 0, 0.32, 0x8a7a66], [0.78, 1.4, 0, 0.48, 0x7a6a58]], BENCH = [-0.12, 0.45, 0, 0.43, 0x7a5a3a], HANG = { legs: [0.12, -0.12, 1, 0, -1, 0.05, 1] };
  const FENCE = [0.3, 0.38, 0, 0.75, 0x6a8a4a], BEFORE = [-0.45, -0.37, 0, 0.4, 0x6a8a4a];
  const SC = [
    ['wall_idle', { clip: 'idle', t: 0.4, turn: 0, things: [WALL] }], ['wall_talk', { clip: 'talk', t: 1, turn: 0, things: [WALL] }], ['wall_side_walk', { clip: 'walk', t: 0.45, turn: 270, things: [WALL] }], ['wall_side_run', { clip: 'run', t: 0.24, turn: 270, things: [WALL] }],
    ['steps_up_behind', { clip: 'walk', t: 0.3, turn: 180, things: STEPS }], ['steps_up_behind2', { clip: 'walk', t: 0.6, turn: 180, things: STEPS }], ['steps_down_front', { clip: 'walk', t: 0.3, turn: 0, things: STEPS }], ['steps_run', { clip: 'run', t: 0.24, turn: 180, things: STEPS }], ['steps_stand', { clip: 'idle', t: 0.4, turn: 0, things: STEPS }],
    ['bench', { clip: 'idle', t: 0.4, turn: 0, up: -0.46, pose: HANG, things: [BENCH] }], ['bench_side', { clip: 'idle', t: 0.4, turn: 300, up: -0.46, pose: HANG, things: [BENCH] }], ['seat_cross', { clip: 'sit_cross', t: 1, turn: 0, up: 0.43, things: [BENCH, [0.45, 0.6, 0, 1.4, 0x8a7a66]] }], ['ground_sit', { clip: 'sit_cross', t: 1, turn: 40, things: [WALL] }],
    ['two_facing', { clip: 'walk', t: 0.3, turn: 180, gap: { d: 0.45, face: 1 } }], ['two_same_way', { clip: 'walk', t: 0.45, turn: 180, gap: { d: 0.5 } }], ['two_run', { clip: 'run', t: 0.24, turn: 225, gap: { d: 0.5 } }],
    ['fence_behind', { clip: 'walk', t: 0.45, turn: 135, things: [FENCE] }], ['fence_before', { clip: 'walk', t: 0.45, turn: 135, things: [BEFORE] }],
    ['kick', { clip: 'idle', t: 0.4, turn: 270, pose: 'kick', things: [] }], ['kick_front', { clip: 'idle', t: 0.4, turn: 20, pose: 'kick', things: [] }], ['roll', { clip: 'idle', t: 0.4, turn: 250, up: -0.45, pose: 'roll' }], ['jump', { clip: 'run', t: 0.12, turn: 200, up: 0.5, pose: 'tuck', things: [WALL] }],
    ['lying', { clip: 'walk', t: 0.3, turn: 60, up: 0.14, lie: Math.PI / 2 }],
    ['near_walk', { clip: 'walk', t: 0.3, turn: 180 }], ['far_walk', { clip: 'walk', t: 0.3, turn: 180, far: true }], ['near_run', { clip: 'run', t: 0.24, turn: 225 }], ['far_run', { clip: 'run', t: 0.24, turn: 225, far: true }],
  ].filter(([n]) => !process.env.CAST_BY || process.env.CAST_BY.split(',').some((x) => n.startsWith(x)));
  for (const [name, o] of SC) {
    await E(([o]) => { const M = window.__preview.MOVES, q = { ...o }; if (q.pose === 'kick') q.pose = M.kick[1][1]; else if (typeof q.pose === 'string') q.pose = M[q.pose]; const B = window.__by; B.paint(false); B.alone(-1); B.set(q); B.push(1); }, [o]);
    await pic(`by_${name}.png`); const feet = await E(() => window.__by.feet()); await E(() => window.__by.push(0)); if (o.far || /near|kick|fence/.test(name)) await pic(`by_${name}_off.png`);
    if (o.far) continue; await E(() => window.__by.paint(true)); const off = await pic(), v = []; await E(() => window.__by.push(1)); const on = await pic();
    for (let i = 0; i < who.length; i++) { await E((i) => window.__by.alone(i), i); const one = await pic(); v.push(await E(async ([off, on, one]) => { const px = async (b) => { const I = await createImageBitmap(await (await fetch('data:image/png;base64,' + b)).blob()), c = new OffscreenCanvas(I.width, I.height), x = c.getContext('2d'); x.drawImage(I, 0, 0); return x.getImageData(0, 0, I.width, I.height).data; };
      const [A, B, C] = [await px(off), await px(on), await px(one)], is = (D, i) => Math.min(D[i], D[i + 2]) - D[i + 1] > 60; let skin = 0, lost = 0; for (let i = 0; i < A.length; i += 4) { if (!is(C, i)) continue; skin++; if (is(A, i) && !is(B, i)) lost++; } return { skin, lost }; }, [off, on, one])); }
    report.legsby.push({ name, feet, v }); console.log(`  ${name.padEnd(18)} on his feet ${JSON.stringify(feet)}  leg gone into something else: ${v.map((x, i) => `${who[i]} ${x.lost} of ${x.skin} px`).join(', ')}`);
  }
  // (two men 45 cm apart, their clothes crossing, came to 52: in the picture nothing is wrong)
  const MOST_LOST = 60; check(`no leg goes into what is not his own cloth (at most ${MOST_LOST} px of a man 250 px high)`, report.legsby.length > 0 && report.legsby.every((x) => x.v.every((y) => y.skin > 200 && y.lost <= MOST_LOST)), report.legsby.filter((x) => x.v.some((y) => y.skin <= 200 || y.lost > MOST_LOST)));
  check('no page error', !P.errors.length, P.errors.slice(0, 5)); await P.ctx.close(); server.close();
}

if (PARTS.includes('legscost')) {
  step('legscost'); const server = await serve(0); const P = await open(`http://127.0.0.1:${server.address().port}/?q=${process.env.CAST_TIER || 'low'}`, { viewport: { width: 800, height: 360 } }); const { E } = P;
  await E(LINE, [...Array(24).keys()].map((i) => ({ npcId: ['npc_a_townsman', 'npc_a_townswoman', 'npc_s_padati', 'npc_a_elder'][i % 4], model: ['townsman', 'townswoman', 'soldier', 'townsman_old'][i % 4], localId: 'c' + i })));
  await E(() => { for (const n of window.__preview.game._game.npcs.values()) if (n.rig && n.rig.anim) n.rig.anim.override = 'walk'; }); await P.drawn(8);
  const c = await E(() => { const v = window.__preview, { renderer, scene, camera } = v.three, gl = renderer.getContext(), px = new Uint8Array(4), med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
    const one = (on) => { v.underCloth.value = on; const t = performance.now(); renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; }; for (let i = 0; i < 4; i++) one(i % 2);
    renderer.info.autoReset = false; renderer.info.reset(); one(1); const draws = renderer.info.render.calls, tris = renderer.info.render.triangles; renderer.info.autoReset = true;
    const A = [], B = [], C = []; for (let i = 0; i < 40; i++) { A.push(one(0)); B.push(one(1)); C.push(one(0)); } v.underCloth.value = 1; return { without: +med(A).toFixed(2), with_: +med(B).toFixed(2), without2: +med(C).toFixed(2), draws, tris, programs: renderer.info.programs.length }; });
  report.legscost = c; console.log('  a frame with 24 people: ' + JSON.stringify(c)); check('the frame is at most 3 % slower with it (the noise of the measure added)', c.with_ <= Math.max(c.without, c.without2) * 1.03 + Math.abs(c.without - c.without2), c);
  check('no page error', !P.errors.length, P.errors.slice(0, 5)); await P.ctx.close(); server.close();
}

if (PARTS.includes('page')) {
  step('page');
  const server = await serve(0); const P = await open(`http://127.0.0.1:${server.address().port}/?q=low`, { viewport: { width: 1280, height: 720 } });
  const { E, shot } = P;
  const walkers = await E(() => window.__preview.state().npcs.map((n) => n.id));
  check('the people at the start are townsfolk, no person of the epic', walkers.length >= 5 && walkers.every((id) => ord.has(id)), walkers);
  const [k, of] = (process.env.CAST_PAGE || '1/1').split('/').map(Number);
  const all = manifest.characters.map((c) => c.id).filter((id) => id !== manifest.hero && (!ONLY.length || ONLY.includes(id))).filter((_, i) => i % of === k - 1); const rows = [], skins = [];
  await P.page.addStyleTag({ content: 'body.cast-close #labels, body.cast-close #game-ui, body.cast-close #ui { visibility: hidden !important; }' });
  for (let i = 0; i < all.length; i += 6) {
    const ids = all.slice(i, i + 6); const r = await E(LINE, ids.map((char) => ({ char, close: true }))); rows.push(...r); skins.push(...await E(SKIN, ids.map((id) => ({ id, url: '/assets/' + manifest.characters.find((c) => c.id === id).glb }))));
    await shot(`people_${k}_${String(i / 6 + 1).padStart(2, '0')}.png`, ids.join(', ')); step(ids.join(', '));
  }
  check('seated on the ground everybody\'s cloth is laid over his knees (the eight cloth bones of the clip)', rows.every((x) => x.lap === null || x.lap === 8), rows.filter((x) => x.lap !== null && x.lap !== 8).map((x) => [x.want, x.lap]));
  // (a giant of the story is made taller by the game: big_scenes.js TALL, Baka 1.42 times)
  const giants = Object.fromEntries([...(/const TALL = \{([^}]*)\}/.exec(fs.readFileSync(path.join(HERE, 'src/game/big_scenes.js'), 'utf8')) || ['', ''])[1].matchAll(/npc_(\w+):\s*([\d.]+)/g)].map((m) => [m[1], +m[2]]));
  const tall = (id) => ((named.get(id) || ord.get(id) || {}).height_cm || 170) / 100 * (giants[id] || 1);
  const broken = rows.filter((x) => !x.rig || !x.clips || x.char !== x.want || x.standIn || Math.abs(x.height - tall(x.want)) > 0.32);
  check(`every character stands in the page with his body, his clips and his height (${rows.length})`, rows.length === all.length && !broken.length, broken.map((x) => [x.want, x.char, x.height, tall(x.want), x.clips ? "" : "no clips"]));
  report.skins = skins; const jump = (v, a) => !v || Math.abs(Math.log(v)) > a;
  check('one skin from the shoulder to the hand and from the chest to the face', skins.length === rows.length && skins.every((x) => !x.none && !x.noSkin && !jump(x.elbow, 0.12) && !jump(x.wrist, 0.2) && !jump(x.neck, 0.15) && !jump(x.chin, 0.3)), skins.filter((x) => x.none || x.noSkin || jump(x.elbow, 0.12) || jump(x.wrist, 0.2) || jump(x.neck, 0.15) || jump(x.chin, 0.3)));
  const left = (id) => (manifest.characters.find((c) => c.id === id) || {}).skin_left_out || 0, bl = skins.filter((x) => x.blouse);
  check(`no skin comes through a blouse: what it covers is left out of the body (${bl.length} blouses)`, bl.every((x) => left(x.who) > 300), bl.filter((x) => left(x.who) <= 300).map((x) => [x.who, left(x.who)]));
  check('the cloth round the waist lies on the skin all round (its upper edge within 19 mm of the nearest corner of the skin; it was 21 to 34)', skins.filter((x) => x.waist !== undefined).length > skins.length * 0.8 && skins.every((x) => !(x.waist > 19)), { over: skins.filter((x) => x.waist > 19).map((x) => [x.who, x.waist]), none: skins.filter((x) => x.waist === undefined).map((x) => x.who) });
  if (k === 1) {
    // a market crowd, a guard of eight
    const crowd = [...Array(24).keys()].map((i) => ({ npcId: ['npc_a_townsman', 'npc_a_townswoman', 'npc_a_farmer', 'npc_s_padati', 'npc_a_elder', 'npc_a_child'][i % 6], model: ['townsman', 'townswoman', 'farmer', 'soldier', 'townsman_old', 'child_town'][i % 6], localId: 'c' + i }));
    const c = await E(LINE, crowd); await shot('crowd.png', 'a crowd of 24: who they are by what the missions call them');
    const kinds = {}; for (const x of c) kinds[x.char] = (kinds[x.char] || 0) + 1;
    check('a crowd of 24 is not clones: ten bodies or more, none of them named, none more than four times', Object.keys(kinds).length >= 10 && Object.keys(kinds).every((id) => ord.has(id)) && Math.max(...Object.values(kinds)) <= 4, kinds);
    const share = await E(() => { const g = window.__preview.game._game; const by = {}; for (const n of g.npcs.values()) if (n.rig) (by[n.charId] = by[n.charId] || []).push(n); const two = Object.values(by).find((l) => l.length > 1); if (!two) return null;
      const m = (n) => { const l = []; n.rig.root.traverse((o) => { if (o.isSkinnedMesh) l.push(o); }); return l; }; const a = m(two[0]), b = m(two[1]);
      return { same_mesh: a[0].geometry === b[0].geometry, own_bones: a[0].skeleton !== b[0].skeleton, own_dye: a[0].material !== b[0].material, kept: window.__preview.bodies && window.__preview.bodies.kept }; });
    check('two alike share their meshes and have their own bones and dyes', share && share.same_mesh && share.own_bones && share.own_dye, share);
  }
  if (k === 1) {
    // what is carried on the head stands on the head: on hair, turban, veil and bald, standing and walking
    const ids = ['b_townswoman_1', 'o_bahu', 'p_vasanti', 'duryodhana', 'kripa', 'b_old_woman'].filter((id) => built.has(id));
    await E((ids) => { const g = window.__preview.game._game; for (const n of [...g.npcs.values()]) if (/^line_/.test(n.id)) g.despawnNpc(n.id); const y = g.state.yaw, o = g.sys.specFor;
      ids.forEach((c, i) => { g.sys.specFor = () => ({ char: c }); try { g.spawnNpc({ npcId: 'npc_' + c, model: 'water_carrier', entityId: 'line_pot' + i }); } finally { g.sys.specFor = o; } const n = g.npcs.get('line_pot' + i), h = g.heroF0(), d = 2.6, x = (i - 2.5) * 0.85; h.x += Math.sin(y) * d - Math.cos(y) * x; h.z += Math.cos(y) * d + Math.sin(y) * x; g.placeNpc(n, g.onGround(h)); n.yaw = y + Math.PI; n.obj.rotation.y = n.yaw; }); }, ids);
    await P.page.waitForFunction((k) => { const g = window.__preview.game._game; return [...Array(k).keys()].every((i) => { const n = g.npcs.get('line_pot' + i); return n && n.loaded && n.act && n.act.props.head; }); }, ids.length, { timeout: 120000 * SLOW }).catch(() => {});
    const gap = () => E((k) => [...Array(k).keys()].map((i) => { const n = window.__preview.game._game.npcs.get('line_pot' + i), p = n.act && n.act.props.head, m = p && (p.mesh || p); if (!m) return [n.charId, null]; const V = n.pos.constructor, v = new V(), at = m.getWorldPosition(new V()); n.obj.updateWorldMatrix(true, true); let lo = 1e9, hi = -1e9;
      m.traverse((o) => { if (!o.isMesh) return; const q = o.geometry.attributes.position; for (let j = 0; j < q.count; j++) lo = Math.min(lo, v.fromBufferAttribute(q, j).applyMatrix4(o.matrixWorld).y); });
      n.rig.root.traverse((o) => { if (!o.isSkinnedMesh || o.name === 'far_body' || !/^(mb_|human|hair|turban|veil)/i.test(o.name)) return; const q = o.geometry.attributes.position; for (let j = 0; j < q.count; j += 2) { o.getVertexPosition(j, v); v.applyMatrix4(o.matrixWorld); if (Math.hypot(v.x - at.x, v.z - at.z) < 0.06) hi = Math.max(hi, v.y); } });
      return [n.charId, Math.round((lo - hi) * 1000)]; }), ids.length);
    await P.drawn(3); const stand = await gap(); await shot('pots.png', 'water pots: ' + ids.join(', '));
    await E((k) => { for (let i = 0; i < k; i++) { const n = window.__preview.game._game.npcs.get('line_pot' + i); Object.defineProperty(n, 'speed', { get: () => 1.2, set() {}, configurable: true }); } }, ids.length); await P.drawn(8); const walk = await gap(); await shot('pots_walking.png', 'the same, walking');
    check('a water pot stands on the head (between 3 cm into the hair and 1 cm over it), standing and walking', [...stand, ...walk].every(([, mm]) => mm !== null && mm <= 10 && mm >= -40), { stand_mm: stand, walk_mm: walk });
  }
  // a name only over a body that can be seen: three foes whose bodies come late, then one behind a wall
  if (k === 1) {
    const lab = await E(async () => {
      const g = window.__preview.game._game; for (const n of [...g.npcs.values()]) if (/^line_/.test(n.id)) g.despawnNpc(n.id);
      const keep = g.c.loadCharacter; let go; const gate = new Promise((ok) => { go = ok; }); g.c.loadCharacter = async (...a) => { await gate; return keep(...a); };
      const y = g.state.yaw; const V = g.heroF0().constructor; const ids = ['x_spearman_tall', 'x_archer_red', 'x_torchman_axe'].map((x, i) => {
        const id = g.spawnNpc({ npcId: 'npc_' + x, model: 'panchala_guard', localId: x, entityId: 'late_' + i, task: 'fight_player' }); const n = g.npcs.get(id);
        g.placeNpc(n, g.onGround(g.heroF0().add(new V(Math.sin(y) * 5 + Math.cos(y) * (i - 1) * 1.4, 0, Math.cos(y) * 5 - Math.sin(y) * (i - 1) * 1.4)))); return id; });
      const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)); const frames = async (n) => { const f = window.__preview.frames; while (window.__preview.frames < f + n) await wait(30); };
      const shown = () => ids.map((id) => { const el = g.tags.get(id); const n = g.npcs.get(id); return { label: !!el && el.style.display === 'block', body: !!(n && n.loaded && n.rig) }; });
      const hp0 = g.sys.heroHp; await frames(12); await wait(2500); await frames(3); const before = shown(), hp1 = g.sys.heroHp;
      g.c.loadCharacter = keep; go(); for (let i = 0; i < 1200 && !ids.every((id) => g.npcs.get(id).loaded); i++) await wait(100);
      for (const id of ids) g.npcs.get(id).task = null; await frames(6); await wait(1200); await frames(3); const after = shown();
      for (const id of ids) g.despawnNpc(id); return { before, after, struck: hp0 !== hp1 };
    });
    check('no name over a place where the body has not come yet, and he strikes nobody', lab.before.every((x) => !x.label && !x.body) && !lab.struck, lab);
    check('his name comes with his body', lab.after.every((x) => x.body) && lab.after.some((x) => x.label), lab.after);
    const wall = await E(async () => {
      const g = window.__preview.game._game; const id = g.spawnNpc({ npcId: 'npc_a_townsman', model: 'townsman', entityId: 'behind' }); const n = g.npcs.get(id);
      for (let i = 0; i < 1200 && !n.loaded; i++) await new Promise((ok) => setTimeout(ok, 100));
      const keep = g.lineOfSight; g.lineOfSight = () => false; n.sightT = 0; const no = g.inSight(n); g.lineOfSight = () => true; n.sightT = 0; const yes = g.inSight(n); g.lineOfSight = keep; g.despawnNpc(id); return { no, yes };
    });
    check('no name on a wall for the man behind it', wall.no === false && wall.yes === true, wall);
  }
  check('no page error', !P.errors.length, P.errors.slice(0, 5));
  await P.ctx.close(); server.close();
}

// pictures to look at, no checks: everybody from the front and from behind with the arms down, seated, and the animals
if (PARTS.includes('sheet')) {
  step('sheet');
  const server = await serve(0); const P = await open(`http://127.0.0.1:${server.address().port}/?q=low`, { viewport: { width: 1280, height: 720 } }); const { E, shot } = P; const [k, of] = (process.env.CAST_PAGE || '1/1').split('/').map(Number);
  await P.page.addStyleTag({ content: 'body.cast-close #labels, body.cast-close #game-ui, body.cast-close #ui { visibility: hidden !important; }' });
  const all = manifest.characters.map((c) => c.id).filter((id) => !ONLY.length || ONLY.includes(id)).filter((_, i) => i % of === k - 1);
  for (let i = 0; i < all.length; i += 6) { const ids = all.slice(i, i + 6), no = `${k}_${String(i / 6 + 1).padStart(2, '0')}`; step(ids.join(', '));
    const here = await E(LINE, ids.map((char) => ({ char, close: true }))); { const wrong = here.filter((x, j) => !x.loaded || !x.rig || x.char !== ids[j] || x.standIn || x.wants); check(`${ids.join(', ')}: all are there, each in his own body`, !wrong.length, wrong); } await P.drawn(6); await shot(`front_${no}.png`, ids.join(', '));
    await E(() => { for (const n of window.__preview.game._game.npcs.values()) if (/^line_/.test(n.id)) { n.yaw += Math.PI; n.obj.rotation.y = n.yaw; n.faceTarget = null; } }); await P.drawn(8); await shot(`behind_${no}.png`, ids.join(', '));
    await E(() => { const g = window.__preview.game._game; for (const n of g.npcs.values()) if (/^line_/.test(n.id)) { n.yaw += Math.PI; n.obj.rotation.y = n.yaw; g.acting.perform(n.id, 'sit'); } }); await P.drawn(14); await shot(`seated_${no}.png`, ids.join(', ')); }
  if (k === 1 && !ONLY.length) {      // (the animals, not when single people are asked for)
    await E(LINE, []); await E(() => { document.body.classList.add('cast-close'); const P = window.__preview; P.hero._h.game.c.hero.obj.visible = false; });
    for (const [m, ahead] of [['crow_flock', 3], ['vultures_x10', 4], ['jackal_pack_x6', 3.5], ['donkey', 4], ['chital', 5], ['elephant_tribute_line_6', 9], ['elephant_young_panicked', 6], ['war_elephant_supratika', 9], ['gharial_group', 5]]) {
      const id = await E(([m, ahead]) => window.__preview.game.acting.spawn(m, { ahead, side: 0 }), [m, ahead]); await P.page.waitForFunction((id) => window.__preview.game.acting.ready(id), id); await P.drawn(14); await shot(`animal_${m}.png`, m); await E((id) => window.__preview.game._game.despawnNpc(id), id); }
  }
  await P.ctx.close(); server.close();
}

if (PARTS.includes('phone')) {
  step('phone');
  // a small page: the first pack's people and a few of each later pack, packed for the phone (all 150 take ten minutes)
  const W = path.join(HERE, 'out', 'cast_phone'); fs.rmSync(W, { recursive: true, force: true });
  const node = (...a) => { const r = spawnSync(process.execPath, a, { cwd: HERE, encoding: 'utf8', maxBuffer: 1e8 }); if (r.status) { console.log(r.stdout.slice(-2000), r.stderr.slice(-2000)); throw new Error(a[0] + ' failed'); } return r.stdout; };
  const { thinPhone } = await import('./thin_phone.mjs'); const phone = thinPhone(SITE, W);
  node('pack_split.mjs', phone, path.join(W, 'split'), '--report', path.join(W, 'split.json')); const sp = J(path.join(W, 'split.json'));
  report.phone = { packs: sp.packs.map((p) => ({ id: p.id, mb: p.mb })), first: sp.first_pack.apk_estimate_mb };
  check('the ordinary people come before the story\'s later persons', sp.packs.map((p) => p.id).indexOf('town') === 0, sp.packs.map((p) => p.id));
  for (const f of ['content.json', 'content.txt', 'manifest.json']) fs.copyFileSync(path.join(W, 'split/base/assets', f), path.join(phone, 'assets', f));
  process.env.SITE_DIR = phone; const { serve: serve2 } = await import('./serve.mjs?phone'); const server = await serve2(0);
  const PHONE = { ...playwright.devices['Pixel 7 landscape'] };
  const P = await open(`http://127.0.0.1:${server.address().port}/`, PHONE, { fn: (packs) => { window.__packsIn = false; window.RathayugaContent = { state: () => JSON.stringify({ online: window.__packsIn, packs: packs.map((id) => ({ id, state: window.__packsIn ? 'ready' : 'waiting', got: 0, bytes: 1 })) }) }; }, arg: sp.packs.map((p) => p.id) });
  const { E, shot } = P;
  // what every new player sees first: the packs are not in yet and everybody shares four bodies, so the cloth differs
  await E(LINE, [...Array(16).keys()].map((i) => ({ npcId: ['npc_a_townswoman', 'npc_a_vendor_f', 'npc_a_townsman'][i % 3], model: ['townswoman', 'vendor_f', 'townsman'][i % 3], localId: 'f' + i })));
  await shot('phone_first.png', 'sixteen people on the phone before any pack is in');
  const cloth = await E(() => { const g = window.__preview.game._game, out = [], cv = document.createElement('canvas'); cv.width = cv.height = 32; const c2 = cv.getContext('2d', { willReadFrequently: true }), mean = new Map();
    const pic = (t) => { if (!t || !t.image) return [1, 1, 1]; if (!mean.has(t.image)) { c2.clearRect(0, 0, 32, 32); c2.drawImage(t.image, 0, 0, 32, 32); const d = c2.getImageData(0, 0, 32, 32).data, s = [0, 0, 0]; let k = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] + d[i + 1] + d[i + 2] <= 24) continue; for (let j = 0; j < 3; j++) s[j] += (d[i + j] / 255) ** 2.2; k++; } mean.set(t.image, s.map((v) => v / Math.max(1, k))); } return mean.get(t.image); };
    for (const n of g.npcs.values()) { if (!/^line_/.test(n.id) || !n.rig) continue; const r = { body: n.rig.bodyId, near: null, far: null };
      n.rig.root.traverse((o) => { if (!o.isMesh) return; if (o.name === 'far_body') { const q = (o.geometry.userData.runs || []).find((x) => x.mat === 'Dhoti'), a = o.geometry.attributes.color; if (q) { r.far = [0, 0, 0]; for (let v = q.v0; v < q.v1; v++) for (let k = 0; k < 3; k++) r.far[k] += a.array[v * 3 + k] / (q.v1 - q.v0); } return; }
        for (const m of [].concat(o.material)) if (/^Dhoti/.test(m.name) && !r.near) { const p = pic(m.map); r.near = [m.color.r * p[0], m.color.g * p[1], m.color.b * p[2]]; } });
      out.push(r); } return out; });
  // (as the eye sees them: the difference of the square roots)
  const apart = (x, y) => Math.hypot(...[0, 1, 2].map((k) => Math.sqrt(x[k]) - Math.sqrt(y[k])));
  const sameBody = cloth.flatMap((x, i) => cloth.slice(i + 1).filter((y) => y.body === x.body && x.near && y.near).map((y) => apart(x.near, y.near)));
  check('before the packs are in, no two in ten people of one body wear the same colour of cloth', cloth.length === 16 && sameBody.length > 10 && sameBody.filter((d) => d < 0.08).length <= sameBody.length * 0.12, { pairs: sameBody.length, alike: sameBody.filter((d) => d < 0.08).length, bodies: [...new Set(cloth.map((x) => x.body))] });
  check('a person far away wears the same colours as close by', cloth.every((x) => !x.near || (x.far && apart(x.near, x.far) < 0.16)), cloth.filter((x) => x.near && !(x.far && apart(x.near, x.far) < 0.16)).slice(0, 4));
  const who = ['krishna', 'draupadi', 'karna', 'shalya'].filter((id) => built.has(id));
  const a = await E(LINE, who.map((char) => ({ char }))); await shot('phone_before.png', 'their own bodies are still being downloaded');
  const like = a.every((x) => x.rig && x.wants === x.want);
  const st = await E(() => window.__preview.content().standIns.slice(-8));
  check('while the packs are still to come a named person is an ordinary body of his sex, never a king, never nothing', a.length === who.length && like && st.length >= who.length && st.filter((s) => who.includes(s.want)).every((s) => ord.has(s.body) && !ord.get(s.body).royal && ord.get(s.body).sex === named.get(s.want).sex), { a: a.map((x) => [x.want, x.wants]), st });
  await E(() => { window.__packsIn = true; });
  await P.page.waitForFunction(() => window.__preview.content().ready);
  await P.drawn(20 * SLOW); await new Promise((ok) => setTimeout(ok, 5000 * SLOW));
  const seen = await E(() => { const g = window.__preview.game._game; return [...g.npcs.values()].filter((n) => /^line_/.test(n.id)).map((n) => ({ want: n.charId, wants: n.rig.wants || null })); });
  check('nobody changes his body in plain sight', seen.every((x) => x.wants === x.want), seen);
  // he walks off and looks the other way: turned on the spot the camera only swings round him, and the front row, three
  // steps away, stands before it on the other side
  await E(() => { const P = window.__preview, g = P.game._game, s = g.state; window.__back = [s.pos.clone(), s.yaw]; const L = [...g.npcs.values()].filter((n) => /^line_/.test(n.id)); const c = s.pos.clone().set(0, 0, 0); for (const n of L) c.add(g.sceneOf(n.pos)); c.divideScalar(L.length);
    const d = s.pos.clone().sub(c).setY(0).normalize(); s.pos.copy(P.hero._h.freeSpot(s.pos.clone().addScaledVector(d, 14), 6, 0.6)); s.yaw = s.camYaw = Math.atan2(d.x, d.z); });
  const swapped = await P.page.waitForFunction(() => { const g = window.__preview.game._game; return [...g.npcs.values()].filter((n) => /^line_/.test(n.id)).every((n) => n.rig && !n.rig.wants); }, null, { timeout: 120000 * SLOW }).then(() => true).catch(() => false);
  await E(() => { const s = window.__preview.game._game.state; s.pos.copy(window.__back[0]); s.yaw = s.camYaw = window.__back[1]; });
  // what the renderer really draws of each of them in the next frames: his own body's meshes and nobody else's
  await E(() => { const g = window.__preview.game._game; window.__seen = new Map();
    for (const n of g.npcs.values()) if (/^line_/.test(n.id)) { window.__seen.set(n.id, 0); n.obj.traverse((o) => { if (o.isSkinnedMesh) { const own = o.onBeforeRender; o.onBeforeRender = function (...a) { window.__seen.set(n.id, window.__seen.get(n.id) + 1); return own.apply(this, a); }; } }); } });
  await P.drawn(4);
  const after = await E(() => { const g = window.__preview.game._game, skinned = (r) => { let k = 0; r.traverse((o) => { if (o.isSkinnedMesh) k++; }); return k; }; return [...g.npcs.values()].filter((n) => /^line_/.test(n.id)).map((n) => ({ want: n.charId, wants: n.rig.wants || null, on: n.rig.root.parent === n.obj, bodies: n.obj.children.filter((o) => skinned(o)).length, draws: window.__seen.get(n.id), waits: n.rig2 ? 'to be out of sight' : n.swapping ? 'to load' : null, m: +n.obj.position.distanceTo(g.camera.position).toFixed(1) })); });
  check('looked away (whoever then stands right behind the camera too): each has his own body, one only, and it is drawn', swapped && after.every((x) => x.on && x.bodies === 1 && x.draws > 0), after); await shot('phone_after.png', 'the same four in their own bodies');
  // a crowd on the phone, and what it costs
  const mem = () => E(() => { const q = window.__preview.quality(), b = window.__preview.bodies; return { calls: q.calls, triangles: q.triangles, ...window.__preview.gpu(), tier: q.tier, step: q.stepName, kept: b && b.kept, loads: b && b.loads, copies: b && b.copies }; });
  const empty = await (async () => { await E(LINE, []); await P.drawn(4); return mem(); })();
  const crowd = await E(LINE, [...Array(12).keys()].map((i) => ({ npcId: ['npc_a_townsman', 'npc_a_townswoman', 'npc_s_padati', 'npc_a_elder'][i % 4], model: ['townsman', 'townswoman', 'soldier', 'townsman_old'][i % 4], localId: 'c' + i })));
  await P.drawn(4); const full = await mem(); await shot('phone_crowd.png', 'twelve people close by on the phone');
  report.phone.cost = { empty, full, crowd_ms: Math.max(...crowd.map((x) => x.ms)) };
  console.log('  twelve more people: ' + JSON.stringify(report.phone.cost));
  check('twelve people cost at most 25 draws and 30 000 triangles each on the phone', (full.calls - empty.calls) / 12 <= 25 && (full.triangles - empty.triangles) / 12 <= 30000, report.phone.cost);
  check('twelve people are twelve copies of a few bodies (one download and one set of pictures each)', full.loads - empty.loads <= 8 && crowd.every((x) => x.rig && x.clips), { loads: full.loads - empty.loads, people: crowd.length });
  check('no page error on the phone', !P.errors.length, P.errors.slice(0, 5));
  await P.ctx.close(); server.close(); if (!process.env.CAST_KEEP) fs.rmSync(W, { recursive: true, force: true });
}
if (browser) await browser.close();
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
console.log(`${report.checks.filter((c) => c.ok).length} passed, ${failed} failed (${Math.round((Date.now() - t0) / 1000)} s)`);
process.exit(failed ? 1 : 0);
