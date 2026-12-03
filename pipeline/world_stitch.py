"""Joins the built tiles:  python pipeline/world_stitch.py <tiles dir> <out dir> [run number] [branch] [sha]

<tiles dir> holds, for each tile, <id>.json, <id>_placements.json, <id>_map.jpg and <id>_view.jpg (any folder depth).
Makes in <out dir>:
  world_map.jpg     every built tile's top-down picture at its place on the map (128 px per km), with a grid
  maps/<map>.jpg    the same for each separate map (heartland and the far realms)
  views/<id>.jpg    the low flying views
  report.json       per tile: counts and time; the edge check
  README.md         the map, a table and the result of the checks
Checks (doc 04, C5): heights on every edge shared by two built tiles must be equal (to 1 cm).  Exit code 1 if not."""
import glob, json, os, shutil, sys
ROOT = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ROOT)
from PIL import Image, ImageDraw
import tile_build as T

PX = 128

def find(src, pattern):
    return {os.path.basename(p).split('_map.jpg')[0].split('_view.jpg')[0].split('_placements.json')[0].split('.json')[0]: p
            for p in glob.glob(os.path.join(src, '**', pattern), recursive=True)}

def edge_check(P, W):
    pos = {t['id']: (int(t['x']), int(t['y'])) for t in W['tiles']}; at = {v: k for k, v in pos.items()}; bad = []; n = 0
    for tid, path in P.items():
        if tid not in pos: continue
        e = json.load(open(path))['edges']; x, y = pos[tid]
        for (dx, dy, mine, theirs) in ((1, 0, 'east', 'west'), (0, 1, 'north', 'south')):
            nb = at.get((x + dx, y + dy))
            if nb not in P: continue
            f = json.load(open(P[nb]))['edges']; a, b = e[mine], f[theirs]; n += 1
            if len(a) != len(b): bad.append((tid, nb, 'different grid')); continue
            d = max(abs(u - v) for u, v in zip(a, b))
            if d > 0.01: bad.append((tid, nb, 'height gap %.2f m' % d))
    return n, bad

def mosaic(W, maps, infos, box_km):
    x0, y0, x1, y1 = box_km; w, h = int((x1 - x0) * PX), int((y1 - y0) * PX)
    im = Image.new('RGB', (w, h), (22, 26, 30)); dr = ImageDraw.Draw(im); k = T.tile_km(W)
    for tid, path in maps.items():
        inf = infos.get(tid)
        if not inf: continue
        bx = inf['bbox_km']
        if bx[0] < x0 or bx[2] > x1 or bx[1] < y0 or bx[3] > y1: continue
        tile = Image.open(path).convert('RGB').resize((int(PX * k), int(PX * k)), Image.LANCZOS)
        im.paste(tile, (int((bx[0] - x0) * PX), int(h - (bx[3] - y0) * PX)))         # picture north = up; km y grows north
    for t in W['tiles']:
        bx = T.tile_box(W, t)
        if bx[0] < x0 or bx[2] > x1 or bx[1] < y0 or bx[3] > y1: continue
        dr.rectangle([int((bx[0] - x0) * PX), int(h - (bx[3] - y0) * PX), int((bx[2] - x0) * PX) - 1, int(h - (bx[1] - y0) * PX) - 1], outline=(70, 70, 70))
    for s in T.all_settlements(W):
        x, y = s['pos_km']
        if x0 <= x < x1 and y0 <= y < y1 and str(s.get('kind')) in T.WALLED:
            px, py = int((x - x0) * PX), int(h - (y - y0) * PX); dr.text((px + 4, py - 6), s.get('name', s['id']), fill=(255, 240, 200))
    return im

def main(src, out, run='', branch='', sha=''):
    W = T.load_world(); os.makedirs(os.path.join(out, 'maps'), exist_ok=True); os.makedirs(os.path.join(out, 'views'), exist_ok=True)
    infos = {os.path.basename(p)[:-5]: json.load(open(p)) for p in glob.glob(os.path.join(src, '**', '*.json'), recursive=True) if not p.endswith('_placements.json')}
    infos = {k: v for k, v in infos.items() if isinstance(v, dict) and 'bbox_km' in v}
    maps = find(src, '*_map.jpg'); views = find(src, '*_view.jpg'); P = find(src, '*_placements.json')
    n, bad = edge_check(P, W)
    world = W['map']; sx, sy = world['size_km']
    mosaic(W, maps, infos, (0, 0, sx, sy)).save(os.path.join(out, 'world_map.jpg'), quality=88)
    for m in world.get('maps', []):
        if any(infos.get(t['id']) for t in W['tiles'] if t.get('map') == m['id']):
            mosaic(W, maps, infos, m['bbox_km']).save(os.path.join(out, 'maps', m['id'] + '.jpg'), quality=88)
    for tid, p in views.items(): shutil.copy(p, os.path.join(out, 'views', tid + '.jpg'))
    total = len(W['tiles']); built = sorted(infos)
    json.dump(dict(run=run, branch=branch, sha=sha, built=len(built), total=total, edges_checked=n, edge_problems=bad, tiles=[infos[t] for t in built]), open(os.path.join(out, 'report.json'), 'w'), indent=1)
    L = ['# World tiles', '', 'Run %s on `%s` (%s). Built **%d of %d** tiles. Edge check: %d shared edges, %s.' % (run, branch, sha[:8], len(built), total, n, 'all equal' if not bad else '**%d problems**' % len(bad)), '',
         '![world map](world_map.jpg)', '', '| tile | map | region | biome | settlements | trees | buildings | fields | roads | seconds |', '|---|---|---|---|---|---|---|---|---|---|']
    for t in built:
        i = infos[t]
        L.append('| [%s](views/%s.jpg) | %s | %s | %s | %s | %d | %d | %d | %d | %s |' % (t, t, i.get('map', ''), i.get('region', ''), i.get('biome_name') or i.get('biome', ''), ', '.join(i.get('settlements', [])),
                 i.get('trees', 0), i.get('buildings', 0), i.get('fields', 0), len(i.get('roads', [])), i.get('seconds', '')))
    if bad: L += ['', '## Edge problems', ''] + ['- %s / %s: %s' % b for b in bad]
    open(os.path.join(out, 'README.md'), 'w').write('\n'.join(L) + '\n')
    print('stitched %d tiles, %d edges checked, %d problems' % (len(built), n, len(bad)))
    return 1 if bad else 0

if __name__ == '__main__':
    a = sys.argv[1:] + [''] * 5
    sys.exit(main(a[0], a[1], a[2], a[3], a[4]))
