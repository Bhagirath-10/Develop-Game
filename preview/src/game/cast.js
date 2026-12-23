// Who plays whom.  Every person of the epic (game/characters/roster.json) has a body of their own; everybody else (a
// guard, a groom, a potter's wife, a boy ...) is played by one of the ordinary bodies (game/characters/bodies.json),
// picked by what the mission calls him, his sex and his age, and never by a named person's body.  Two of the same body
// near each other get other dyes.  Which bodies are built is the manifest's list (pipeline/cast_plan.py counts them).
//   cast.load(base, manifest)        reads the two files (main.js, before the first person)
//   castFor(g, req, spec, at)        the spec of a person about to be spawned (game.js spawnNpc)
//   standFor(id, here)               the body to show while a person's own is still being downloaded (content.js)
//   townWalkers(manifest, hero, n)   the people standing about at the start (main.js)
const T = { bodies: new Map(), named: new Map(), ambient: new Map(), built: new Set(), on: false };

const ROYAL = /(^|_)(king|kings|queen|queens|prince|princes|princess|royal|raja|rani|noble|lord|lady)(_|\d|$)/;
const SERVES = /attendant|steward|servant|guard|groom|maid|driver|captain|horse|retainer|doorkeeper|watch|messenger|courier|soldier|camp|crowd|gate|cook|chariot(?!eer)/;
const OLD = /(^|_)(old|elder|elders|grand|grandfather|grandmother|patriarch|veteran|midwife)(_|\d|$)/;
const CHILD = /(^|_)(boy|girl|child|children|infant|kid|apprentice|child_herder)(_|\d|$)/;
const FEMALE = /queen|woman|women|wife|(^|_)maid|mother|princess|girl|lady|ladies|dasi|female|daughter|sister|sairandhri|bride|nurse|widow|midwife|dancer|dhatreyika|pushkala|weaver_w/;
// plain dyes of the period (madder, indigo, turmeric, leaf, earth) for the second of two alike (linear rgb, by material)
const DYES = [
  { Dhoti: [0.45, 0.4, 0.3], Uttariya: [0.05, 0.08, 0.25], Sash: [0.4, 0.3, 0.05], Turban: [0.35, 0.05, 0.03], Choli: [0.05, 0.08, 0.25] },
  { Dhoti: [0.35, 0.27, 0.18], Uttariya: [0.25, 0.2, 0.12], Sash: [0.5, 0.1, 0.04], Turban: [0.5, 0.45, 0.35], Choli: [0.5, 0.1, 0.04] },
  { Dhoti: [0.6, 0.55, 0.42], Uttariya: [0.55, 0.35, 0.03], Sash: [0.2, 0.06, 0.03], Turban: [0.55, 0.35, 0.03], Choli: [0.2, 0.06, 0.03] },
  { Dhoti: [0.5, 0.45, 0.35], Uttariya: [0.08, 0.2, 0.1], Sash: [0.45, 0.3, 0.08], Turban: [0.08, 0.2, 0.1], Choli: [0.45, 0.3, 0.08] },
  { Dhoti: [0.3, 0.06, 0.03], Uttariya: [0.6, 0.55, 0.42], Sash: [0.12, 0.1, 0.08], Turban: [0.12, 0.1, 0.08], Choli: [0.6, 0.5, 0.3] },
];
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export const ageOf = (years) => (years < 15 ? 'child' : years >= 55 ? 'old' : 'adult');

export const cast = {
  async load(base, manifest) {
    const get = (f) => fetch(base + 'game/characters/' + f).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const [b, r] = await Promise.all([get('bodies.json'), get('roster.json')]);
    this.set(b, r, manifest);
  },
  set(bodies, roster, manifest) {
    T.bodies.clear(); T.named.clear(); T.ambient.clear();
    for (const x of (bodies && bodies.bodies) || []) T.bodies.set(x.id, { ...x, ageGroup: ageOf(x.age), re: new RegExp(x.suits || '$^') });
    for (const x of (roster && roster.characters) || []) T.named.set(x.id, x);
    for (const x of (roster && roster.ambient) || []) T.ambient.set(x.id, x);
    T.built = new Set(((manifest && manifest.characters) || []).map((c) => c.id));
    T.on = [...T.bodies.keys()].some((id) => T.built.has(id));
  },
  get on() { return T.on; },
  isNamed: (id) => T.named.has(id),
  // a body made as a child's (never made smaller a second time)
  isChild: (id) => ageOf((T.bodies.get(id) || T.named.get(id) || { age: 30 }).age || 30) === 'child',
  isBody: (id) => T.bodies.has(id),
  body: (id) => T.bodies.get(id) || null,
};

// what the mission says about him: { text, sex, age, royal }
export function partOf(req) {
  const id = String(req.npcId || '').replace(/^npc_/, '');
  const amb = T.ambient.get(id);
  const text = `${req.model || ''}_${req.localId || ''}_${id}`.toLowerCase();
  const sex = FEMALE.test(text) && !/_and_|family|crowd_city/.test(text) ? 'female' : amb && amb.sex === 'female' ? 'female' : 'male';
  const model = String(req.model || '').toLowerCase();
  const age = CHILD.test(`${model}_${id}`) && !/woman|padati|warrior/.test(model) ? 'child' : OLD.test(text) ? 'old' : 'adult';
  return { text, sex, age, royal: (ROYAL.test(model) && !SERVES.test(model)) || (ROYAL.test(text) && !SERVES.test(text)) };
}
// the ordinary body for a part: the words it suits, the age, and one not already standing near (near: Map id -> how many)
export function pickBody(part, key, near = new Map(), here = null) {
  const all = [...T.bodies.values()].filter((b) => b.sex === part.sex && T.built.has(b.id) && (!here || here(b.id)));
  // a child is only played by a child and a king by a king; a grown part may take an old body when the words ask for it
  const kid = part.age === 'child', grown = (b) => (b.ageGroup === 'child') === kid;
  let pool = all.filter((b) => !!b.royal === !!part.royal && grown(b));
  if (!pool.length) pool = all.filter((b) => !b.royal && grown(b));
  if (!pool.length) pool = all.filter((b) => !b.royal);
  if (!pool.length) return null;
  const h = hash(key || part.text); let best = null, bs = -1e9;
  for (const b of pool) {
    const words = part.text.match(new RegExp(b.re.source, 'g'));
    const s = (words ? 4 + new Set(words).size : 0) + (b.ageGroup === part.age ? 3 : 0) - 3 * (near.get(b.id) || 0) + ((h ^ hash(b.id)) % 1000) / 1000;
    if (s > bs) { bs = s; best = b; }
  }
  return best;
}
// game.js spawnNpc: the person's own body when it is built, else an ordinary one; spec: what PEOPLE / systems.js said
export function castFor(g, req, spec, at) {
  if (!T.on) return spec;
  const id = String(req.npcId || '').replace(/^npc_/, '');
  if ((T.named.has(id) || T.bodies.has(id)) && T.built.has(id)) return { char: id };
  if (T.named.has(id) && spec && spec.char === id) {              // a person of the epic who was not built: his like, marked a stand-in
    const c = T.named.get(id); const b = pickBody({ text: `${c.style || ''}_${id}`, sex: c.sex || 'male', age: ageOf(c.age || 30), royal: false }, id);
    return b ? { char: id, fallback: { char: b.id } } : spec;
  }
  const near = new Map();
  if (at) for (const n of g.npcs.values()) if (!n.gone && n.pos.distanceTo(at) < 25) { const k = n.charId || (n.spec && n.spec.char); near.set(k, (near.get(k) || 0) + 1); }
  const part = partOf(req); const key = `${id}|${req.model || ''}|${req.localId || ''}|${req.entityId || ''}`;
  // (one that is already on the phone, while the rest is being downloaded)
  const b = (g.c && g.c.bodyHere && pickBody(part, key, near, g.c.bodyHere)) || pickBody(part, key, near); if (!b) return spec;
  return { char: b.id, ordinary: true, dye: near.get(b.id) ? DYES[hash(key) % DYES.length] : /^enc_/.test(req.model || '') && spec && spec.fallback ? spec.fallback.colours || null : null };
}
// content.js: the person's own body is still being downloaded; here(id): whether a body is in.  Never a named person's.
export function standFor(id, sex, here) {
  if (!T.on) return null;
  const c = T.named.get(id) || T.bodies.get(id) || { sex, age: 30 };
  const b = pickBody({ text: `${c.style || ''}_${id}`, sex: c.sex || sex || 'male', age: ageOf(c.age || 30), royal: false }, id, new Map(), here);
  return b ? b.id : null;
}
// the people about at the start: the seven townsfolk first, then other ordinary bodies, of either sex and every age
export function townWalkers(manifest, hero, n) {
  if (!T.on) return null;
  const by = new Map(manifest.characters.map((c) => [c.id, c]));
  const ids = [...T.bodies.values()].filter((b) => by.has(b.id) && b.id !== (hero && hero.id) && !b.royal);
  const town = ids.filter((b) => b.id.startsWith('town_')), rest = ids.filter((b) => !b.id.startsWith('town_') && /town|old|girl|boy|merchant|porter/.test(b.id));
  return [...town, ...rest].slice(0, n).map((b) => by.get(b.id));
}
