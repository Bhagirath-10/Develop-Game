#!/usr/bin/env python3
"""Makes the recordings of the lines: one small Opus file a line, and a list of them.

    node preview/voice_lines.mjs lines.json
    python3 pipeline/voices/make_voices.py --lines lines.json --model kokoro-multi-lang-v1_0 --out made [--old old/made.json]
                                           [--shard 0/20] [--lang hi] [--keys a,b] [--who karna]

made/<lang>/<key>.ogg          24 kHz mono Opus, about 24 kbit/s
made/made_<shard>.json         { key: { lang, part, recipe, t, s, bytes } }: t = where each page of the line begins and the end, in
                               hundredths of a second (one line is spoken in one breath and shown in pages of twelve words)
A line whose recipe (its sounds, its voice, this program's version) is in --old is not made again."""
import argparse, hashlib, json, os, subprocess, sys, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from say import ROOT, SR, Speaker

VERSION = '1'                     # a new number: every line is made again
KBIT = 24


def recipe(ph, voice, pages):
    v = {k: voice[k] for k in ('tone', 'manner', 'size', 'pace') if k in voice}
    return hashlib.sha256(json.dumps([VERSION, KBIT, ph, v, pages], sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


def cuts(x, shares):
    """Where the pages begin: near their share of the sounds, at the quietest moment there."""
    n = len(x); w = int(0.05 * SR); e = np.sqrt(np.convolve(x * x, np.ones(w) / w, 'same')) + 1e-5; out = [0]; total = sum(shares) or 1; at = 0
    for i, s in enumerate(shares[:-1]):
        at += s
        if at <= 0: out.append(0); continue
        if at >= total: out.append(n); continue
        c = at / total * n; r = max(0.45 * SR, 0.07 * n); a, b = int(max(out[-1] + 0.15 * SR, c - r)), int(min(n - 0.15 * SR, c + r))
        if b <= a: out.append(int(min(n, max(out[-1], c)))); continue
        k = np.arange(a, b, 60); cost = np.log(e[k]) + 1.6 * np.abs(k - c) / r; out.append(int(k[cost.argmin()]))
    return [round(v / SR * 100) for v in out] + [int(np.ceil(n / SR * 100))]


def opus(x, path, kbit=KBIT):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libopus', '-b:a', f'{kbit}k', '-frame_duration', '40', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', path], input=pcm, check=True)


def main():
    a = argparse.ArgumentParser(); a.add_argument('--lines', required=True); a.add_argument('--model', required=True); a.add_argument('--out', required=True)
    a.add_argument('--old'); a.add_argument('--shard', default='0/1'); a.add_argument('--lang'); a.add_argument('--keys'); a.add_argument('--who'); a.add_argument('--limit', type=int, default=0)
    a.add_argument('--threads', type=int, default=0); a.add_argument('--minutes', type=float, default=0, help='stop after so long: the rest is made by the next run')
    o = a.parse_args(); i, n = map(int, o.shard.split('/'))
    table = json.load(open(ROOT / 'game/characters/voices.json', encoding='utf-8')); lines = json.load(open(o.lines, encoding='utf-8'))['lines']
    old = json.load(open(o.old, encoding='utf-8')) if o.old and os.path.exists(o.old) else {}
    want = set(o.keys.split(',')) if o.keys else None
    lines = [l for l in lines if (not o.lang or l['lang'] == o.lang) and (not want or l['key'] in want) and (not o.who or l['who'].replace('npc_', '') == o.who)]
    sp = Speaker(o.model, threads=o.threads, accent=table.get('accent', 'medium')); t0 = time.time(); todo, same = [], 0
    for l in lines:
        pages = [sp.sounds(p, l['lang']) if p else '' for p in l['say']]; full = sp.sounds(' '.join(p for p in l['say'] if p), l['lang'])
        r = recipe(full, table['voices'][l['voice']], [len(p) for p in pages])
        if old.get(l['key'], {}).get('recipe') == r: same += 1; continue
        todo.append((l, [len(p) for p in pages], r))
    todo.sort(key=lambda x: x[0]['key'])                  # (the same share for every job, whatever the order of the missions)
    mine = todo[i::n]; mine.sort(key=lambda x: (x[0]['part'], x[0]['key'])); mine = mine[:o.limit] if o.limit else mine
    print(f'{len(lines)} lines, {same} unchanged, {len(todo)} to make, {len(mine)} of them here ({time.time() - t0:.0f} s to read them)', flush=True)
    made = {}; said = 0; t1 = time.time()
    for k, (l, shares, r) in enumerate(mine):
        if o.minutes and time.time() - t1 > o.minutes * 60: print(f'time is up: {len(mine) - k} lines are left for the next run'); break
        try: x, ph = sp.speak(' '.join(p for p in l['say'] if p), l['lang'], table['voices'][l['voice']])
        except Exception as e: print('NOT MADE:', l['key'], l['text'], repr(e)); continue          # (one line never costs the others)
        if len(x) < SR * 0.15: print('nothing to hear:', l['key'], l['text']); continue
        f = os.path.join(o.out, l['lang'], l['key'] + '.ogg'); opus(x, f); said += len(x) / SR
        made[l['key']] = {'lang': l['lang'], 'part': l['part'], 'recipe': r, 't': cuts(x, shares), 's': round(len(x) / SR, 2), 'n': len(ph), 'bytes': os.path.getsize(f)}
        if k % 50 == 49: print(f'{k + 1}/{len(mine)}: {said / 60:.1f} min of speech in {(time.time() - t1) / 60:.1f} min', flush=True)
    os.makedirs(o.out, exist_ok=True)
    with open(os.path.join(o.out, f'made_{i}.json'), 'w') as f: json.dump(made, f, separators=(',', ':'))
    print(f'{len(made)} recordings, {said / 60:.1f} minutes, {sum(m["bytes"] for m in made.values()) / 1e6:.2f} MB, in {(time.time() - t1) / 60:.1f} min')


if __name__ == '__main__':
    main()
