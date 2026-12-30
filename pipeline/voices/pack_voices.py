#!/usr/bin/env python3
"""Puts the recordings together: a pack (zip) for each language and part of the story, and the lists the game and the app read.

    python3 pipeline/voices/pack_voices.py --lines lines.json --made made1 [--made made2 ...] [--old last] --out voice_out [--url-base https://.../]

A later --made wins over an earlier one (old recordings first, then the new).  Recordings of lines that are gone are left out.
voice_out/site/assets/voice/...      as the page reads it (a build with everything inside, or a test, copies this in)
voice_out/packs/rathayuga-voice_hi_1-<hash>.zip     what the phone downloads (ContentBridge.java)
voice_out/voices.txt, voices.json    go into the APK (assets/voice/voices.txt, assets/game/voice_parts.json): which packs there are; made.json: for the next run
The zips are the same byte for byte from the same recordings, so a pack's name changes only when a line in it does."""
import argparse, hashlib, json, os, re, shutil, sys, zipfile


def main():
    a = argparse.ArgumentParser(); a.add_argument('--lines', required=True); a.add_argument('--made', action='append', default=[]); a.add_argument('--old', help='a folder with the last made.json and its packs (zips)'); a.add_argument('--out', required=True); a.add_argument('--url-base', default=''); o = a.parse_args()
    lines = json.load(open(o.lines, encoding='utf-8'))['lines']; made = {}; where = {}
    if o.old and os.path.isfile(os.path.join(o.old, 'made.json')):          # the recordings of the last run, out of its packs
        for f in sorted(os.listdir(o.old)):
            if not f.endswith('.zip'): continue
            with zipfile.ZipFile(os.path.join(o.old, f)) as z:
                for n in z.namelist():
                    m = re.fullmatch(r'assets/voice/(en|hi)/\w\w/(\w+\.ogg)', n)
                    if m: os.makedirs(os.path.join(o.old, m[1]), exist_ok=True); open(os.path.join(o.old, m[1], m[2]), 'wb').write(z.read(n))
        o.made.insert(0, o.old)
    for d in o.made:
        for f in sorted(os.listdir(d)) if os.path.isdir(d) else []:
            if not (f.startswith('made') and f.endswith('.json')): continue
            for k, m in json.load(open(os.path.join(d, f))).items(): made[k] = m; where[k] = d
    site = os.path.join(o.out, 'site/assets/voice'); packs = os.path.join(o.out, 'packs'); os.makedirs(site, exist_ok=True); os.makedirs(packs, exist_ok=True)
    parts = {}; keep = {}; miss = []; sure = 0
    for l in lines:
        k, m = l['key'], made.get(l['key'])
        f = os.path.join(where[k], l['lang'], k + '.ogg') if m else None
        if not m or not os.path.isfile(f): miss.append(l); continue
        keep[k] = {**m, 'part': l['part']}; parts.setdefault((l['lang'], l['part']), []).append((k, m, f)); sure += m['s']
    listed, txt = [], ['# id, bytes, sha256, url: the packs of spoken lines (pipeline/voices/pack_voices.py)']
    for (lang, part), L in sorted(parts.items()):
        L.sort(); pid = f'voice_{lang}_{part}'; index = f'voice/{lang}_{part}.json'; data = json.dumps({'lines': {k: m['t'] for k, m, _ in L}}, separators=(',', ':'))
        open(os.path.join(site, f'{lang}_{part}.json'), 'w').write(data); tmp = os.path.join(packs, pid + '.zip')
        with zipfile.ZipFile(tmp, 'w', zipfile.ZIP_STORED) as z:
            def put(name, b): z.writestr(zipfile.ZipInfo(name, (2020, 1, 1, 0, 0, 0)), b)
            put(f'assets/{index}', data)
            for k, m, f in L:
                b = open(f, 'rb').read(); put(f'assets/voice/{lang}/{k[-2:]}/{k}.ogg', b)
                to = os.path.join(site, lang, k[-2:]); os.makedirs(to, exist_ok=True); shutil.copyfile(f, os.path.join(to, k + '.ogg'))
        b = open(tmp, 'rb').read(); h = hashlib.sha256(b).hexdigest(); name = f'rathayuga-{pid}-{h[:12]}.zip'; os.replace(tmp, os.path.join(packs, name))
        listed.append({'id': pid, 'lang': lang, 'index': index, 'bytes': len(b)}); txt.append(f'{pid}\t{len(b)}\t{h}\t{o.url_base}{name}'); print(f'{pid}: {len(L)} lines, {len(b) / 1e6:.1f} MB')
    for f, b in (('voices.json', json.dumps({'parts': listed}, separators=(',', ':'))), ('voices.txt', '\n'.join(txt) + '\n')):
        open(os.path.join(o.out, f), 'w').write(b)
    os.makedirs(os.path.join(o.out, 'site/assets/game'), exist_ok=True); shutil.copyfile(os.path.join(o.out, 'voices.json'), os.path.join(o.out, 'site/assets/game/voice_parts.json'))
    json.dump(keep, open(os.path.join(o.out, 'made.json'), 'w'), separators=(',', ':'))
    print(f'{len(keep)} recordings, {sure / 3600:.2f} hours; {len(miss)} lines have none yet')
    for g in ('en', 'hi'): print(f'  {g}: {sum(p["bytes"] for p in listed if p["lang"] == g) / 1e6:.1f} MB, {sum(1 for l in miss if l["lang"] == g)} missing')


if __name__ == '__main__':
    sys.exit(main())
