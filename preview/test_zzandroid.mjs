// THROWAWAY, never joined: the job "classes" of android.yml on GitHub's machine.  No APK is built and none is kept.
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const AND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../android'), env = { ...process.env, JAVA_HOME: process.env.JAVA_HOME_17_X64 || process.env.JAVA_HOME };
const run = (c, a, cwd) => { console.log(`\n$ ${c} ${a.join(' ')}`); const r = spawnSync(c, a, { cwd, env, stdio: 'inherit' }); if (r.error) console.log(String(r.error)); console.log(`-> ${r.status}`); return r.status === null ? 1 : r.status; };
const sleep = (s) => new Promise((o) => setTimeout(o, s * 1000));
console.log('ANDROID_HOME', env.ANDROID_HOME, 'JAVA_HOME', env.JAVA_HOME);
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'gw-')); fs.writeFileSync(path.join(T, 'settings.gradle'), "rootProject.name = 'w'\n");          // (the version android.yml uses)
let G = 'gradle'; run('gradle', ['--version'], T); if (run('gradle', ['--no-daemon', '-q', 'wrapper', '--gradle-version', '8.14.3'], T)) process.exit(1); G = path.join(T, 'gradlew'); run(G, ['--version'], T);
let got = 1, tries = 0; for (let i = 1; i <= 5 && got; i++) { tries = i; got = run(G, ['--no-daemon', 'robolectricJars'], AND); if (got && i < 5) await sleep(i * 60); }
console.log(`${got ? 'FAIL' : 'PASS'} Android's image came (try ${tries})`); if (got) process.exit(1);
const code = run(G, ['--no-daemon', '--stacktrace', 'testDebugUnitTest'], AND);
const D = path.join(AND, 'app/build/test-results/testDebugUnitTest'); let n = 0;
for (const f of fs.existsSync(D) ? fs.readdirSync(D).filter((x) => x.endsWith('.xml')) : []) { const x = fs.readFileSync(path.join(D, f), 'utf8'); for (const m of x.matchAll(/<testcase name="([^"]+)"[^>]*?(\/>|>([\s\S]*?)<\/testcase>)/g)) { n++; console.log(`${/<failure|<error/.test(m[3] || '') ? 'FAIL' : 'PASS'} ${m[1]}`); if (m[3]) console.log(m[3].slice(0, 1500)); } }
console.log(`${!code && n >= 11 ? 'PASS' : 'FAIL'} gradle testDebugUnitTest: exit ${code}, ${n} tests`); process.exit(code || (n >= 11 ? 0 : 1));
