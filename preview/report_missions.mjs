// Merges the shard results of test_all_missions.mjs into one report for the branch "results-missions":
//   README.md     summary, what fails the run (page errors), what blocks missions (by objective type), the stand-ins
//                 (places / people / props / preview systems not built yet), then one table per chapter with pictures
//   results.json  every mission's record (all shards)
//   history.json  one line per run (counts), so the nightly progress can be followed; the previous run's records
//                 (if given) also give "newly passing" / "no longer passing"
//   shots/        the screenshots
//
//   node report_missions.mjs <dir with results-*.json and shots/> <out dir> [previous results.json] [previous history.json]
// Env (optional, for the header): RUN_URL, REF, SHA, PREVIEW_RUN.
import fs from 'node:fs';
import path from 'node:path';

const [IN, OUTD, PREV, PREVHIST] = process.argv.slice(2);
if (!IN || !OUTD) { console.error('usage: node report_missions.mjs <in dir> <out dir> [prev results.json] [prev history.json]'); process.exit(2); }
fs.mkdirSync(path.join(OUTD, 'shots'), { recursive: true });

// every results-*.json under IN (artifacts may come in sub folders)
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/^results-.*\.json$/.test(e.name)) files.push(p); } })(IN);
const shards = [];
const all = [];
for (const f of files.sort()) {
  let d; try { d = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { shards.push({ file: f, error: String(e) }); continue; }
  shards.push({ shard: d.shard, seconds: d.seconds, crashed: d.crashed, missions: (d.results || []).length, quality: d.quality, limit_s: d.limit_s });
  for (const r of d.results || []) {
    for (const s of r.screenshots || []) {
      const src = path.join(path.dirname(f), s.file);
      const dst = path.join(OUTD, 'shots', path.basename(s.file));
      if (fs.existsSync(src)) fs.copyFileSync(src, dst);
      s.file = 'shots/' + path.basename(s.file);
    }
    all.push(r);
  }
}
all.sort((a, b) => (a.chapter ?? 99) - (b.chapter ?? 99) || a.id.localeCompare(b.id));

const STATUS = ['passed', 'failed', 'softlock', 'timeout', 'error', 'page_error', 'not_run'];
const count = (rs) => { const c = {}; for (const r of rs) c[r.status] = (c[r.status] || 0) + 1; return c; };
const counts = count(all);
const pageErr = all.filter((r) => r.page_error);
const crashed = shards.filter((s) => s.crashed || s.error);
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').replace(/</g, '&lt;');
const cut = (s, n) => { s = String(s ?? ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const where = (r) => {
  if (r.status === 'passed') return '';
  const f = (r.fails || [])[(r.fails || []).length - 1];
  const ob = (r.objectives || []).filter((o) => o.state === 'active').map((o) => `${o.id} (${o.type})`).join(', ');
  const why = r.status === 'failed' && f ? `failed ${(r.fails || []).length}x on ${f.failId}: "${f.reason}"` : r.why;
  return [r.stage && `stage \`${r.stage}\``, ob, why].filter(Boolean).join(': ');
};

// the previous run, for "newly passing" / "no longer passing"
let prev = null;
try { if (PREV && fs.existsSync(PREV)) prev = new Map(JSON.parse(fs.readFileSync(PREV, 'utf8')).results.map((r) => [r.id, r])); } catch { prev = null; }
const gained = prev ? all.filter((r) => r.status === 'passed' && prev.get(r.id) && prev.get(r.id).status !== 'passed') : [];
const lost = prev ? all.filter((r) => r.status !== 'passed' && prev.get(r.id) && prev.get(r.id).status === 'passed') : [];

// what blocks: the objective type of the first unfinished objective of every mission that did not pass
const blockers = {};
for (const r of all.filter((x) => x.status !== 'passed' && x.status !== 'not_run' && !x.page_error)) {
  const o = (r.objectives || []).find((x) => x.state === 'active');
  const lf = (r.fails || [])[(r.fails || []).length - 1];
  const k = o ? o.type : r.status === 'failed' ? `mission failed (${lf && /^objective_/.test(lf.failId) ? 'an objective failed' : 'a fail rule'})` : 'no objective running';
  (blockers[k] = blockers[k] || []).push(r.id);
}
const unknown = {};
for (const r of all) for (const u of r.unknown || []) (unknown[u] = unknown[u] || []).push(r.id);

// stand-ins: content that is not built yet (kept apart from the logic results above)
const gaps = { places: {}, characters: {}, props: {}, systems: {} };
for (const r of all) for (const k of Object.keys(gaps)) for (const [name, why] of Object.entries((r.gaps || {})[k] || {})) {
  const g = (gaps[k][name] = gaps[k][name] || { why, missions: [] }); g.missions.push(r.id);
}

const L = [];
const run = process.env.RUN_URL ? `[run](${process.env.RUN_URL})` : 'local run';
L.push('# Every mission, played by the test autopilot', '');
L.push(`${run}${process.env.REF ? `, ${process.env.REF}` : ''}${process.env.SHA ? ` @ ${process.env.SHA.slice(0, 10)}` : ''}` +
  `${process.env.PREVIEW_RUN ? `, models from preview run ${process.env.PREVIEW_RUN}` : ''}, ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC, ` +
  `${shards.length} shard(s), quality ${shards[0] && shards[0].quality || '?'}, at most ${shards[0] && shards[0].limit_s || '?'} s per mission.`, '');
L.push('The browser preview (preview/) plays each mission of game/missions/ from its start to MISSION PASSED with a bot',
  '(preview/src/game/autopilot.js) that only goes through the real mission rules (preview/src/game/mission.js, a port of the',
  'C# runner): it walks or rides to places, talks, picks the first answer, skips cutscenes, fights through the health model,',
  'shoots the real arrows, plays the minigames. Places and people that are not built yet get stand-ins (flat ground, a body of',
  'the same sex); those are listed apart from the logic results. Every mission that is not passed fails the run, as a page error does.', '');
L.push(`**${all.length} missions: ${STATUS.filter((s) => counts[s]).map((s) => `${counts[s]} ${s}`).join(', ')}.**`, '');
if (pageErr.length || crashed.length) {
  L.push('## Page errors (these fail the run)', '');
  for (const r of pageErr) L.push(`- \`${r.id}\`: ${esc(cut((r.errors || []).filter((e) => /^(page|load|HTTP|page crashed)/.test(e)).join(' / '), 400))}`);
  for (const s of crashed) L.push(`- shard ${s.shard || s.file}: ${esc(cut(s.crashed || s.error, 400))}`);
  L.push('');
}
if (prev) {
  L.push('## Since the previous run', '');
  L.push(gained.length ? `- newly passing (${gained.length}): ${gained.map((r) => '`' + r.id + '`').join(', ')}` : '- no newly passing mission');
  L.push(lost.length ? `- **no longer passing (${lost.length})**: ${lost.map((r) => '`' + r.id + '` (' + r.status + ')').join(', ')}` : '- no mission stopped passing');
  L.push('');
}

// by kind
const kinds = [...new Set(all.map((r) => r.kind || '?'))].sort();
L.push('## By kind', '', '| kind | missions | ' + STATUS.join(' | ') + ' |', '|---|---:|' + STATUS.map(() => '---:').join('|') + '|');
for (const k of kinds) { const rs = all.filter((r) => (r.kind || '?') === k); const c = count(rs); L.push(`| ${k} | ${rs.length} | ${STATUS.map((s) => c[s] || '').join(' | ')} |`); }
L.push('');

L.push('## What stops the missions that do not pass', '', 'The objective each one was on when it stopped (failed, softlock or out of time):', '');
for (const [k, ids] of Object.entries(blockers).sort((a, b) => b[1].length - a[1].length)) L.push(`- **${esc(k)}** (${ids.length}): ${ids.map((i) => '`' + i + '`').join(', ')}`);
if (!Object.keys(blockers).length) L.push('- nothing: every mission passed');
L.push('');
if (Object.keys(unknown).length) {
  L.push('Objective types the preview does not know (the mission data uses them, the runner skips nothing but cannot finish them):', '');
  for (const [k, ids] of Object.entries(unknown)) L.push(`- \`${k}\` (${ids.length}): ${ids.slice(0, 12).map((i) => '`' + i + '`').join(', ')}${ids.length > 12 ? ' ...' : ''}`);
  L.push('');
}

const given = all.filter((r) => (r.prereqs || []).length);
if (given.length) {
  L.push(`Test setup: ${given.length} missions were started with what the story before them gives (earlier missions counted as`,
    'passed, flags set; listed per mission as "prereqs" in results.json), since each mission is played alone.', '');
}

L.push('## Stand-ins (content not built yet, not a logic failure)', '');
const TITLE = { places: 'Places not built (flat stand-in ground)', characters: 'People not built (stand-in body)', props: 'Props without a model (a box)', systems: 'Preview systems that stand in for the game\'s' };
for (const k of Object.keys(gaps)) {
  const ent = Object.entries(gaps[k]).sort((a, b) => b[1].missions.length - a[1].missions.length);
  L.push(`<details><summary>${TITLE[k]}: ${ent.length}</summary>`, '', '| | why | missions |', '|---|---|---:|');
  for (const [name, g] of ent) L.push(`| \`${esc(name)}\` | ${esc(cut(g.why, 120))} | ${g.missions.length} |`);
  L.push('', '</details>', '');
}

// one table per chapter
const chapters = [...new Set(all.map((r) => r.chapter ?? null))];
const thumbs = (r) => (r.screenshots || []).map((s) => `<a href="${s.file}"><img src="${s.file}" width="150" title="${esc(cut(s.note, 200)).replace(/"/g, '&quot;')}"></a>`).join(' ');
const mark = { passed: 'passed', failed: '**FAILED**', softlock: '**softlock**', timeout: '**timeout**', error: '**error**', page_error: '**PAGE ERROR**', not_run: 'not run' };
for (const ch of chapters) {
  const rs = all.filter((r) => (r.chapter ?? null) === ch);
  const c = count(rs);
  L.push(`## ${ch == null ? 'Side missions' : 'Chapter ' + ch} (${rs.length}: ${STATUS.filter((s) => c[s]).map((s) => `${c[s]} ${s}`).join(', ')})`, '');
  L.push('| mission | kind | result | where it stopped / why | stand-ins | time | pictures |', '|---|---|---|---|---|---:|---|');
  for (const r of rs) {
    const g = r.gaps || {};
    const si = ['places', 'characters', 'props'].map((k) => [k, Object.keys(g[k] || {}).length]).filter(([, n]) => n).map(([k, n]) => `${n} ${k === 'characters' ? 'people' : k}`).join(', ');
    L.push(`| ${esc(r.title)}<br>\`${r.id}\` | ${r.kind || ''} | ${mark[r.status] || r.status}${r.page_error ? ' (page error)' : ''}${r.fails && r.fails.length && r.status === 'passed' ? `<br>after ${r.fails.length} retr${r.fails.length > 1 ? 'ies' : 'y'}` : ''} | ` +
      `${esc(cut(where(r), 260))} | ${si} | ${r.seconds ?? ''} s<br>${r.sim_s ?? '?'} game s | ${thumbs(r)} |`);
  }
  L.push('');
}
L.push('---', '', 'Per mission (results.json): start mode, stages reached, objectives, fails with reasons, choices taken, skipped road km,',
  'teleports, the stand-ins and the autopilot log. Run it yourself: `cd preview && npm run build && MISSIONS=<id> node test_all_missions.mjs`.');
fs.writeFileSync(path.join(OUTD, 'README.md'), L.join('\n') + '\n');
fs.writeFileSync(path.join(OUTD, 'results.json'), JSON.stringify({ made: new Date().toISOString(), run: process.env.RUN_URL || null, sha: process.env.SHA || null, counts, shards, results: all }, null, 1));

let hist = [];
try { if (PREVHIST && fs.existsSync(PREVHIST)) hist = JSON.parse(fs.readFileSync(PREVHIST, 'utf8')); } catch { hist = []; }
hist.push({ date: new Date().toISOString(), run: process.env.RUN_URL || null, sha: (process.env.SHA || '').slice(0, 10) || null, missions: all.length, ...counts, page_errors: pageErr.length });
fs.writeFileSync(path.join(OUTD, 'history.json'), JSON.stringify(hist.slice(-400), null, 0).replace(/\},\{/g, '},\n{'));
console.log(`report: ${all.length} missions`, JSON.stringify(counts), pageErr.length ? `${pageErr.length} page errors` : 'no page errors', '->', path.join(OUTD, 'README.md'));
