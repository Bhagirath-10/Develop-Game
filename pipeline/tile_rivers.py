"""The rivers' middle lines as the built tiles have them (world_shape.py), near those tiles, for the open land of the
preview: it draws its rivers on a line of its own (preview/src/land/spec.js), and at a built tile's edge the two did not
meet (the Hindon 16 to 259 m, the Krishni 358 m, the Ganga 15 and 20 m apart): they ended there like ponds.  Writes preview/src/land/tile_rivers.js.
  python3 pipeline/tile_rivers.py          after a tile more is built (BUILT) or the rivers' data changed
  python3 pipeline/tile_rivers.py check    says whether the file is up to date"""
import json, math, os, sys
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import world_shape as WS
BUILT = ['t_08_09', 't_09_09', 't_08_10', 't_09_10', 't_07_08', 't_07_09', 't_08_08', 't_09_08']      # the tiles that are on the page (t_06_09 is not built: the Yamuna is nowhere on a tile, and stays as it is)
REACH_KM, HOLD_KM, TOL_KM = 0.75, 0.2, 0.0015                                   # written so far from a tile; on the tiles' line up to here; a point left out moves the line by no more
OUT = os.path.join(HERE, '..', 'preview', 'src', 'land', 'tile_rivers.js')

def off(x, y):
    """km from the nearest built tile (0: on one)"""
    return min(math.hypot(max(0, int(t[2:4]) - x, x - int(t[2:4]) - 1), max(0, int(t[5:7]) - y, y - int(t[5:7]) - 1)) for t in BUILT)

def thin(p):
    if len(p) < 3: return p
    (ax, ay), (bx, by) = p[0][:2], p[-1][:2]; L2 = (bx - ax) ** 2 + (by - ay) ** 2 or 1e-12; far, at = 0, 0
    for i, q in enumerate(p[1:-1], 1):
        t = max(0, min(1, ((q[0] - ax) * (bx - ax) + (q[1] - ay) * (by - ay)) / L2)); d = math.hypot(q[0] - ax - t * (bx - ax), q[1] - ay - t * (by - ay))
        if d > far: far, at = d, i
    return [p[0], p[-1]] if far < TOL_KM else thin(p[:at + 1])[:-1] + thin(p[at:])

def text():
    W = json.load(open(os.path.join(HERE, '..', 'game', 'world', 'regions.json'))); out = {}
    for rid, pts, ws in WS.river_lines(W):
        runs = [[]]
        for p, w in zip(pts, ws):
            if off(p[0], p[1]) <= REACH_KM: runs[-1].append((float(p[0]), float(p[1]), float(w)))
            elif runs[-1]: runs.append([])
        runs = [thin(r) for r in runs if any(off(p[0], p[1]) == 0 for p in r)]
        if runs: out[rid] = [[[round(x, 4), round(y, 4), round(w)] for x, y, w in r] for r in runs]
    s = '// Made by pipeline/tile_rivers.py, not by hand: the middle lines of the rivers as the built tiles have them, [x km, y km,\n// water m], up to %d m past those tiles.  spec.js lays the open land\'s rivers on them there.\n' % (REACH_KM * 1000)
    s += 'export const TILES = %s;\nexport const HOLD = %s, REACH = %s;          // km from a built tile: on its line up to HOLD, on the land\'s own from REACH\n' % (json.dumps(BUILT).replace('"', "'"), HOLD_KM, REACH_KM)
    return s + 'export const TILE_RIVERS = {\n' + ''.join('  %s: %s,\n' % (k, json.dumps(v, separators=(',', ':'))) for k, v in out.items()) + '};\n'

if __name__ == '__main__':
    s = text()
    if sys.argv[1:] == ['check']: ok = os.path.exists(OUT) and open(OUT).read() == s; print('up to date' if ok else 'FAIL tile_rivers.js is not what the rivers\' data gives: run pipeline/tile_rivers.py'); sys.exit(0 if ok else 1)
    open(OUT, 'w').write(s); print('written', len(s), 'bytes')
