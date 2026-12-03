"""Which world tiles to build:  python pipeline/world_plan.py [request]   -> {"heartland": [...], "far": [...]}

GitHub allows at most 256 jobs in one matrix, and the heartland has 256 tiles, so the far realms get their own
matrix job (doc 04, C6).  The request is the first line of world.txt that is not a comment, or the argument:
    tiles t_09_09,t_08_09     these tiles
    region hastinapura,khandava   every tile of these regions
    settlement hastinapura    every tile that a settlement reaches (its radius)
    chapter 3                 every tile of the regions open by chapter 3
    map heartland             every tile of one map (heartland, far_magadha, far_anarta, far_gandhara)
    all                       all 304 tiles
Several requests can be joined with ' + ' (for example: "settlement hastinapura + region khandava")."""
import json, os, sys
ROOT = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(ROOT)
sys.path.insert(0, ROOT)
import tile_build as T

def request():
    if len(sys.argv) > 1 and sys.argv[1].strip(): return ' '.join(sys.argv[1:]).strip()
    path = os.path.join(REPO, 'world.txt')
    for line in (open(path, encoding='utf-8') if os.path.exists(path) else []):
        line = line.strip()
        if line and not line.startswith('#'): return line
    return 'settlement hastinapura'

def words(s): return [x.strip() for x in s.split(',') if x.strip()]

def pick_one(req, W):
    tiles = W['tiles']; ids = [t['id'] for t in tiles]; regions = {r['id']: r for r in W['regions']}
    kind, _, arg = req.strip().partition(' ')
    if kind == 'all': return ids
    if kind == 'tiles':
        bad = [x for x in words(arg) if x not in ids]
        if bad: raise SystemExit('unknown tiles: ' + ', '.join(bad))
        return words(arg)
    if kind == 'region':
        bad = [x for x in words(arg) if x not in regions]
        if bad: raise SystemExit('unknown regions: ' + ', '.join(bad))
        return [t['id'] for t in tiles if t.get('region') in words(arg)]
    if kind == 'chapter':
        n = int(arg); open_ = {r['id'] for r in W['regions'] if int(r.get('unlock_chapter', 99)) <= n}
        return [t['id'] for t in tiles if t.get('region') in open_]
    if kind == 'map':
        return [t['id'] for t in tiles if t.get('map') == arg.strip()]
    if kind == 'settlement':
        S = {s['id']: s for s in T.all_settlements(W)}; out = []
        for sid in words(arg):
            if sid not in S: raise SystemExit('unknown settlement %r' % sid)
            s = S[sid]; r = T.settlement_radius_m(s) / 1000.0; x, y = s['pos_km']
            out += [t['id'] for t in tiles if T.tile_box(W, t)[0] < x + r and T.tile_box(W, t)[2] > x - r and T.tile_box(W, t)[1] < y + r and T.tile_box(W, t)[3] > y - r]
        return out
    raise SystemExit('world.txt: want tiles / region / settlement / chapter / map / all, got %r' % req)

def pick(req, W):
    out = []
    for part in req.split(' + '):
        for t in pick_one(part, W):
            if t not in out: out.append(t)
    if not out: raise SystemExit('no tile matches %r' % req)
    maps = {t['id']: t.get('map', 'heartland') for t in W['tiles']}
    res = dict(heartland=[t for t in out if maps[t] == 'heartland'], far=[t for t in out if maps[t] != 'heartland'])
    for k, v in res.items():
        if len(v) > 256: raise SystemExit('%d %s tiles: at most 256 in one matrix' % (len(v), k))
    return res

if __name__ == '__main__':
    print(json.dumps(pick(request(), T.load_world())))
