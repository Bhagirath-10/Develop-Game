// The rules of riding an elephant (src/game/player/elephant_rules.js), with node alone:  node preview/test_elephant_rules.mjs
import { SPEED, BODY, CHARGE, FEAR, FEET, Elephant, gaitMix, sideStep, impact, inBody, findPlace } from './src/game/player/elephant_rules.js';
let bad = 0; const check = (w, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${w}${d !== undefined ? ' ' + JSON.stringify(d) : ''}`); };
const T = { walk: 1.333, trot: 0.767, charge: 0.667 }, DT = 1 / 30, r2 = (v) => Math.round(v * 100) / 100;
const run = (e, s, o = {}, each) => { const ev = []; for (let t = 0; t < s; t += DT) { e.step(DT, typeof o === 'function' ? o(e, t) : o); ev.push(...e.events().map((x) => x.kind)); if (each) each(e, t); } return ev; };

// ---- the feet
for (const [i, n] of [[1, 'walk'], [2, 'trot'], [3, 'charge']]) { const m = gaitMix(SPEED[i], T); check(`${n}: only its own clip, at its own rate`, m.w[n] === 1 && Math.abs(m.hz * T[n] - 1) < 1e-9, { w: m.w, rate: r2(m.hz * T[n]) }); }
{ let worst = 0; for (let v = 0.05; v < 5.6; v += 0.05) { const m = gaitMix(v, T); worst = Math.max(worst, Math.abs(m.hz * m.stride - v)); } check('at every speed between, the strides cover the ground he covers', worst < 1e-9, worst); }
{ // a foot on the ground in a turn goes sideways as fast as the ground under it does
  const f = FEET[1], w = 0.4, hz = 0.75, d = 0.01; const a = sideStep(f, f.off + 0.2, w, hz), b = sideStep(f, f.off + 0.2 + d, w, hz);
  check('in a turn a standing foot goes sideways with the ground', Math.abs((b - a) / (d / hz) + w * f.z) < 1e-6, r2((b - a) / (d / hz)));
  check('and the step closes', Math.abs(sideStep(f, f.off + 0.99999, w, hz) - sideStep(f, f.off + 1e-5, w, hz)) < 1e-3);
}
// ---- his weight
{ const e = new Elephant(); e.faster(); let t1 = 0; run(e, 6, {}, (x, t) => { if (!t1 && x.speed >= 1.599) t1 = t; }); check('he needs over a second to come to a walk', t1 > 1.1 && t1 < 2.5, r2(t1));
  e.faster(); let t2 = 0; run(e, 6, {}, (x, t) => { if (!t2 && x.speed >= 4.199) t2 = t; }); check('and over two more to walk fast', t2 > 2, r2(t2));
  e.stop(); let m = 0; for (let t = 0; t < 5; t += DT) { e.step(DT); m += e.speed * DT; } check('from there he stops in 3 to 6 m, not at once', m > 3 && m < 6 && e.speed === 0, r2(m)); }
{ const e = new Elephant(); e.faster(); run(e, 4); const y0 = e.yaw; let t90 = 0; run(e, 12, { want: y0 + Math.PI / 2 }, (x, t) => { if (!t90 && Math.abs(x.yaw - y0) > 1.45) t90 = t; }); check('a quarter turn at a walk takes 3 to 6 s', t90 > 2.8 && t90 < 6.5, r2(t90)); }
{ const e = new Elephant(); run(e, 5, { turn: 1 }); check('standing, the keys turn him on a slow arc', Math.abs(e.yaw) > 0.8 && e.speed <= BODY.creep + 1e-9, { yaw: r2(e.yaw), v: r2(e.speed) }); }
{ const e = new Elephant(); e.faster(); e.faster(); run(e, 6, { grade: 0.4 }); check('uphill he is slower', e.speed < 3 && e.speed > 1, r2(e.speed)); }
// ---- the charge
{ const e = new Elephant(); e.faster(); e.faster(); run(e, 6); e.faster(); check('a charge begins with a warning', e.mode === 'wind', e.mode); const ev = run(e, CHARGE.wind - 0.1); check('that lasts about a second', !ev.includes('charge') && e.mode === 'wind'); run(e, 2.6); check('then he charges at 5.6 m/s', e.charging && e.speed > 5.4, r2(e.speed));
  let t = 0; const ev2 = []; while (e.charging && t < 60) { e.step(DT); ev2.push(...e.events()); t += DT; } check('it tires him: 8 to 20 s and he slows', t > 8 && t < 20 && ev2.some((x) => x.why === 'tired'), r2(t));
  e.faster(); check('tired, he will not charge', e.faster() === false && !e.charging && e.events().some((x) => x.kind === 'no' && x.why === 'tired')); e.faster(); e.faster(); check('pressed three times he refuses to go', e.mode === 'refuse' && e.gait === 0, e.mode);
  run(e, 3); check('he stands', e.speed === 0, r2(e.speed)); run(e, 2); check('and after some seconds he goes again', e.mode === 'free' && e.faster()); }
{ const e = new Elephant(); e.gait = 3; e.mode = 'charge'; e.speed = 5.6; e.hit(true); check('a wall stops the charge, hurts and frightens him', e.speed === 0 && !e.charging && e.fear > 10 && e.events().some((x) => x.kind === 'crash')); }
// ---- his fear
{ const e = new Elephant(); e.faster(); run(e, 2); let warn = null, bolt = null; for (let t = 0; t < 12 && bolt === null; t += DT) { e.step(DT, { fire: { d: 1.5, x: 1.5, z: 0 } }); for (const x of e.events()) { if (x.kind === 'warn') warn = t; if (x.kind === 'bolt') bolt = t; } }
  check('beside a fire he warns, then bolts', warn !== null && bolt !== null && bolt - warn >= FEAR.warnS - 0.05, { warn: r2(warn), bolt: r2(bolt) }); run(e, 3); check('away from the fire', Math.sin(e.yaw) < -0.5 && e.speed > 3, { yaw: r2(e.yaw), v: r2(e.speed) }); check('he does not listen meanwhile', e.stop() === false && e.faster() === false && e.slower() === false); const ev = run(e, 8); check('and after some seconds he stands', ev.includes('spent') && e.mode === 'free' && e.speed === 0, ev); }
{ const e = new Elephant(); e.scare(500, { x: 0, z: 1 }); const ev = []; let t = 0; for (; t < 1.5; t += DT) { e.step(DT); ev.push(...e.events().map((x) => x.kind)); } check('however bad the fright, the warning comes first', ev[0] === 'warn' && !ev.includes('bolt'), ev); }
{ const e = new Elephant(); e.scare(70); run(e, 0.1); check('afraid, he will not go faster than a walk', (e.gait = 1) && e.faster() === false); e.calm(); run(e, 1.2); e.calm(); const ev = run(e, 0.5); check('a calm hand settles him', !e.uneasy, { fear: r2(e.fear), ev }); }
{ const e = new Elephant(); e.scare(60); run(e, 12); check('left in peace he settles by himself', !e.uneasy && e.fear < 5, r2(e.fear)); }
{ const e = new Elephant(); check('he trumpets, but not all the time', e.trumpet() === true && e.trumpet() === false); run(e, 7.1); check('again after some seconds', e.trumpet() === true); }
{ const e = new Elephant(); e.faster(); let d = 7, near = 9; for (let t = 0; t < 8; t += DT) { e.step(DT, { fire: { d, x: 0, z: d } }); if (e.mode === 'bolt') break; d -= e.speed * DT; near = Math.min(near, d); } check('he does not walk into a fire', near > 2, r2(near)); }
// ---- whom he hurts
{ const foe = impact({ foe: true }, 'charge'), man = impact({}, 'charge'), old = impact({ revered: true }, 'charge'), slow = impact({}, 'walk'), wild = impact({}, 'bolt');
  check('a foe is thrown aside and hurt, without blame', foe.toss > 2 && foe.dmg > 40 && !foe.crime && !foe.dharma); check('trampling a peaceful man is adharma and a crime', man.crime === 'down_person' && man.dharma <= -5 && man.down); check('the revered are never touched', old.aside && !old.dmg && !old.down && !old.crime && !old.dharma); check('at a walk nobody is hurt', !slow.toss && !slow.crime); check('what he does in fright weighs less', wild.crime && wild.dharma > man.dharma && wild.dharma < 0); }
{ const f = inBody(0, 1.5, 0), s = inBody(1.2, 0, 0), t = inBody(0.5, 0, 0); check('his body: long and as wide as he is', f.in && !s.in && t.in && t.side > 0, { f: r2(f.d), s: r2(s.d) }); }
{ const e = new Elephant(); check('he swings his trunk, not twice at once', e.sweep() && !e.sweep()); run(e, 2); check('and again after a moment', e.sweep()); e.scare(70); run(e, 2); check('afraid he does not', !e.sweep()); const f = impact({ foe: true }, 'sweep'), m = impact({}, 'sweep'); check('a swing hurts a foe less than a charge; on the peaceful it is a blow', f.dmg > 20 && f.dmg < 62 && m.crime === 'strike_person' && !m.down); }
// ---- a place for him, on land that is not flat
{ const hill = (x, z) => 20 + x * 0.12 + 1.5 * Math.sin(z / 9), p = findPlace(hill, () => false); check('rolling ground will do', !!p && p.run >= 30, p);
  check('no place on a cliff', findPlace((x) => x * 1.2, () => false) === null); check('none in the water', findPlace(() => 0.2, () => false, { dry: 0.9 }) === null); check('none off the built land', findPlace(() => null, () => false) === null);
  const town = (x, z, r) => x < 25 + r && x > -200; const q = findPlace(hill, town); check('out of a town he goes to the open side', !!q && q.x > 25, q && { x: r2(q.x), z: r2(q.z) }); }
console.log(bad ? `FAILED ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
