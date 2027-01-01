// The page a phone gets, for the tests of what a phone holds and how long its frames are (test_memory.mjs, test_long_frames.mjs): its own models
// (mobile_pack.mjs), as in the APK.  The built page has the desktop's (a person of 200 000 triangles, not 32 000), which no phone ever loads.
//   await phonePage()      before measure_smooth.mjs is loaded: where the tests run (CI) and the page is not a phone's yet, all of it is packed first
//                          (ten minutes) and SITE_DIR set to that.   PACK=0: not   PACK=1: here too
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const HERE = import.meta.dirname, packed = (d) => { try { return !!JSON.parse(fs.readFileSync(path.join(d, 'assets/manifest.json'), 'utf8')).phone_pack; } catch { return false; } };
export async function phonePage() {
  const site = path.resolve(process.env.SITE_DIR || path.join(HERE, 'site')); if (packed(site)) { console.log("the phone's page (mobile_pack.mjs)"); return; }
  if ((process.env.PACK || (process.env.CI ? '1' : '0')) !== '1') { console.log("NOTE: this is the desktop's page with its large models; a phone holds less"); return; }
  const to = path.join(os.tmpdir(), 'phone_page'), r = spawnSync(process.execPath, ['mobile_pack.mjs', site, to], { cwd: HERE, encoding: 'utf8', maxBuffer: 1e9 });
  if (r.status) { console.log(r.stdout.slice(-2000), r.stderr.slice(-2000)); throw new Error('mobile_pack.mjs failed'); }
  process.env.SITE_DIR = to; console.log("the phone's page, packed now (mobile_pack.mjs)");
}
