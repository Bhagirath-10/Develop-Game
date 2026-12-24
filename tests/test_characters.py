"""Checks of the character roster and of the build plan (no Blender): the roster is valid, every character can be planned,
and characters.txt chooses at least one."""
import json, os, sys
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(REPO, 'pipeline'))
import char_build as CB, char_plan as CP
fails = []
def check(ok, msg):
    print(('ok    ' if ok else 'FAIL  ') + msg)
    if not ok: fails.append(msg)
path = os.environ.get('ROSTER') or os.path.join(REPO, 'game', 'characters', 'roster.json')
roster = json.load(open(path, encoding='utf-8')); chars = roster['characters']
ids = [c['id'] for c in chars]
check(len(ids) == len(set(ids)), 'roster: %d characters, ids unique' % len(ids))
import re
for c in chars:
    check(bool(re.match(r'^[a-z0-9_]{1,40}$', c['id'])), 'id %r: small letters, digits and _' % c['id'])
    try:
        p = CB.plan(c); ok = p['model'] in ('mb_male', 'mb_female') and 120 <= p['height'] <= 260 and all(0 < v < 1 for v in p['skin'])
        check(ok, '%s: plan %s, %s, %s, %.0f cm' % (c['id'], p['model'], p['body'], p['style'], p['height']))
    except Exception as e:
        check(False, '%s: plan failed: %s' % (c['id'], e))
# the ordinary people (bodies.json): the same build plan; what they wear and who they play
bodies = json.load(open(os.path.join(REPO, 'game', 'characters', 'bodies.json'), encoding='utf-8'))['bodies']
bid = [b['id'] for b in bodies]
check(len(set(bid)) == len(bid) and not set(bid) & set(ids) and all(re.match(r'^(b|town)_[a-z0-9_]+$', i) for i in bid), 'bodies: %d ordinary people, ids b_* and town_*, none a roster id' % len(bid))
for b in bodies:
    try: p = CB.plan(b); ok = p['model'] in ('mb_male', 'mb_female') and 110 <= p['height'] <= 200 and all(0 < v < 1 for v in p['skin']) and bool(re.compile(b.get('suits') or 'x')) and b['plays']
    except Exception as e: ok = False; p = {'body': e}
    check(ok, '%s: plan %s, plays %s' % (b['id'], p['body'], ', '.join(b['plays'])))
for sex in ('male', 'female'):
    for lo, hi, name in ((0, 15, 'child'), (15, 55, 'grown'), (55, 120, 'old')):
        check(any(b['sex'] == sex and lo <= b['age'] < hi for b in bodies), 'bodies: a %s %s' % (sex, name))
import cast_plan as CAST, page_build as PB
use = CAST.chars(); named = [i for i, u in use.items() if u['named']]
check(len(named) >= 100 and all(i in use for i in bid) and all(i in named for i in ('karna', 'krishna', 'draupadi', 'vidura', 'nakula', 'sahadeva')), 'cast_plan: %d named people and %d bodies ship' % (len(named), len(bid)))
T = CAST.pick_tiles(); check(all(t in T for t in ('t_08_08', 't_09_08', 't_08_09', 't_09_09', 't_07_09')) and len(T) <= 12, 'cast_plan: tiles %s' % ' '.join(T))
kk = [PB.key('char:' + i) for i in use]; check(len(set(kk)) == len(kk) and kk == [PB.key('char:' + i) for i in use], 'page_build: a key of his own for each of %d characters' % len(kk))
sys.argv = ['char_plan.py']
try: chosen = CP.pick(CP.request(), chars); check(len(chosen) >= 1, 'characters.txt chooses %d characters' % len(chosen))
except SystemExit as e: check(False, 'characters.txt: %s' % e)
# ---------------------------------------------------------------- outfit variety (pipeline/wardrobe.py outfit_plan, no Blender)
# Costumes differ by kingdom, station, age and wealth, stay the same for the same id, and the epic's fixed looks hold.
import wardrobe as WD
plans = {c['id']: WD.outfit_plan(c) for c in chars}
check(all(WD.outfit_plan(c) == plans[c['id']] for c in chars), 'outfit: plans are deterministic (same id -> same clothes)')
sigs = {c['id']: WD.outfit_signature(c) for c in chars}
n_sig = len(set(sigs.values()))
check(n_sig >= 0.9 * len(chars), 'outfit: %d distinct outfits for %d characters' % (n_sig, len(chars)))
women = [c for c in chars if c['sex'] == 'female' and WD.station(c) != 'widow']
def look(c):
    s_ = WD.outfit_style(c, CB.style_for(CB.plan(c), WD)[1]); return (s_.get('dhoti'), s_.get('blouse'))
wl = {look(c) for c in women}
check(len(wl) >= 0.85 * len(women), 'outfit: women: %d skirt/blouse colour pairs for %d women' % (len(wl), len(women)))
for key, need in (('blouse', 8), ('blouse_cut', 4), ('pattern', 4), ('utt_style', 3)):
    vals = {plans[c['id']].get(key) for c in women}
    check(len(vals) >= need, 'outfit: women: %d kinds of %s (need %d): %s' % (len(vals), key, need, ', '.join(sorted(map(str, vals)))))
nobles = [c for c in women if WD.station(c) in ('queen', 'princess')]
same = [(a['id'], b['id']) for i, a in enumerate(nobles) for b in nobles[i + 1:]
        if (plans[a['id']]['dhoti'], plans[a['id']]['blouse']) == (plans[b['id']]['dhoti'], plans[b['id']]['blouse'])]
check(not same, 'outfit: no two queens or princesses share skirt and blouse colours %s' % (same or ''))
men = [c for c in chars if c['sex'] == 'male']
def jsig(c):
    J = plans[c['id']]['jewels']; return (J['crown'], J['necklace'], J['armlet'], J['armlet_style'] if J['armlet'] else None, J['bracer'], J['earrings'], J['thread'], J['feather'])
mj = {jsig(c) for c in men}
check(len(mj) >= 0.4 * len(men), 'outfit: men: %d jewellery sets for %d men' % (len(mj), len(men)))
for st_, ok_metal in (('soldier', ('copper', 'cord', 'iron', 'silver', None)), ('suta', ('copper', 'cord', 'silver', None)),
                      ('nishada', ('cord', 'bone', 'bead', None))):
    grp = [c for c in men if WD.station(c) == st_]
    bad = [c['id'] for c in grp if plans[c['id']]['jewels']['armlet'] not in ok_metal or plans[c['id']]['jewels']['crown']]
    check(grp and not bad, 'outfit: %d %s: no gold armlets, no crowns %s' % (len(grp), st_, bad or ''))
kings = [c for c in men if WD.station(c) == 'king']
ck = [plans[c['id']]['jewels']['crown'] for c in kings if c.get('head') == 'crown']
check(ck and all(k in WD.CROWN_KINDS for k in ck), 'outfit: %d crowned kings wear a crown or a crested turban' % len(ck))
check(len(set(ck)) >= 3 and max(ck.count(k) for k in set(ck)) <= 0.6 * len(ck),
      'outfit: kings\' crowns vary in shape: %s' % ', '.join('%s %d' % (k, ck.count(k)) for k in sorted(set(ck))))
check(all(plans[c['id']]['jewels']['crown'] == 'mukuta' for c in chars if c['id'] in ('krishna', 'duryodhana')), 'outfit: Krishna and Duryodhana keep the mukuta')
vl = [c['id'] for c in chars if plans[c['id']].get('veil')]
check(vl and all(c.get('sex') == 'female' and WD.station(c) in WD.VEIL for c in chars if c['id'] in vl), 'outfit: %d women veil the head (married and elder women only)' % len(vl))
check(plans['gandhari'].get('veil') and plans['gandhari']['jewels']['crown'] is None, 'outfit: Gandhari: veil over the head, the blindfold still in sight')
gold_arm = sum(plans[c['id']]['jewels']['armlet'] == 'gold' for c in men)
check(gold_arm <= 0.5 * len(men), 'outfit: gold armlets on %d of %d men (not everyone)' % (gold_arm, len(men)))
br = [c['id'] for c in men if WD.station(c) == 'brahmin' and not plans[c['id']]['jewels']['thread']]
check(not br, 'outfit: every brahmin wears the sacred thread %s' % (br or ''))
wid = [c['id'] for c in chars if WD.station(c) == 'widow' and (any(v for k, v in plans[c['id']]['jewels'].items() if k not in ('armlet_style', 'bangle_n', 'feather_n'))
       or WD.outfit_style(c, c.get('style_spec') or {}).get('dhoti', (1, 1, 1))[0] < 0.6)]
check(not wid, 'outfit: widows wear white and no ornaments %s' % (wid or ''))
asc = [c['id'] for c in chars if WD.station(c) == 'ascetic' and any(plans[c['id']]['jewels'].get(k) in WD.METALS for k in ('armlet', 'neck_metal', 'bracer', 'bangles'))]
check(not asc, 'outfit: ascetics wear no metal %s' % (asc or ''))
R_ = {c['id']: c for c in chars}
def st_of(i): return WD.outfit_style(R_[i], CB.style_for(CB.plan(R_[i]), WD)[1])
try:
    try: import bpy, bmesh, mathutils                          # Blender's python: the real modules
    except ImportError:                                       # plain python: stand-ins (only the pure colour functions are used)
        import types as _t
        for _m in ('bpy', 'bmesh', 'mathutils'): sys.modules[_m] = _t.ModuleType(_m)
        sys.modules['mathutils'].Vector = None
    import lib_outfit as LO
    for _m in ('bpy', 'bmesh', 'mathutils'):
        if isinstance(sys.modules.get(_m), type(sys)) and not hasattr(sys.modules[_m], '__file__'): del sys.modules[_m]
except Exception as e: LO = None; print('lib_outfit not importable without Blender:', e)
if LO is not None and hasattr(LO, 'dye'):
    # cloth colours for the AgX renders: saturated dyes deeper, whites and creams as they are; hem bands that read
    sat = LO.dye(WD.C['saffron']); wh = LO.dye(WD.C['white'])
    check(sat[0] < WD.C['saffron'][0] and sat[1] / sat[0] <= WD.C['saffron'][1] / WD.C['saffron'][0] + 1e-6 and
          max(abs(a - b) for a, b in zip(wh, WD.C['white'])) < 0.02, 'outfit: dye(): saffron deeper, white unchanged')
    bc = LO.band_contrast(WD.C['earth'], WD.C['brown'])
    check(abs(LO._lum_g(bc) - LO._lum_g(WD.C['brown'])) >= 0.15, 'outfit: a hem band close to its cloth is pushed apart (reads from afar)')
    check(LO.STRIPES['freq'] * 0.17 / LO.STRIPES['width'] < 1.0 and LO.STRIPES['width'] / LO.STRIPES['freq'] * 0.17 >= 0.025,
          'outfit: woven stripes at least 2.5 cm wide (they read at 5-10 m)')
k_ = st_of('krishna'); check(k_['dhoti'][0] > 0.4 and k_['dhoti'][2] < 0.1 and k_['jewels']['feather'] == 'peacock', 'outfit: Krishna: yellow pitambara and a peacock feather')
b_ = st_of('balarama'); check(b_['dhoti'][2] > 3 * b_['dhoti'][0], 'outfit: Balarama: blue cloth')
ka = st_of('karna'); check(ka['jewels']['kavacha'] and ka['jewels']['earrings'] == 'kundala', 'outfit: Karna: kavacha and kundala')
bh = st_of('bhishma'); check(min(bh['dhoti']) > 0.6 and not bh['jewels']['crown'], 'outfit: Bhishma: white, no crown')
# ---------------------------------------------------------------- animation set (pipeline/anim.py)
# 1. the movement model itself, on the rest skeletons in pipeline/anim_skeleton.json (needs numpy, no Blender)
# 2. every built character .glb found in pipeline/out/chars (or CHAR_GLB=<file>[,<file>]): the clips are in it, loops
#    close without a jump, and on walk / run the planted foot does not slide when the character moves at the clip speed
SLIDE_MAX, SLIDE_MEAN = 0.12, 0.03          # m/s of a foot point that touches the ground
try:
    import numpy as np
except ImportError:
    np = None
    print('skip  animation checks: numpy is not installed')

def foot_slide(points, speed, dt, fwd, up, ground=None, tol=0.001):
    """points: {name: (frames, 3) world positions of a heel or ball, in place}.  The character moves at `speed` along
    fwd; a point touching the ground (within tol of the lowest) in two frames in a row should not move.  -> (max, mean, n)"""
    sl = []
    for P in points.values():
        h = P @ up; g = h.min() if ground is None else ground
        W = P + np.outer(np.arange(len(P)) * dt * speed, fwd)
        for i in range(len(P) - 1):
            if h[i] < g + tol and h[i + 1] < g + tol:
                d = (W[i + 1] - W[i]) / dt; d = d - (d @ up) * up; sl.append(float(np.linalg.norm(d)))
    return (max(sl), float(np.mean(sl)), len(sl)) if sl else (0.0, 0.0, 0)

if np is not None:
    import anim as A
    SK = json.load(open(os.path.join(REPO, 'pipeline', 'anim_skeleton.json')))
    cad = {}
    for sex in ('male', 'female'):
        S = SK[sex]; female = sex == 'female'
        sk = A.Skeleton({n: np.array(m) for n, m in S['rest'].items()}, S['parent'], sole=S['sole'], heel=S['heel'])
        tab = A.clip_table(female)
        check(set(tab) == set(A.CLIP_ORDER), 'anim %s: %d clips: %s' % (sex, len(tab), ', '.join(A.CLIP_ORDER)))
        for name in A.CLIP_ORDER:
            poses, meta = A.sample_clip(sk, name, female, S['scale'])
            bones = A.animated_bones(sk)
            if meta['loop']:
                gap = max(float(np.abs(poses[0].D(b) - poses[-1].D(b)).max()) for b in bones)
                check(gap < 1e-6, 'anim %s %s: loop closes (largest jump %.2g)' % (sex, name, gap))
            if name in A.LOCO:
                pts = {}
                for s in 'LR':
                    for k, p in (('heel', sk.heel[s]), ('ball', sk.ball[s])):
                        pts[k + s] = np.array([P.pt('DEF-foot.' + s, p) for P in poses]) * S['scale']
                mx, mean, n = foot_slide(pts, meta['speed'], 1.0 / A.FPS, np.array([0, -1.0, 0]), np.array([0, 0, 1.0]), ground=sk.sole * S['scale'])
                check(n >= 4 and mx < SLIDE_MAX and mean < SLIDE_MEAN, 'anim %s %s: %.2f m/s, planted feet slide max %.3f mean %.4f m/s (%d samples)'
                      % (sex, name, meta['speed'], mx, mean, n))
                L = sk.L1['L'] + sk.L2['L']
                worst = max(float(np.linalg.norm(P.pt('DEF-shin.L.001', sk.ankle['L']) - P.pt('DEF-spine', sk.hip['L']))) for P in poses) / L
                check(worst <= 0.9999, 'anim %s %s: legs reach the feet (longest %.3f of leg length)' % (sex, name, worst))
                cad[(sex, name)] = (meta['frames'] / A.FPS, A.GAITS[meta['gait']]['track'])
    ok = cad[('female', 'walk')][0] < cad[('male', 'walk')][0] and cad[('female', 'walk')][1] < cad[('male', 'walk')][1]
    check(ok, 'anim: women walk with a quicker cycle (%.2f s vs %.2f s) and narrower track' % (cad[('female', 'walk')][0], cad[('male', 'walk')][0]))

def read_glb(path):
    import struct
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n])
    p = 20 + n; blen = struct.unpack('<I', b[p:p + 4])[0]; BIN = b[p + 8:p + 8 + blen]
    def acc(i):
        a = J['accessors'][i]; bv = J['bufferViews'][a['bufferView']]; k = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); st = bv.get('byteStride', 4 * k)
        raw = np.frombuffer(BIN, np.uint8, count=st * (a['count'] - 1) + 4 * k, offset=off)
        return np.array([np.frombuffer(raw[j * st:j * st + 4 * k].tobytes(), np.float32) for j in range(a['count'])]).reshape(a['count'], k)
    return J, acc

def trs(t, r, s):
    x, y, z, w = r
    R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                  [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                  [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    M = np.eye(4); M[:3, :3] = R * np.asarray(s); M[:3, 3] = t; return M

def check_glb(path):
    J, acc = read_glb(path); cid = os.path.basename(path)[:-4]
    anims = {a['name']: a for a in J.get('animations', [])}
    if not anims:
        print('skip  %s: no animations (built before the animation set, or with ANIM=0)' % cid); return
    ex = J['scenes'][J.get('scene', 0)].get('extras', {}); clips = ex.get('rathayuga_clips', {}); info = ex.get('rathayuga_anim', {})
    missing = [c for c in A.CLIP_ORDER if c not in anims or c not in clips]
    check(not missing, '%s.glb: all %d clips present%s' % (cid, len(A.CLIP_ORDER), ' (missing %s)' % ', '.join(missing) if missing else ''))
    for c, lo, hi in (('walk', 1.1, 1.6), ('run', 3.5, 5.5), ('sprint', 5.5, 9.0), ('idle', 0, 0)):
        if c in clips: check(lo <= clips[c]['speed'] <= hi, '%s.glb: %s speed %.2f m/s within %.1f..%.1f' % (cid, c, clips[c]['speed'], lo, hi))
    nodes = J['nodes']; parent = {}
    for i, nd in enumerate(nodes):
        for c in nd.get('children', []): parent[c] = i
    rest = [(np.array(nd.get('translation', [0, 0, 0])), np.array(nd.get('rotation', [0, 0, 0, 1])), np.array(nd.get('scale', [1, 1, 1]))) for nd in nodes]
    byname = {nd.get('name'): i for i, nd in enumerate(nodes)}
    def world(i, pose):
        M = np.eye(4)
        while i is not None:
            t, r, s = pose.get(i, rest[i]); M = trs(t, r, s) @ M; i = parent.get(i)
        return M
    for name in A.CLIP_ORDER:
        a = anims.get(name)
        if a is None: continue
        ch = []
        for c in a['channels']:
            sm = a['samplers'][c['sampler']]
            ch.append((c['target']['node'], c['target']['path'], acc(sm['input'])[:, 0], acc(sm['output'])))
        loop = clips.get(name, {}).get('loop')
        if loop:
            worst = 0.0
            for node, path, T, V in ch:
                if len(V) < 4: continue
                a0, a1 = V[0], V[-1]
                if path == 'rotation' and float(a0 @ a1) < 0: a1 = -a1
                jump = float(np.abs(a0 - a1).max())
                inner = float(np.abs(np.diff(V, 2, axis=0)).max()) if len(V) > 3 else 0.0
                seam2 = float(np.abs((V[1] - V[0]) - (V[-1] - V[-2])).max()) if path != 'rotation' or float(V[1] @ V[-1]) >= 0 else 0.0
                worst = max(worst, jump, max(0.0, seam2 - 3 * inner - 2e-4))
            check(worst < 2e-3, '%s.glb %s: loop seam continuous (worst %.4f)' % (cid, name, worst))
        if name in ('walk', 'run') and info.get('feet') and clips.get(name, {}).get('speed'):
            T = max((c[2] for c in ch), key=len); pts = {}
            rest_w = {s: world(byname['DEF-foot.' + s], {}) for s in 'LR'}
            frames = []
            for k in range(len(T)):
                pose = {}
                for node, path, TT, V in ch:
                    t0, r0, s0 = pose.get(node, rest[node]); v = V[min(k, len(V) - 1)]
                    pose[node] = (v, r0, s0) if path == 'translation' else (t0, v, s0) if path == 'rotation' else (t0, r0, v)
                frames.append(pose)
            for s in 'LR':
                Wf = [world(byname['DEF-foot.' + s], pz) @ np.linalg.inv(rest_w[s]) for pz in frames]
                for k in ('heel', 'ball'):
                    p = np.r_[info['feet']['%s_%s' % (k, s)], 1.0]
                    pts[k + s] = np.array([(M @ p)[:3] for M in Wf])
            dt = float(T[1] - T[0]) if len(T) > 1 else 1 / 30
            mx, mean, n = foot_slide(pts, clips[name]['speed'], dt, np.array([0, 0, 1.0]), np.array([0, 1.0, 0]))
            check(n >= 4 and mx < SLIDE_MAX and mean < SLIDE_MEAN, '%s.glb %s: planted feet slide max %.3f mean %.4f m/s at %.2f m/s (%d samples)'
                  % (cid, name, mx, mean, clips[name]['speed'], n))

if np is not None:
    glbs = [g for g in (os.environ.get('CHAR_GLB') or '').split(',') if g]
    if not glbs:
        d = os.path.join(REPO, 'pipeline', 'out', 'chars')
        glbs = sorted(os.path.join(d, c, c + '.glb') for c in (os.listdir(d) if os.path.isdir(d) else []) if os.path.exists(os.path.join(d, c, c + '.glb')))
    if not glbs: print('skip  .glb animation checks: no built character (pipeline/out/chars/<id>/<id>.glb)')
    for g in glbs:
        try: check_glb(g)
        except Exception as e: check(False, '%s: animation check failed: %s' % (g, e))

print('\n%d checks failed' % len(fails) if fails else '\nall checks passed')
sys.exit(1 if fails else 0)
