// test_several.mjs does not wait for what a test leaves behind.  Little tests in a folder of their own: one that crashes, one that ends red and one that ends green,
// each with a child that stays and holds its output (test_look.mjs's server did that: the job stood till EACH_MIN), and a child in a group of its own.  Red stays
// red and a crash stays red in the sum, green stays green, the last words are heard, and nothing of it runs on.      node test_several_end.mjs     no browser
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'several_')), S = path.join(DIR, 'stays.txt'); let bad = 0;
const check = (what, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${ok || d === undefined ? '' : ' ' + JSON.stringify(d).slice(0, 700)}`); };
const child = (own) => `import { spawn } from 'node:child_process'; import fs from 'node:fs'; const q = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'inherit', detached: ${own} }); fs.appendFileSync(${JSON.stringify(S)}, q.pid + '\\n'); q.unref();\n`;
const T = { crash: child(false) + "console.log('before the crash'); await null; throw new Error('a crash on purpose');", red: child(false) + "console.log('FAILED'); process.exit(1);",
  green: child(false) + "console.log('PASSED: the last words'); process.exit(0);", far: child(true) + "console.log('FAILED far'); process.exit(3);", plain: "console.log('PASSED plain');" };
fs.copyFileSync(path.join(HERE, 'test_several.mjs'), path.join(DIR, 'test_several.mjs')); for (const [k, s] of Object.entries(T)) fs.writeFileSync(path.join(DIR, `test_${k}.mjs`), s);
const alive = (pid) => { try { return !/^State:\s+Z/m.test(fs.readFileSync(`/proc/${pid}/status`, 'utf8')); } catch { return false; } };
const play = (list, more = {}) => { const t = Date.now(); fs.writeFileSync(S, ''); const r = spawnSync(process.execPath, ['test_several.mjs'], { cwd: DIR, encoding: 'utf8', timeout: 45000, env: { ...process.env, SEVERAL: list, EACH_MIN: '0.4', ...more } });
  return { s: (Date.now() - t) / 1000, code: r.status, out: r.stdout + r.stderr, left: fs.readFileSync(S, 'utf8').split('\n').filter(Boolean).map(Number) }; };
for (const [k, why] of [['crash', 'exit 1'], ['red', 'exit 1'], ['far', 'exit 3']]) {
  const r = play(k); check(`${k}: the job does not wait for the child that stays (under 15 s, it would be 24)`, r.s < 15, r); check(`${k}: red, with its own exit code`, r.code === 1 && r.out.includes(`FAIL ${k}: ${why} after`) && /FAILED: 1 of 1/.test(r.out), r);
  if (k !== 'far') check(`${k}: what it left behind has ended`, r.left.length === 1 && !r.left.some(alive), r.left); for (const p of r.left) try { process.kill(p, 'SIGKILL'); } catch { /* it is gone */ }
}
{ const r = play('green'); check('green: passed, in time, its last words are there', r.code === 0 && r.s < 15 && /PASSED: the last words/.test(r.out) && /PASS green: passed/.test(r.out), r); check('green: what it left behind has ended', r.left.length === 1 && !r.left.some(alive), r.left); }
for (const AT_ONCE of ['1', '3']) { const r = play('plain:crash:green:red', { AT_ONCE }); check(`all together, ${AT_ONCE} at once: the good ones pass, the crashed and the red one are red in the sum`, r.code === 1 && /PASS plain/.test(r.out) && /PASS green/.test(r.out) && /FAIL crash: exit 1/.test(r.out) && /FAILED: 2 of 4: .*crash/.test(r.out) && /FAILED: 2 of 4: .*red/.test(r.out) && /before the crash/.test(r.out), r); }
fs.rmSync(DIR, { recursive: true, force: true }); console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
