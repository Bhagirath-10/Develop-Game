// The known points (known_points.mjs) forgive one place at one step up to its own limit, and nothing else.  No browser.
import fs from 'node:fs'; import path from 'node:path'; import { KNOWN, SPEAKERS, TOUCHES, known, knownTouch, knownSpeaker, own } from './known_points.mjs';
let failed = 0; const check = (what, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d === undefined ? '' : ' ' + JSON.stringify(d)}`); };
const HERE = import.meta.dirname, all = (f) => KNOWN.every(f), rule = (k) => (k.test === 'street_run' && k.step === '0' ? [105, 495] : k.test === 'street_run' ? [99, 450] : [99, 495]);
check('there are known points, each once', KNOWN.length > 0 && new Set(KNOWN.map((k) => [k.test, k.name, k.step].join())).size === KNOWN.length, KNOWN.length);
check('each says what was measured and when, and is over the common rule (else it needs no line here)', all((k) => k.from && k.measured.length === 2 && k.measured.some((m, i) => m > rule(k)[i])));
check('its own limit is what was measured and 5 %, not more', all((k) => own(k.test, k.name, k.step).most.every((m, i) => m >= k.measured[i] && m < k.measured[i] * 1.05 + 1)), KNOWN.map((k) => [k.name, k.step, ...own(k.test, k.name, k.step).most]));
check('the measured picture is forgiven there', all((k) => known(k.test, k.name, k.step, k.measured)));
check('the same numbers at another place are not', all((k) => !known(k.test, k.name + '_x', k.step, k.measured) && !known(k.test, k.name.split('/')[0] + '/another_stage', k.step, k.measured)));
check('nor at another step', all((k) => ['0', '1', '2'].filter((s) => !KNOWN.some((x) => x.test === k.test && x.name === k.name && x.step === s)).every((s) => !known(k.test, k.name, s, k.measured))));
check('nor in another test', all((k) => !known(k.test + '_x', k.name, k.step, k.measured)));
check('one draw or a thousand triangles over its own limit is red again', all((k) => { const [d, t] = own(k.test, k.name, k.step).most; return known(k.test, k.name, k.step, [d, t]) && !known(k.test, k.name, k.step, [d + 1, t]) && !known(k.test, k.name, k.step, [d, t + 1]); }));
check('where people are asked what they add, they may not add more than was measured and 5 %', KNOWN.filter((k) => k.they_add).every((k) => { const m = own(k.test, k.name, k.step).most_added; return known(k.test, k.name, k.step, k.measured, k.they_add) && !known(k.test, k.name, k.step, k.measured, [m[0] + 1, m[1]]) && !known(k.test, k.name, k.step, k.measured, [m[0], m[1] + 1]); }) && KNOWN.filter((k) => !k.they_add).every((k) => !known(k.test, k.name, k.step, k.measured, [0, 0])));
const S = (x, d = {}) => { const k = { ...x, whole: 1, ...d }; return knownSpeaker(k.test, k.name, k.step, k.shot, k.who, k.whole); };
check('the speaker who is a light body in the first picture: she alone, in that shot, and whole in the second picture', SPEAKERS.every((x) => S(x) && !S(x, { whole: 0 }) && !S(x, { whole: undefined }) && !S(x, { shot: x.shot + 1 }) && !S(x, { who: 'vidura' }) && !S(x, { name: 'ch10_the_doorkeeper/the_door' }) && !S(x, { step: '2' })));
const T = (x, d = {}, name = x.name) => knownTouch(x.test, name, { type: x.type, names: x.who, cm: x.cm, s: x.s, ...d });
check('two bodies that touch: these two, there, as deep and as long as measured; nothing deeper, longer, between others or elsewhere', TOUCHES.every((x) => T(x) && T(x, { names: x.who.slice().reverse() }) && !T(x, { cm: x.cm * 1.05 + 0.1 }) && !T(x, { s: x.s + 0.1 }) && !T(x, { names: ['hero', x.who[1]] }) && !T(x, { type: 'person/person' }) && !T(x, {}, x.name.split('/')[0] + '/another_stage')));
// (a name that no test can ever ask would forgive nothing and say so to nobody)
const walks = [...fs.readFileSync(path.join(HERE, 'test_street_run.mjs'), 'utf8').matchAll(/\[(['"])((?!loc_)[^\][]+)\1, L\(/g)].map((m) => m[2]), real = (k) => { if (k.test === 'street_run') return walks.includes(k.name); const [m, s] = k.name.split('/'), f = path.join(HERE, '../game/missions', m + '.json'); return fs.existsSync(f) && JSON.parse(fs.readFileSync(f, 'utf8')).stages.some((x) => x.id === s); };
check('the street walks are read out of their test', walks.length === 4, walks);
check('each names a real walk, or a real stage of a real mission', [...KNOWN, ...SPEAKERS, ...TOUCHES].every(real), [...KNOWN, ...SPEAKERS, ...TOUCHES].filter((k) => !real(k)).map((k) => k.name));
check('each is asked by its test', all((k) => fs.readFileSync(path.join(HERE, `test_${k.test}.mjs`), 'utf8').includes(`known('${k.test}', `)));
console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
