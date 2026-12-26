// The small windows of "Say it back" and its kin (src/game/minigame_words.js, systems.js drawMinigame) for EVERY mission
// that has one, in English and Hindi, on a small phone and a desktop: something real to say (no placeholder), all of it on
// the screen, no English and no raw ids in Hindi, the right answers win, a list he cannot know is heard first, heaps of the
// tribute are counted, and the conch is blown, not spoken.   node test_sayback.mjs      SAY_SHOTS=0: no pictures
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'sayback'), D = path.join(HERE, '..', 'game', 'missions'); fs.mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const list = [], flags = {};
const walk = (o, m) => { if (Array.isArray(o)) return o.forEach((x) => walk(x, m)); if (!o || typeof o !== 'object') return;
  const p = o.params || {}, k = o.minigame || p.minigame || (o.type === 'recite' ? 'recite_message' : ''); if (o.id && o.type && /recite/.test(k)) list.push({ m, id: o.id, params: p });
  if (typeof o.value === 'string' && o.value.includes('|') && (o.flag || o.id)) (flags[o.flag || o.id] ||= o.value);
  Object.values(o).forEach((x) => walk(x, m)); };
for (const f of fs.readdirSync(D).sort()) if (f.endsWith('.json')) walk(JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')), f.slice(0, -5));
const how = new Map(), tall = {}; let bad = 0, n = 0; const check = (name, ok, info) => { n++; if (!ok) bad++; if (!ok || info === true) console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : ' ' + JSON.stringify(info ?? '').slice(0, 500))); };
const server = await serve(Number(process.env.PORT || 0)), port = server.address().port;
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await b.newContext({ viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true })).newPage(); page.setDefaultTimeout(300000);
page.on('pageerror', (e) => { console.log('PAGE ERROR', e.message); bad++; });
await page.goto(`http://127.0.0.1:${port}/?q=phone&encounters=0&dynres=0`); await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length));
check('the page has ' + list.length + ' things to say back', list.length > 30, true);
for (const [size, w, h] of [['phone', 640, 360], ['desktop', 1280, 720]]) for (const lang of ['en', 'hi']) {
  await page.setViewportSize({ width: w, height: h });
  for (const L of list) {
    const r = await page.evaluate(({ L, flags, lang }) => {
      const g = window.__preview.game._game, s = g.sys, out = { won: null, gap: 0, heads: [] };
      g.hud.setLang(lang); g.def = { ...g.def, id: L.m };
      const ctx = { text: (v) => (typeof v === 'string' ? v : v[lang] || v.en), getFlag: (k) => flags[k] };
      Object.defineProperty(s, 'ctx', { configurable: true, get: () => ctx });
      const gap = s.gap, fin = s.finishMinigame; s.gap = (x, k, t) => { if (/placeholder/.test(t)) out.gap++; }; s.finishMinigame = (ok) => { out.won = ok; s.closeMinigame(); };
      const look = () => { const el = document.querySelector('.g-minigame'), q = el.getBoundingClientRect(); out.heads.push(el.innerText.replace(/\s+/g, ' ').trim());
        out.off = out.off || q.left < 0 || q.top < 0 || q.right > innerWidth || q.bottom > innerHeight; const B = [...el.querySelectorAll('button')].map((x) => x.getBoundingClientRect()); out.small = Math.min(out.small ?? 99, ...B.map((x) => x.height));
        out.hid = out.hid || el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1 || !B.length || B.some((x) => x.top < q.top || x.bottom > q.bottom || x.bottom > innerHeight || x.top < 0);
        if (out.heads.length === 1) out.tall = Math.round(q.height);
        for (const [i, x] of B.entries()) for (const y of B.slice(i + 1)) out.gap2 = Math.min(out.gap2 ?? 99, Math.max(y.left - x.right, y.top - x.bottom, x.left - y.right, x.top - y.bottom)); out.cut = out.cut || [...el.querySelectorAll('button')].some((x) => x.scrollWidth > x.clientWidth + 1);
        const p = document.querySelector('.ui-pausebtn'), k = p && p.getBoundingClientRect(); out.pause = out.pause || !!(k && k.width && q.left < k.right && q.top < k.bottom); };
      try {
        s.startMinigame({ minigame: 'recite_message', objectiveId: L.id, params: L.params }); const mg = s.mg; out.kind = mg.kind; out.learn = !!mg.learn; out.words = mg.words; look();
        if (mg.kind === 'recite') { if (mg.learn) { s.answer('x'); look(); } for (let i = 0; i < 40 && s.mg; i++) { out.dup = out.dup || new Set(mg.options).size !== 3 || !mg.options.includes(mg.words[mg.round]); s.answer(mg.words[mg.round]); if (s.mg) look(); } }
        else { s.closeMinigame(); out.won = true; }
      } catch (e) { out.err = e.message; }
      s.gap = gap; delete s.finishMinigame; delete s.ctx; void fin; return out;
    }, { L, flags, lang });
    const tag = `${size} ${lang} ${L.m}/${L.id}`, all = r.heads.join(' ');
    // (once shown to be read: where the words come from, "page" = "Listen well" first; as many lines in Hindi as in English)
    if (size === 'phone' && r.kind === 'recite') { if (lang === 'en') { how.set(L.m + '/' + L.id, r.words.length); console.log(`  ${r.learn ? 'page         ' : L.params.mode === 'tally' ? 'counts       ' : 'from the talk'} ${L.m}/${L.id}: ${r.words.join(' | ')}`); } else check(`${tag}: as many lines as in English`, how.get(L.m + '/' + L.id) === r.words.length, [how.get(L.m + '/' + L.id), r.words]);
      check(`${tag}: he hears it first, unless the file says 0 or he counts`, r.learn || L.params.show_words_s === 0 || L.params.mode === 'tally', r); }
    check(`${tag}: something real to say, and saying it right wins`, !r.err && !r.gap && r.won === true && !r.dup, r);
    check(`${tag}: all on the screen, in every round`, !r.off, r.heads);
    if (r.kind === 'recite') check(`${tag}: nothing to scroll, the buttons in sight`, !r.hid, r.heads);
    if (r.learn && r.tall > (tall[size + lang]?.h || 0)) tall[size + lang] = { h: r.tall, m: L.m, id: L.id };
    if (size === 'phone' && r.kind === 'recite') check(`${tag}: the answers are 44 px high, 8 px apart, no word cut, clear of the pause button`, r.small >= 44 && (r.gap2 ?? 99) >= 7.9 && !r.cut && !r.pause, { small: r.small, gap: r.gap2, cut: r.cut, pause: r.pause, words: r.words });
    check(`${tag}: no raw ids on the screen`, !/_|undefined|\|/.test(all), all);
    if (lang === 'hi') check(`${tag}: no English in Hindi`, !/[A-Za-z]{2,}/.test(all), all);
    else check(`${tag}: proper names with a capital`, !/\b(anga|arjuna|bhima|drona|drupada|ganga|karna)\b/.test(all), all);
    if (L.params.verses || L.params.lines) check(`${tag}: heard once first`, r.learn, r);
    if (L.params.mode === 'conch_breath') check(`${tag}: a breath, not words`, r.kind !== 'recite', r);
  }
  if (process.env.SAY_SHOTS !== '0') for (const [id, k] of [['ch17_water_for_karna', 0], ['ch08_the_treasure_home', 1], ['ch09_the_tribute_count', 0], ['ch12_prep_drums_and_torches', 0], ['ch17_deed_night_raid', 0], ['side_re_wounded_traveller', 2], ['tallest', 0]]) {
    const T = tall[size + lang], L = id === 'tallest' ? list.find((x) => x.m === T.m && x.id === T.id) : list.find((x) => x.m === id); if (!L) continue;
    if (id === 'tallest') console.log(`  the tallest "Listen well" page, ${size} ${lang}: ${T.m}/${T.id}, ${T.h} px`);
    await page.evaluate(({ L, flags, lang, k }) => { const g = window.__preview.game._game, s = g.sys; g.def = { ...g.def, id: L.m };
      const ctx = { text: (v) => (typeof v === 'string' ? v : v[lang] || v.en), getFlag: (x) => flags[x] }; Object.defineProperty(s, 'ctx', { configurable: true, get: () => ctx });
      s.startMinigame({ minigame: 'recite_message', objectiveId: L.id, params: L.params }); for (let i = 0; i < k; i++) s.answer(s.mg.learn ? 'x' : s.mg.words[s.mg.round]); delete s.ctx; }, { L, flags, lang, k });
    await page.screenshot({ path: path.join(OUT, `${size}_${lang}_${id}.png`) }); await page.evaluate(() => { const s = window.__preview.game._game.sys; s.closeMinigame(); });
  }
}
await b.close(); server.close(); console.log(`sayback: ${n} checks, ${bad} failed`); console.log(bad ? 'SAYBACK: FAILED' : 'SAYBACK: OK'); process.exit(bad ? 1 : 0);
