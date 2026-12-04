#!/usr/bin/env python3
"""Copies the engine-neutral game data (game/*.json) into the Unreal project (docs/design/17-unreal-engine.md).

    python3 unreal/Scripts/sync_game_data.py [--src game] [--dst unreal/Content/GameData] [--check]

game/ stays the single source of truth (the missions, roster, world tables and schemas are shared with the Python
tools and tests). The copy is minified JSON (game/missions has files padded with long runs of spaces; minified they
shrink about 25 times) and lands in Content/GameData, which DefaultGame.ini stages into every package as plain files
(DirectoriesToAlwaysStageAsUFS). Content/GameData is git-ignored; CI and every developer run this script.

--check: only report whether the copy is up to date (exit 1 if not).
"""
import argparse
import json
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent.parent


def minified(path):
    with open(path, encoding='utf-8') as f:
        data = json.load(f)
    return json.dumps(data, ensure_ascii=False, separators=(',', ':'), sort_keys=False) + '\n'


def sync(src, dst, check=False):
    src, dst = Path(src), Path(dst)
    wanted = {}
    for p in sorted(src.rglob('*.json')):
        wanted[p.relative_to(src)] = p
    stale = []
    bytes_in = bytes_out = 0
    for rel, p in wanted.items():
        text = minified(p)
        target = dst / rel
        bytes_in += p.stat().st_size
        bytes_out += len(text.encode('utf-8'))
        current = target.read_text(encoding='utf-8') if target.exists() else None
        if current != text:
            stale.append(str(rel))
            if not check:
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text(text, encoding='utf-8')
    extra = [p for p in dst.rglob('*.json')] if dst.exists() else []
    extra = [p for p in extra if p.relative_to(dst) not in wanted]
    if not check:
        for p in extra:
            p.unlink()
    print('%d files, %.1f MB -> %.1f MB; %d %s, %d extra %s' % (
        len(wanted), bytes_in / 1e6, bytes_out / 1e6, len(stale), 'stale' if check else 'written',
        len(extra), 'found' if check else 'removed'))
    return not (check and (stale or extra))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--src', default=str(REPO / 'game'))
    ap.add_argument('--dst', default=str(REPO / 'unreal' / 'Content' / 'GameData'))
    ap.add_argument('--check', action='store_true')
    a = ap.parse_args(argv)
    return 0 if sync(a.src, a.dst, a.check) else 1


if __name__ == '__main__':
    sys.exit(main())
