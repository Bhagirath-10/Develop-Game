// The page as the APK has it at the first start, for the tests: nothing downloaded yet, or packs that come in the middle of a play.
// The server's page has all its files; the page is only told what is still to come (assets/content.json of pack_split.mjs), and its
// own code (src/ui/content.js) then plays without it: far land for the tiles, bodies of the first pack for the people, only the
// animals of FIRST_ANIMALS, no near trees.  Which tiles are first is decided by their size in the phone's pack: measured there (26 Dec 2026).
//   const FP = firstPack(site); await FP.wire(ctx);          before the page opens
//   await FP.bring(page, 'world')                            this pack is in now ('all': every one)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), TILES = process.env.FIRST_TILES || 't_08_09,t_08_10';
export function firstPack(site) {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'first_')), 'content.json'), r = spawnSync(process.execPath, [path.join(HERE, 'pack_split.mjs'), site, '--list', f, '--first-tiles', TILES], { encoding: 'utf8', maxBuffer: 1e8 });
  if (r.status) throw new Error('pack_split.mjs --list: ' + (r.stderr || r.stdout).slice(-600)); console.log('FIRST PACK ' + r.stdout.trim());
  const list = JSON.parse(fs.readFileSync(f, 'utf8')), man = JSON.parse(fs.readFileSync(path.join(site, 'assets/manifest.json'), 'utf8')), asked = []; man.content = 'content.json'; const here = new Set();
  return { list, asked, packs: list.packs.map((p) => p.id),
    async wire(ctx) {
      await ctx.addInitScript((packs) => { const S = (window.__packs = { online: false, in: [] }); window.RathayugaContent = { state: () => JSON.stringify({ online: S.online, packs: packs.map((p) => (S.in.includes(p.id) ? { ...p, state: 'ready', got: p.bytes } : { ...p, state: 'waiting', got: 0 })) }) }; }, list.packs.map(({ id, bytes }) => ({ id, bytes })));
      await ctx.route((u) => u.pathname.startsWith('/assets/'), async (x) => { const r = decodeURIComponent(new URL(x.request().url()).pathname).slice(1); if (r === 'assets/manifest.json') return x.fulfill({ json: man }); if (r === 'assets/content.json') return x.fulfill({ json: list });
        if (list.rest[r] && !here.has(list.rest[r])) { asked.push(r); return x.fulfill({ status: 404, body: 'still to come' }); } return x.continue(); });
    },
    async bring(page, id) { const ids = id === 'all' ? list.packs.map((p) => p.id) : [id]; for (const i of ids) here.add(i); await page.evaluate((l) => { window.__packs.online = true; window.__packs.in.push(...l); }, ids); } };
}
