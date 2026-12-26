// Some short tests one after the other in one job of GitHub's: each job spends two to three minutes on getting ready, whatever it plays.
// Each test runs in a node of its own with its own settings; one that fails or hangs does not stop the others, and fails the job at the end.
//   SEVERAL=text:hud:speed*SPEED_STEP=1:cast*CAST_PARTS=data,phone node preview/test_several.mjs      (":" between the tests, "*" before a setting)
//   AT_ONCE=3 (side by side; only for tests without a browser)   EACH_MIN=90 (the longest one test may take)   ALL_MIN=135 (after that none is begun; a job ends at 150)
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), { SEVERAL = '', AT_ONCE = '1', EACH_MIN = '90', ALL_MIN = '135', ...clean } = process.env, T0 = Date.now(), min = (t) => ((Date.now() - t) / 60000).toFixed(1);
const list = SEVERAL.split(':').filter(Boolean).map((s) => { const [key, ...set] = s.split('*'); return { s, key, bad: !/^[a-z0-9_]+$/.test(key) || key === 'several' || !fs.existsSync(path.join(HERE, `test_${key}.mjs`)) || set.some((x) => !/^[A-Z][A-Z0-9_]*=/.test(x)), env: Object.fromEntries(set.map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)])) }; });
if (!list.length) { console.log('FAILED: no test named in SEVERAL'); process.exit(1); }
const todo = [...list], done = [];
const play = (t) => new Promise((ok) => {
  const t0 = Date.now(), end = (code, why = '') => { done.push(t); t.line = `${code === 0 ? 'PASS' : 'FAIL'} ${t.s}: ${code === 0 ? 'passed' : why || `exit ${code}`} after ${min(t0)} min`; if (t.text) console.log(`\n===== ${t.s} =====\n${t.text}`); console.log(`===== ${t.line} =====`); t.code = code; ok(); };
  if (t.bad) return end(1, 'there is no such test, or a setting is written wrongly');
  if (min(T0) > +ALL_MIN) return end(1, 'not begun, the time of this job was over');
  if (AT_ONCE === '1') console.log(`\n===== ${t.s} =====`); else t.text = '';
  // (a group of its own, so that a browser it leaves behind ends with it)
  const p = spawn(process.execPath, [`test_${t.key}.mjs`], { cwd: HERE, env: { ...clean, ...t.env }, detached: true, stdio: ['ignore', 'pipe', 'pipe'] }), say = (d) => { if (t.text === undefined) process.stdout.write(d); else t.text += d; }; let late = false;
  const stop = () => { try { process.kill(-p.pid, 'SIGKILL'); } catch { /* it is gone */ } }, clock = setTimeout(() => { late = true; stop(); }, +EACH_MIN * 60000);
  // ('close' comes only when nobody holds its output any more: a test that crashed and left its little server behind kept the job till EACH_MIN.
  //  2 s for its last words, then what it left ends with it; what still holds on after 2 s more, in a group of its own, is not waited for.  Its own exit code counts)
  p.on('exit', () => setTimeout(() => { stop(); setTimeout(() => { p.stdout.destroy(); p.stderr.destroy(); }, 2000).unref(); }, 2000).unref());
  p.stdout.on('data', say); p.stderr.on('data', say); p.on('close', (c, sig) => { clearTimeout(clock); stop(); end(late ? 1 : c ?? 1, late ? `stopped, it took longer than ${EACH_MIN} min` : sig ? `ended by ${sig}` : ''); });
});
await Promise.all(Array.from({ length: Math.max(1, +AT_ONCE) }, async () => { while (todo.length) await play(todo.shift()); }));
const red = done.filter((t) => t.code !== 0); console.log('\n' + list.map((t) => t.line).join('\n')); console.log(red.length ? `FAILED: ${red.length} of ${list.length}: ${red.map((t) => t.s).join(' ')}` : `PASSED: ${list.length} tests in ${min(T0)} min`); process.exit(red.length ? 1 : 0);
