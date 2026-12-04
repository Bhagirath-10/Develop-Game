#!/usr/bin/env python3
"""Fetches the newest pipeline outputs of other workflow runs into pipeline/out (docs/design/17-unreal-engine.md, "CI").

    python3 unreal/Scripts/fetch_assets.py --tiles t_08_09,t_09_09 --hero p_sainik [--out pipeline/out]

The world, character and preview workflows keep their outputs as artifacts for a few days. This script looks them up
with the GitHub REST API (newest first, not expired) and unpacks them where the pipeline would have written them:

    tile-<t> or preview-tile-<t>                  -> pipeline/out/world/<t>/
    world-textures                                -> pipeline/out/world/textures/
    char-files-<id> + char-pics-<id>, or preview-char-<id>  -> pipeline/out/chars/<id>/  (.glb, .json, .jpg; no .blend)
    preview-props / preview-animals               -> pipeline/out/props/, pipeline/out/animals/

Needs GITHUB_TOKEN (actions: read) and GITHUB_REPOSITORY. What it could not find is written to $GITHUB_OUTPUT
(missing_tiles=..., missing_hero=true/false, missing_props=true/false, missing_textures=true/false) so the workflow
builds only that with Blender. Never fails because something is missing; fails only on bad arguments.
"""
import argparse
import io
import json
import os
import sys
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

API = 'https://api.github.com'
KEEP_SUFFIXES = ('.glb', '.json', '.jpg', '.png', '.txt', '.bin')


def api_get(url, token):
    req = urllib.request.Request(url)
    req.add_header('Accept', 'application/vnd.github+json')
    req.add_header('X-GitHub-Api-Version', '2022-11-28')
    req.add_header('User-Agent', 'rathayuga-unreal-ci')
    if token:
        req.add_header('Authorization', 'Bearer ' + token)
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode('utf-8'))


def download(url, token):
    req = urllib.request.Request(url)
    req.add_header('User-Agent', 'rathayuga-unreal-ci')
    req.add_header('Accept', 'application/vnd.github+json')
    if token:
        # Not sent on to the storage host the API redirects to.
        req.add_unredirected_header('Authorization', 'Bearer ' + token)
    with urllib.request.urlopen(req, timeout=600) as r:
        return r.read()


def newest_artifact(repo, name, token):
    try:
        data = api_get('%s/repos/%s/actions/artifacts?name=%s&per_page=20' % (API, repo, name), token)
    except urllib.error.HTTPError as exc:
        print('  %s: API error %s' % (name, exc.code))
        return None
    arts = [a for a in data.get('artifacts', []) if not a.get('expired')]
    arts.sort(key=lambda a: a.get('created_at', ''), reverse=True)
    return arts[0] if arts else None


def fetch(repo, name, token, dest, keep=KEEP_SUFFIXES):
    art = newest_artifact(repo, name, token)
    if art is None:
        print('  %s: not found' % name)
        return False
    try:
        blob = download(art['archive_download_url'], token)
    except urllib.error.URLError as exc:
        print('  %s: download failed (%s)' % (name, exc))
        return False
    dest = Path(dest)
    dest.mkdir(parents=True, exist_ok=True)
    n = 0
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        for info in z.infolist():
            if info.is_dir() or not info.filename.lower().endswith(keep):
                continue
            target = (dest / info.filename).resolve()
            if dest.resolve() not in target.parents:
                continue   # no paths outside the folder
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(z.read(info))
            n += 1
    print('  %s: %d files from run %s (%s) -> %s' % (name, n, art.get('workflow_run', {}).get('id'), art.get('created_at'), dest))
    return n > 0


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--tiles', default='t_08_09,t_09_09')
    ap.add_argument('--hero', default='p_sainik')
    ap.add_argument('--out', default='pipeline/out')
    a = ap.parse_args(argv)
    token = os.environ.get('GITHUB_TOKEN', '')
    repo = os.environ.get('GITHUB_REPOSITORY', '')
    out = Path(a.out)
    tiles = [t.strip() for t in a.tiles.split(',') if t.strip()]
    missing_tiles = list(tiles)
    hero_ok = props_ok = textures_ok = False
    if not repo:
        print('GITHUB_REPOSITORY not set: nothing fetched')
    else:
        print('artifacts of %s:' % repo)
        missing_tiles = []
        for t in tiles:
            if not (fetch(repo, 'tile-' + t, token, out / 'world' / t) or fetch(repo, 'preview-tile-' + t, token, out / 'world' / t)):
                missing_tiles.append(t)
            elif not (out / 'world' / t / ('%s_terrain.glb' % t)).exists():
                missing_tiles.append(t)
        textures_ok = fetch(repo, 'world-textures', token, out / 'world' / 'textures')
        if a.hero:
            hero_dir = out / 'chars' / a.hero
            got = fetch(repo, 'char-files-' + a.hero, token, hero_dir)
            if got:
                fetch(repo, 'char-pics-' + a.hero, token, hero_dir)
            else:
                fetch(repo, 'preview-char-' + a.hero, token, hero_dir)
            hero_ok = (hero_dir / (a.hero + '.glb')).exists()
        props_ok = fetch(repo, 'preview-props', token, out / 'props') and fetch(repo, 'preview-animals', token, out / 'animals')
    result = {'missing_tiles': ','.join(missing_tiles), 'missing_hero': str(bool(a.hero) and not hero_ok).lower(),
              'missing_props': str(not props_ok).lower(), 'missing_textures': str(not textures_ok).lower()}
    print(json.dumps(result))
    gh_out = os.environ.get('GITHUB_OUTPUT')
    if gh_out:
        with open(gh_out, 'a') as f:
            for k, v in result.items():
                f.write('%s=%s\n' % (k, v))
    return 0


if __name__ == '__main__':
    sys.exit(main())
