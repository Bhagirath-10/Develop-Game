"""Village and town animals: zebu cow, bullock and calf, goat, village dog, hen and horse, made here from nothing (no
downloads, no scans), skinned to a small skeleton and animated by procedural clips.  Run with Blender as a module:

    /home/user/bl/venv/bin/python pipeline/animals.py              all animals
    /home/user/bl/venv/bin/python pipeline/animals.py cow dog      only these

What it makes (pipeline/out/animals/):
  <id>.glb        armature '<id>_skeleton' with two skinned meshes '<id>_LOD0' and '<id>_LOD1' (one material: baked base
                  colour, normal map and metallic-roughness textures) and one glTF animation per clip; the clip facts
                  (frames, seconds, loop, speed in m/s) are in each animation's extras and in the scene extras
                  'rathayuga_animal'.
  catalogue.json  every animal: id, roster id (game/characters/roster.json), size, LOD triangles, bones, clips.

Clips, all at 30 frames a second and in place (the game moves the animal at the clip's speed; the feet stand still on
the ground in a walk at that speed):
    idle    loop 8 s: breathing, a slow look round, ear flicks, tail swish, weight shift
    walk    loop, one stride: four-beat lateral walk (hind, fore, other hind, other fore) for the four-legged ones, the
            hen steps left-right with the head held still and thrust forward
    trot    loop (horse, dog, goat): diagonal pairs, a short flight
    graze   loop 6 s (cattle, horse, goat): muzzle at the ground, cropping tugs, a slow sweep, chewing
    sniff   loop 5 s (dog): nose along the ground, side to side
    peck    loop 3 s (hen): three quick pecks, look up

How an animal is made: the torso, neck, head, legs and tail are lofted along their side-view profile (cross-sections
from the species tables below), muscle masses (haunch, shoulder, hump, dewlap, udder) are added as ellipsoids, and the
whole is joined by a voxel remesh into one closed skin, smoothed, and decimated to the game budget.  Thin parts (ears,
horns, eyes, hooves' tufts, mane, hen's comb, wattles and tail feathers) stay separate pieces on the same mesh.  The
coat is a procedural material (colour masks by body region, hair-direction streaks) baked into the textures, with the
normal map baked from the smooth dense skin onto the game mesh.  Weights come from the distance to each bone,
scaled by the flesh round that bone, and kept to one side for the legs.

Axes as for the props: Blender z up, the animal's head towards -Y (glTF +Z), origin on the ground under the middle of
the body.  The skeleton's leg, spine, neck, head and tail bones have their x axis along the animal's left-right axis, so
a pitch is a turn about the bone's x axis.

SPEC is plain data (no Blender needed); tests/test_life.py reads it."""
import json, math, os, sys, time
ROOT = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(ROOT)
OUT = os.environ.get('ANIMALS_OUT') or os.path.join(ROOT, 'out', 'animals')
FPS = 30
try:
    import bpy, mathutils
except ImportError:
    bpy = mathutils = None
import numpy as np

SPEC = {
    'cow':     dict(roster='cow', name='Zebu cow (Hariana type, white-grey)', tris=6000, tex=1024, voxel=0.011, clips=['idle', 'walk', 'graze'], walk=(1.05, 1.25), zones=['courtyard', 'house_front', 'village', 'field_edge', 'river_bank', 'well_square', 'market_street']),
    'bullock': dict(roster='ox_draught', name='Zebu bullock (draught ox, Kankrej type)', tris=6500, tex=1024, voxel=0.012, clips=['idle', 'walk', 'graze'], walk=(1.0, 1.35), zones=['house_front', 'gate', 'field_edge', 'market_street', 'village', 'courtyard']),
    'calf':    dict(roster='cow', name='Zebu calf', tris=4000, tex=512, voxel=0.008, clips=['idle', 'walk', 'graze'], walk=(0.9, 0.9), zones=['courtyard', 'village', 'field_edge', 'river_bank', 'market_street']),
    'goat':    dict(roster='goat', name='Goat (Indian, long ears)', tris=4000, tex=512, voxel=0.007, clips=['idle', 'walk', 'trot', 'graze'], walk=(0.9, 0.8), trot=(2.0, 0.5), zones=['courtyard', 'village', 'field_edge', 'house_front']),
    'dog':     dict(roster='dog_village', name='Village dog (Indian pariah type)', tris=4000, tex=512, voxel=0.006, clips=['idle', 'walk', 'trot', 'sniff'], walk=(1.2, 0.75), trot=(2.6, 0.44), zones=['house_front', 'market_street', 'village', 'gate', 'well_square', 'field_edge']),
    'chicken': dict(roster='junglefowl', name='Village hen (red junglefowl type)', tris=1800, tex=512, voxel=0.0035, clips=['idle', 'walk', 'peck'], walk=(0.45, 0.5), zones=['courtyard', 'village', 'house_front']),
    'horse':   dict(roster='horse_riding', name='Horse (bay, riding / chariot)', tris=7000, tex=1024, voxel=0.012, clips=['idle', 'walk', 'trot', 'graze'], walk=(1.6, 1.1), trot=(3.6, 0.72), zones=['gate', 'school_of_arms', 'market_street']),
}

# ================================================================ body tables (metres; f = forward, z = up, x = left)
# torso: (f, top z, bottom z, half width); neck/head: (f, z, half width, half height); legs: joints top->ground with flesh
# radius; ell: extra masses (x, f, z), (rx, rf, rz), mirror on both sides when x != 0.
def zebu(k=1.0, hump=1.0, horns='cow', udder=True, calf=False, neck=1.0):
    s = k
    T = [(-0.83, 1.16, 1.04, 0.06), (-0.79, 1.24, 0.90, 0.15), (-0.70, 1.29, 0.78, 0.22), (-0.55, 1.31, 0.69, 0.255), (-0.34, 1.28, 0.61, 0.285), (-0.10, 1.26, 0.57, 0.30),
         (0.14, 1.27, 0.59, 0.285), (0.34, 1.30, 0.62, 0.24), (0.52, 1.24, 0.66, 0.19), (0.66, 1.10, 0.72, 0.13), (0.74, 0.98, 0.80, 0.06)]
    N = [(0.46, 1.06, 0.17 * neck, 0.29 * neck), (0.66, 1.08, 0.14 * neck, 0.22 * neck), (0.86, 1.13, 0.11 * neck, 0.16 * neck), (1.0, 1.16, 0.09, 0.13)]
    H = [(0.96, 1.22, 0.10, 0.10), (1.06, 1.16, 0.115, 0.115), (1.16, 1.06, 0.095, 0.10), (1.25, 0.96, 0.075, 0.085), (1.33, 0.88, 0.08, 0.08), (1.39, 0.82, 0.07, 0.06), (1.41, 0.80, 0.04, 0.035)]
    F = dict(x=0.15, pts=[(0.42, 1.18), (0.60, 0.98), (0.46, 0.68), (0.48, 0.37), (0.49, 0.13), (0.52, 0.05), (0.56, 0.0)],
             r=[0.06, 0.10, 0.08, 0.058, 0.04, 0.046, 0.05])
    Hd = dict(x=0.15, pts=[(-0.56, 1.0), (-0.36, 0.70), (-0.64, 0.46), (-0.60, 0.13), (-0.56, 0.05), (-0.51, 0.0)],
              r=[0.10, 0.095, 0.058, 0.04, 0.046, 0.05])
    E = [((0.16, -0.62, 0.95), (0.13, 0.22, 0.24)), ((0.16, 0.52, 0.92), (0.11, 0.16, 0.22)), ((0.0, 0.36, 1.31 + 0.02 * hump), (0.12 * hump ** 0.5, 0.15 * hump ** 0.5, 0.13 * hump)),
         ((0.0, 0.72, 0.78), (0.035, 0.26, 0.16)), ((0.0, 0.88, 0.92), (0.03, 0.16, 0.12))]
    if udder: E += [((0.0, -0.44, 0.63), (0.12, 0.15, 0.09)), ((0.05, -0.40, 0.55), (0.018, 0.018, 0.04)), ((0.05, -0.50, 0.55), (0.018, 0.018, 0.04))]
    D = dict(torso=T, neck=N, head=H, front=F, hind=Hd, ell=E,
             tail=[(-0.79, 1.21, 0.04), (-0.84, 1.05, 0.03), (-0.86, 0.80, 0.022), (-0.86, 0.55, 0.016), (-0.86, 0.42, 0.014)], tuft=(0.05, 0.15),
             ears=dict(root=(0.10, 1.06, 1.17), tip=(0.23, 1.10, 0.99), w=0.07, droop=0.3),
             eyes=dict(pos=(0.105, 1.13, 1.11), r=0.022),
             horns=None, nose=(1.41, 0.81), muzzle=(1.38, 0.84), poll=(1.0, 1.22))
    if horns == 'cow': D['horns'] = dict(root=(0.07, 1.01, 1.25), pts=[(0.0, 0.0, 0.0), (0.05, -0.01, 0.06), (0.08, 0.0, 0.13), (0.07, 0.03, 0.19)], r=(0.03, 0.008))
    if horns == 'bullock': D['horns'] = dict(root=(0.07, 1.0, 1.25), pts=[(0.0, 0.0, 0.0), (0.08, 0.0, 0.07), (0.14, -0.02, 0.17), (0.15, -0.0, 0.28), (0.11, 0.06, 0.37)], r=(0.042, 0.01))
    if calf:                                                                          # big head, long legs, small body
        D['head'] = [(f * 0.98, z, w * 1.12, h * 1.12) for f, z, w, h in H]
        D['ears']['w'] = 0.085; D['eyes']['r'] = 0.026
    return scale_table(D, s)

def horse():
    T = [(-0.86, 1.36, 1.14, 0.12), (-0.78, 1.42, 0.92, 0.21), (-0.58, 1.44, 0.80, 0.26), (-0.34, 1.40, 0.76, 0.27), (-0.06, 1.39, 0.74, 0.275),
         (0.18, 1.42, 0.76, 0.26), (0.38, 1.47, 0.80, 0.22), (0.56, 1.40, 0.86, 0.18), (0.70, 1.24, 0.94, 0.13), (0.78, 1.12, 1.02, 0.06)]
    N = [(0.50, 1.36, 0.14, 0.24), (0.66, 1.50, 0.11, 0.20), (0.82, 1.68, 0.09, 0.16), (0.94, 1.82, 0.075, 0.12)]
    H = [(0.92, 1.88, 0.085, 0.10), (1.00, 1.80, 0.10, 0.12), (1.08, 1.68, 0.08, 0.11), (1.16, 1.54, 0.065, 0.09), (1.23, 1.42, 0.06, 0.075), (1.28, 1.34, 0.06, 0.065), (1.30, 1.30, 0.035, 0.035)]
    F = dict(x=0.14, pts=[(0.43, 1.24), (0.64, 1.06), (0.50, 0.82), (0.52, 0.48), (0.53, 0.16), (0.58, 0.07), (0.62, 0.0)], r=[0.06, 0.10, 0.08, 0.05, 0.036, 0.042, 0.06])
    Hd = dict(x=0.135, pts=[(-0.58, 1.12), (-0.36, 0.84), (-0.66, 0.56), (-0.62, 0.16), (-0.57, 0.07), (-0.52, 0.0)], r=[0.11, 0.10, 0.055, 0.036, 0.042, 0.06])
    E = [((0.16, -0.64, 1.1), (0.13, 0.24, 0.26)), ((0.16, 0.54, 1.05), (0.1, 0.16, 0.22)), ((0.0, -0.84, 1.28), (0.12, 0.08, 0.1))]
    return dict(torso=T, neck=N, head=H, front=F, hind=Hd, ell=E,
                tail=[(-0.86, 1.32, 0.045), (-0.94, 1.20, 0.035), (-0.97, 1.05, 0.03)], tuft=None,
                ears=dict(root=(0.05, 0.93, 1.95), tip=(0.07, 0.95, 2.09), w=0.035, droop=0.0),
                eyes=dict(pos=(0.085, 1.02, 1.84), r=0.024), horns=None, nose=(1.30, 1.31), muzzle=(1.27, 1.36), poll=(0.92, 1.9),
                mane=[(0.40, 1.50), (0.6, 1.66), (0.78, 1.86), (0.93, 1.97)], horsetail=[(-0.93, 1.25), (-1.02, 1.0), (-1.02, 0.7), (-0.98, 0.45)])

def goat():
    T = [(-0.40, 0.66, 0.52, 0.06), (-0.36, 0.70, 0.44, 0.11), (-0.26, 0.71, 0.38, 0.14), (-0.10, 0.70, 0.35, 0.16), (0.08, 0.71, 0.36, 0.155),
         (0.22, 0.73, 0.38, 0.13), (0.32, 0.70, 0.42, 0.10), (0.38, 0.62, 0.47, 0.06)]
    N = [(0.26, 0.68, 0.07, 0.11), (0.36, 0.78, 0.055, 0.08), (0.44, 0.88, 0.045, 0.06)]
    H = [(0.42, 0.93, 0.05, 0.055), (0.48, 0.91, 0.055, 0.06), (0.55, 0.86, 0.045, 0.05), (0.61, 0.82, 0.035, 0.04), (0.64, 0.80, 0.025, 0.025)]
    F = dict(x=0.07, pts=[(0.22, 0.64), (0.30, 0.52), (0.24, 0.40), (0.25, 0.20), (0.26, 0.07), (0.28, 0.025), (0.30, 0.0)], r=[0.03, 0.045, 0.035, 0.022, 0.017, 0.019, 0.02])
    Hd = dict(x=0.07, pts=[(-0.28, 0.56), (-0.18, 0.40), (-0.32, 0.25), (-0.30, 0.07), (-0.28, 0.025), (-0.255, 0.0)], r=[0.05, 0.05, 0.028, 0.017, 0.019, 0.02])
    E = [((0.08, -0.30, 0.52), (0.065, 0.11, 0.12)), ((0.08, 0.26, 0.52), (0.05, 0.08, 0.1))]
    return dict(torso=T, neck=N, head=H, front=F, hind=Hd, ell=E,
                tail=[(-0.39, 0.66, 0.018), (-0.43, 0.72, 0.014), (-0.44, 0.78, 0.008)], tuft=None,
                ears=dict(root=(0.045, 0.47, 0.93), tip=(0.17, 0.48, 0.82), w=0.04, droop=0.5),
                eyes=dict(pos=(0.047, 0.5, 0.925), r=0.012), nose=(0.64, 0.80), muzzle=(0.62, 0.82), poll=(0.44, 0.96),
                horns=dict(root=(0.025, 0.44, 0.97), pts=[(0.0, 0.0, 0.0), (0.012, -0.02, 0.05), (0.02, -0.07, 0.09), (0.025, -0.13, 0.1)], r=(0.014, 0.003)),
                beard=(0.58, 0.77))

def dog():
    T = [(-0.32, 0.50, 0.40, 0.055), (-0.28, 0.54, 0.34, 0.09), (-0.18, 0.54, 0.31, 0.105), (-0.02, 0.53, 0.33, 0.10), (0.10, 0.55, 0.30, 0.11),
         (0.22, 0.57, 0.30, 0.11), (0.30, 0.54, 0.33, 0.09), (0.36, 0.48, 0.37, 0.05)]
    N = [(0.24, 0.55, 0.065, 0.09), (0.32, 0.63, 0.055, 0.07), (0.38, 0.70, 0.05, 0.06)]
    H = [(0.34, 0.74, 0.055, 0.05), (0.40, 0.74, 0.06, 0.055), (0.46, 0.71, 0.045, 0.045), (0.52, 0.68, 0.028, 0.03), (0.56, 0.665, 0.022, 0.022), (0.575, 0.66, 0.012, 0.012)]
    F = dict(x=0.055, pts=[(0.20, 0.50), (0.28, 0.40), (0.22, 0.30), (0.24, 0.07), (0.255, 0.03), (0.27, 0.01), (0.30, 0.0)], r=[0.028, 0.04, 0.03, 0.018, 0.018, 0.022, 0.02])
    Hd = dict(x=0.052, pts=[(-0.24, 0.44), (-0.15, 0.32), (-0.27, 0.16), (-0.25, 0.03), (-0.235, 0.01), (-0.21, 0.0)], r=[0.045, 0.045, 0.025, 0.018, 0.022, 0.02])
    E = [((0.06, -0.24, 0.42), (0.05, 0.10, 0.10)), ((0.06, 0.24, 0.42), (0.045, 0.07, 0.09)), ((0.0, 0.30, 0.38), (0.05, 0.06, 0.06))]
    return dict(torso=T, neck=N, head=H, front=F, hind=Hd, ell=E,
                tail=[(-0.31, 0.50, 0.025), (-0.37, 0.58, 0.022), (-0.36, 0.68, 0.02), (-0.29, 0.71, 0.017), (-0.24, 0.66, 0.012)], tuft=None,
                ears=dict(root=(0.035, 0.37, 0.78), tip=(0.05, 0.38, 0.86), w=0.032, droop=0.0, upright=True),
                eyes=dict(pos=(0.04, 0.455, 0.745), r=0.01), horns=None, nose=(0.575, 0.66), muzzle=(0.55, 0.67), poll=(0.36, 0.79))

def scale_table(D, s):
    if s == 1.0: return D
    def sc(v): return tuple(c * s for c in v) if isinstance(v, (tuple, list)) else v * s
    out = dict(D)
    for k in ('torso', 'neck', 'head', 'tail'): out[k] = [sc(p) for p in D[k]]
    for k in ('front', 'hind'): out[k] = dict(x=D[k]['x'] * s, pts=[sc(p) for p in D[k]['pts']], r=[r * s for r in D[k]['r']])
    out['ell'] = [(sc(a), sc(b)) for a, b in D['ell']]
    out['ears'] = dict(D['ears'], root=sc(D['ears']['root']), tip=sc(D['ears']['tip']), w=D['ears']['w'] * s)
    out['eyes'] = dict(pos=sc(D['eyes']['pos']), r=D['eyes']['r'] * s)
    if D.get('horns'): out['horns'] = dict(root=sc(D['horns']['root']), pts=[sc(p) for p in D['horns']['pts']], r=sc(D['horns']['r']))
    for k in ('nose', 'muzzle', 'poll', 'tuft'):
        if D.get(k): out[k] = sc(D[k])
    return out

def table(aid):
    if aid == 'cow': return zebu(1.0, hump=0.8, horns='cow')
    if aid == 'bullock':
        D = zebu(1.1, hump=1.7, horns='bullock', udder=False, neck=1.15); return D
    if aid == 'calf':
        D = zebu(0.6, hump=0.4, horns=None, udder=False, calf=True)
        for leg in ('front', 'hind'):                                                # calves stand tall on long legs
            D[leg]['pts'] = [(f, z * 1.0) for f, z in D[leg]['pts']]
        return D
    return {'horse': horse, 'goat': goat, 'dog': dog}[aid]()

# coat colours (linear): base, second (shading / patches), belly, dark points (muzzle, hooves, tail), hoof
COATS = {
    'cow':     dict(base=(0.40, 0.385, 0.355), second=(0.15, 0.145, 0.14), belly=(0.48, 0.47, 0.44), points=(0.04, 0.036, 0.035), hoof=(0.04, 0.035, 0.03), horn=(0.12, 0.11, 0.1), shade='forequarters'),
    'bullock': dict(base=(0.38, 0.37, 0.345), second=(0.09, 0.09, 0.088), belly=(0.46, 0.45, 0.42), points=(0.035, 0.033, 0.033), hoof=(0.035, 0.03, 0.028), horn=(0.10, 0.09, 0.08), shade='forequarters'),
    'calf':    dict(base=(0.36, 0.17, 0.07), second=(0.24, 0.10, 0.04), belly=(0.50, 0.34, 0.20), points=(0.06, 0.04, 0.03), hoof=(0.05, 0.04, 0.035), horn=(0.1, 0.1, 0.1), shade='back'),
    'goat':    dict(base=(0.035, 0.03, 0.028), second=(0.20, 0.10, 0.045), belly=(0.07, 0.05, 0.04), points=(0.02, 0.018, 0.017), hoof=(0.03, 0.028, 0.025), horn=(0.14, 0.13, 0.11), shade='legs_tan'),
    'dog':     dict(base=(0.40, 0.21, 0.08), second=(0.22, 0.11, 0.045), belly=(0.62, 0.55, 0.45), points=(0.02, 0.016, 0.014), hoof=(0.12, 0.10, 0.08), horn=(0.1, 0.1, 0.1), shade='saddle'),
    'horse':   dict(base=(0.22, 0.075, 0.03), second=(0.12, 0.04, 0.018), belly=(0.26, 0.10, 0.045), points=(0.015, 0.012, 0.011), hoof=(0.04, 0.035, 0.03), horn=(0.1, 0.1, 0.1), shade='bay'),
    'chicken': dict(base=(0.30, 0.12, 0.04), second=(0.10, 0.04, 0.015), belly=(0.24, 0.13, 0.06), points=(0.55, 0.32, 0.06), hoof=(0.5, 0.32, 0.08), horn=(0.4, 0.02, 0.02), shade='hen'),
}

# ================================================================ geometry
def loft(stations, n=16, cap0=True, cap1=True, e=0.85, belly=0.88):
    """stations: [(centre (x, y, z), axes (side, up) unit vectors, half width, half height top, half height bottom)] ->
    (verts, faces) of a closed tube with superelliptic sections (flatter back, rounder belly)."""
    V, F = [], []
    for c, sx, sz, w, ht, hb in stations:
        for j in range(n):
            a = 2 * math.pi * j / n; ca, sa = math.cos(a), math.sin(a)
            eb = e if sa >= 0 else min(1.0, e + 0.15)                                  # rounder underneath
            ex = math.copysign(abs(ca) ** eb, ca); ez = math.copysign(abs(sa) ** eb, sa)
            h = ht if sa >= 0 else hb; ww = w if sa >= 0 else w * (belly + (1 - belly) * (1 - abs(sa)))
            V.append(tuple(c[i] + sx[i] * ww * ex + sz[i] * h * ez for i in range(3)))
    m = len(stations)
    for i in range(m - 1):
        for j in range(n): F.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    if cap0:
        ci = len(V); V.append(tuple(np.mean([V[j] for j in range(n)], axis=0))); F += [(ci, (j + 1) % n, j) for j in range(n)]
    if cap1:
        ci = len(V); b = (m - 1) * n; V.append(tuple(np.mean([V[b + j] for j in range(n)], axis=0))); F += [(ci, b + j, b + (j + 1) % n) for j in range(n)]
    return V, F

def B(x, f, z): return (x, -f, z)                                       # table frame -> Blender (head towards -Y)

def path_stations(pts, rads, side_x=0.0, flat=1.0, sub=3):
    """Stations along a side-view polyline [(f, z)] with round sections (radius list); sub: extra stations per segment."""
    P = []; R = []
    for i in range(len(pts) - 1):
        for k in range(sub):
            t = k / sub; P.append((pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t)); R.append(rads[i] + (rads[i + 1] - rads[i]) * t)
    P.append(pts[-1]); R.append(rads[-1]); out = []
    for i, (f, z) in enumerate(P):
        a = P[max(0, i - 1)]; b = P[min(len(P) - 1, i + 1)]; d = np.array([0.0, -(b[0] - a[0]), b[1] - a[1]]); d /= np.linalg.norm(d) or 1
        sx = np.array([1.0, 0, 0]); sz = np.cross(d, sx); sz /= np.linalg.norm(sz) or 1
        out.append((B(side_x, f, z), tuple(sx), tuple(sz), R[i] * flat, R[i], R[i]))
    return out

def ellipsoid(c, r, nu=16, nv=10):
    V, F = [], []
    for i in range(nv + 1):
        lat = -math.pi / 2 + math.pi * i / nv
        for j in range(nu):
            lon = 2 * math.pi * j / nu; V.append((c[0] + r[0] * math.cos(lat) * math.cos(lon), c[1] + r[1] * math.cos(lat) * math.sin(lon), c[2] + r[2] * math.sin(lat)))
    for i in range(nv):
        for j in range(nu): F.append((i * nu + j, i * nu + (j + 1) % nu, (i + 1) * nu + (j + 1) % nu, (i + 1) * nu + j))
    return V, F

def body_parts(D):
    """Closed pieces that are joined by the remesh: [(name, verts, faces)]."""
    parts = []
    st = []
    for f, zt, zb, w in D['torso']:
        c = B(0, f, (zt + zb) / 2); h = (zt - zb) / 2; st.append((c, (1, 0, 0), (0, 0, 1), w, h * 1.0, h))
    for i in range(1, len(st) - 1):                                                   # sections square to the spine line
        pass
    parts.append(('torso',) + loft(st, n=20))
    def chain(T, nm):
        S = []
        for i, (f, z, w, h) in enumerate(T):
            a = T[max(0, i - 1)]; b = T[min(len(T) - 1, i + 1)]; d = np.array([0.0, -(b[0] - a[0]), b[1] - a[1]]); d /= np.linalg.norm(d) or 1
            sz = np.cross(d, np.array([1.0, 0, 0])); sz /= np.linalg.norm(sz) or 1
            S.append((B(0, f, z), (1, 0, 0), tuple(sz), w, h, h))
        parts.append((nm,) + loft(S, n=16))
    chain(D['neck'], 'neck'); chain(D['head'], 'head')
    for leg in ('front', 'hind'):
        L = D[leg]
        for sx in (1, -1):
            parts.append(('%s_%s' % (leg, 'L' if sx > 0 else 'R'),) + loft(path_stations(L['pts'], L['r'], sx * L['x'], sub=3), n=12))
    if D.get('tail'):
        parts.append(('tail',) + loft(path_stations([(f, z) for f, z, r in D['tail']], [r for f, z, r in D['tail']], 0.0, sub=2), n=8))
    for (x, f, z), r in D['ell']:
        for sx in ((1, -1) if x else (1,)):
            parts.append(('ell',) + ellipsoid(B(sx * x, f, z), (r[0], r[1], r[2])))
    if D.get('tuft'):
        f, z, _ = D['tail'][-1]; parts.append(('tuft',) + ellipsoid(B(0, f, z - D['tuft'][1] * 0.4), (D['tuft'][0], D['tuft'][0], D['tuft'][1])))
    return parts

def chicken_table():
    return dict(
        body=[(-0.15, 0.36, 0.30, 0.04), (-0.12, 0.38, 0.25, 0.07), (-0.06, 0.38, 0.20, 0.09), (0.02, 0.38, 0.19, 0.095), (0.08, 0.38, 0.21, 0.085), (0.12, 0.37, 0.25, 0.065), (0.14, 0.35, 0.29, 0.035)],
        neck=[(0.09, 0.36, 0.045, 0.05), (0.12, 0.42, 0.035, 0.035), (0.13, 0.47, 0.025, 0.026)],
        head=[(0.115, 0.50, 0.022, 0.024), (0.135, 0.505, 0.026, 0.026), (0.155, 0.50, 0.02, 0.02), (0.165, 0.495, 0.01, 0.01)],
        leg=dict(x=0.045, pts=[(0.0, 0.29), (0.035, 0.22), (-0.01, 0.11), (0.01, 0.015)], r=[0.03, 0.028, 0.008, 0.007]),
        wing=((0.075, -0.01, 0.31), (0.025, 0.11, 0.055)),
        tail=[(-0.13, 0.36), (-0.18, 0.44), (-0.19, 0.48)],
        eyes=dict(pos=(0.022, 0.145, 0.507), r=0.006), poll=(0.13, 0.53), nose=(0.18, 0.495), muzzle=(0.17, 0.495))

# ================================================================ skeleton
def quad_bones(D):
    """[(name, head (x, y, z) Blender, tail, parent, deform)] for a four-legged table."""
    bones = [('root', (0, 0, 0), (0, -0.2 * D['front']['pts'][0][1], 0), None, False)]
    T = D['torso']; zc = lambda f: np.interp(f, [t[0] for t in T], [(t[1] + t[2]) / 2 + (t[1] - t[2]) * 0.15 for t in T])
    fr = T[0][0] + 0.12; fm = -0.05 * (T[-1][0] - T[0][0]); fc = D['front']['pts'][0][0]
    hp = (0, -fr, zc(fr)); sp = (0, -fm, zc(fm)); ch = (0, -fc, zc(fc)); nk = D['neck']
    bones += [('hips', sp, hp, 'root', True), ('spine', sp, ch, 'hips', True)]
    n0 = (0, -nk[0][0], nk[0][1]); n1 = (0, -nk[len(nk) // 2][0], nk[len(nk) // 2][1]); n2 = (0, -D['poll'][0], D['poll'][1] - 0.04 * (D['poll'][1] / 1.2))
    bones += [('chest', ch, n0, 'spine', True), ('neck1', n0, n1, 'chest', True), ('neck2', n1, n2, 'neck1', True), ('head', n2, B(0, *D['muzzle']), 'neck2', True)]
    tl = D.get('tail') or []
    if tl:
        prev = 'hips'
        for i in range(len(tl) - 1):
            nm = 'tail%d' % (i + 1); bones.append((nm, B(0, tl[i][0], tl[i][1]), B(0, tl[i + 1][0], tl[i + 1][1]), prev, True)); prev = nm
    er = D['ears']
    for sx, s in ((1, 'L'), (-1, 'R')):
        bones.append(('ear.' + s, B(sx * er['root'][0], er['root'][1], er['root'][2]), B(sx * er['tip'][0], er['tip'][1], er['tip'][2]), 'head', True))
        F = D['front']; x = sx * F['x']; p = F['pts']
        bones += [('scapula.' + s, B(x * 0.7, *p[0]), B(x, *p[1]), 'chest', True), ('front_upper.' + s, B(x, *p[1]), B(x, *p[2]), 'scapula.' + s, True),
                  ('front_lower.' + s, B(x, *p[2]), B(x, *p[3]), 'front_upper.' + s, True), ('front_cannon.' + s, B(x, *p[3]), B(x, *p[4]), 'front_lower.' + s, True),
                  ('front_foot.' + s, B(x, *p[4]), B(x, *p[6]), 'front_cannon.' + s, True)]
        H = D['hind']; x = sx * H['x']; p = H['pts']
        bones += [('hind_upper.' + s, B(x, *p[0]), B(x, *p[1]), 'hips', True), ('hind_lower.' + s, B(x, *p[1]), B(x, *p[2]), 'hind_upper.' + s, True),
                  ('hind_cannon.' + s, B(x, *p[2]), B(x, *p[3]), 'hind_lower.' + s, True), ('hind_foot.' + s, B(x, *p[3]), B(x, *p[5]), 'hind_cannon.' + s, True)]
    return bones

def bird_bones(C):
    bones = [('root', (0, 0, 0), (0, -0.08, 0), None, False)]
    b = C['body']; hip = B(0, -0.02, 0.32); ch = B(0, 0.09, 0.34)
    bones += [('hips', hip, B(0, -0.13, 0.37), 'root', True), ('spine', hip, ch, 'hips', True)]
    n = C['neck']; bones += [('neck1', B(0, n[0][0], n[0][1]), B(0, n[1][0], n[1][1]), 'spine', True), ('neck2', B(0, n[1][0], n[1][1]), B(0, n[2][0], n[2][1]), 'neck1', True),
                             ('head', B(0, n[2][0], n[2][1]), B(0, *C['nose']), 'neck2', True)]
    t = C['tail']; bones += [('tail1', B(0, *t[0]), B(0, *t[1]), 'hips', True), ('tail2', B(0, *t[1]), B(0, *t[2]), 'tail1', True)]
    L = C['leg']; p = L['pts']; (wx, wf, wz), wr = C['wing']
    for sx, s in ((1, 'L'), (-1, 'R')):
        x = sx * L['x']
        bones += [('wing.' + s, B(sx * wx, wf + 0.09, wz + 0.02), B(sx * wx, wf - 0.1, wz), 'spine', True),
                  ('thigh.' + s, B(x, *p[0]), B(x, *p[1]), 'hips', True), ('shin.' + s, B(x, *p[1]), B(x, *p[2]), 'thigh.' + s, True),
                  ('shank.' + s, B(x, *p[2]), B(x, *p[3]), 'shin.' + s, True), ('toes.' + s, B(x, *p[3]), B(x, p[3][0] + 0.055, 0.0), 'shank.' + s, True)]
    return bones

def make_armature(name, bones):
    arm = bpy.data.armatures.new(name); ob = bpy.data.objects.new(name, arm); bpy.context.scene.collection.objects.link(ob)
    for o in bpy.context.view_layer.objects: o.select_set(False)
    ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.mode_set(mode='EDIT')
    X = mathutils.Vector((1, 0, 0)); Z = mathutils.Vector((0, 0, 1))
    for nm, h, t, par, deform in bones:
        e = arm.edit_bones.new(nm); e.head = h; e.tail = t
        if (e.tail - e.head).length < 1e-4: e.tail = e.head + mathutils.Vector((0, -0.05, 0))
        y = (e.tail - e.head).normalized(); zt = X.cross(y)
        e.align_roll(zt if zt.length > 0.3 else Z)
        e.use_deform = deform
    for nm, h, t, par, deform in bones:
        if par: arm.edit_bones[nm].parent = arm.edit_bones[par]; arm.edit_bones[nm].use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in ob.pose.bones: pb.rotation_mode = 'QUATERNION'
    return ob

# ================================================================ the coat (procedural, baked)
def coat_material(aid, D):
    C = COATS[aid]; m = bpy.data.materials.new('coat_' + aid); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; pr = N['Principled BSDF']
    def n(t, **kw):
        x = N.new(t)
        for k, v in kw.items(): setattr(x, k, v)
        return x
    def mth(op, a, b=None, clamp=False):
        x = n('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: L.new(v, x.inputs[i])
        return x.outputs[0]
    tc = n('ShaderNodeTexCoord'); obj = tc.outputs['Object']; sep = n('ShaderNodeSeparateXYZ'); L.new(obj, sep.inputs[0]); X, Y, Zc = sep.outputs
    def sph(p, r, soft=0.5):                                                          # 1 inside the sphere round p, fading out
        d = n('ShaderNodeVectorMath', operation='DISTANCE'); L.new(obj, d.inputs[0]); d.inputs[1].default_value = p
        return mth('SUBTRACT', 1.0, mth('DIVIDE', mth('MAXIMUM', mth('SUBTRACT', d.outputs['Value'], r * (1 - soft)), 0.0), r * soft), clamp=True)
    def step(v, lo, hi):                                                              # 0 below lo .. 1 above hi
        mr = n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); L.new(v, mr.inputs[0]); mr.inputs[1].default_value = lo; mr.inputs[2].default_value = hi; return mr.outputs[0]
    def noise(scale, det=5, vec=None):
        t = n('ShaderNodeTexNoise'); t.inputs['Detail'].default_value = det
        if isinstance(scale, tuple):
            mp = n('ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale; L.new(obj, mp.inputs['Vector']); L.new(mp.outputs[0], t.inputs['Vector']); t.inputs['Scale'].default_value = 1.0
        else: L.new(obj, t.inputs['Vector']); t.inputs['Scale'].default_value = scale
        return t.outputs['Fac']
    def mix(fac, a, b):
        x = n('ShaderNodeMix', data_type='RGBA'); L.new(fac, x.inputs[0])
        for sock, v in ((x.inputs[6], a), (x.inputs[7], b)):
            if isinstance(v, tuple): sock.default_value = (*v, 1)
            else: L.new(v, sock)
        return x.outputs[2]
    hair = noise((90.0, 14.0, 90.0), 6)                                                # streaks along the body (hair lies backwards)
    mott = noise(4.0, 4)
    col = mix(mth('MULTIPLY', mott, 0.6), C['base'], tuple(c * 0.8 for c in C['base']))
    z_top = max(t[1] for t in D['torso']) if 'torso' in D else 0.4; zb = min(t[2] for t in D['torso']) if 'torso' in D else 0.2
    sh = C['shade']
    if sh == 'forequarters':                                                          # zebu: darker hump, neck and shoulders
        poll = D['poll']; fq = mth('MAXIMUM', sph(B(0, 0.38 * z_top / 1.3, z_top), 0.45 * z_top / 1.3, 0.8), sph(B(0, D['neck'][1][0], D['neck'][1][1]), 0.32 * z_top / 1.3, 0.8))
        fq = mth('MAXIMUM', fq, mth('MULTIPLY', step(mth('MULTIPLY', Y, -1.0), 0.2 * z_top, 0.75 * z_top), mth('MULTIPLY', step(Zc, zb + 0.1, z_top), 0.7)))
        col = mix(mth('MULTIPLY', fq, 0.85 if aid == 'bullock' else 0.6), col, C['second'])
        col = mix(mth('MULTIPLY', sph(B(0, -0.72 * z_top / 1.3, 1.0 * z_top / 1.3), 0.25 * z_top / 1.3, 0.8), 0.4), col, C['second'])
    elif sh == 'back':
        col = mix(mth('MULTIPLY', step(Zc, (zb + z_top) / 2, z_top), 0.6), col, C['second'])
    elif sh == 'saddle':
        col = mix(mth('MULTIPLY', step(Zc, z_top - 0.08, z_top + 0.02), mth('MULTIPLY', noise(6.0), 1.4)), col, C['second'])
        col = mix(mth('MULTIPLY', step(mth('MULTIPLY', Y, 1.0), 0.15, 0.3), step(Zc, 0.5, 0.75)), col, C['points'])     # dark tail tip
    elif sh == 'legs_tan':
        col = mix(mth('MULTIPLY', mth('SUBTRACT', 1.0, step(Zc, 0.25, 0.4)), 0.9), col, C['second'])
        col = mix(mth('MULTIPLY', sph(B(0, D['head'][2][0], D['head'][2][1]), 0.07, 0.6), 0.8), col, C['second'])
    elif sh == 'bay':
        col = mix(mth('SUBTRACT', 1.0, step(Zc, 0.42, 0.6)), col, C['points'])        # black lower legs
        col = mix(mth('MULTIPLY', step(Zc, z_top - 0.05, z_top + 0.25), 0.5), col, C['second'])
    elif sh == 'hen':
        sp = noise(70.0, 3); col = mix(mth('GREATER_THAN', sp, 0.55), col, C['second'])
        col = mix(mth('MULTIPLY', sph(B(0, 0.12, 0.43), 0.08, 0.7), 0.85), col, (0.55, 0.30, 0.07))       # golden hackles
        col = mix(sph(B(0, -0.2, 0.46), 0.08, 0.5), col, (0.02, 0.03, 0.025))                              # dark tail
        col = mix(mth('SUBTRACT', 1.0, step(Zc, 0.12, 0.16)), col, C['hoof'])                               # yellow shanks
    if sh != 'hen':
        bel = mth('MULTIPLY', mth('SUBTRACT', 1.0, step(Zc, zb, zb + 0.18 * (z_top / 1.3))), step(Zc, zb * 0.6, zb * 0.9))
        col = mix(mth('MULTIPLY', bel, 0.7), col, C['belly'])
        mz = sph(B(0, *D['muzzle']), 0.13 * (z_top / 1.3) if aid != 'dog' else 0.045, 0.6)
        col = mix(mth('MULTIPLY', mz, 0.92), col, C['points'] if aid not in ('calf',) else (0.08, 0.05, 0.04))
        fh = D['front']['pts']; hz = fh[5][1] + 0.01 if aid not in ('dog',) else 0.02
        col = mix(mth('SUBTRACT', 1.0, step(Zc, hz * 0.9, hz * 1.25)), col, C['hoof'])
        if D.get('tuft'):
            f, z, _ = D['tail'][-1]; col = mix(sph(B(0, f, z - D['tuft'][1] * 0.4), D['tuft'][1] * 1.3, 0.4), col, C['points'])
    col = mix(mth('MULTIPLY', hair, 0.25), col, tuple(c * 0.7 for c in C['base']))
    L.new(col, pr.inputs['Base Color'])
    pr.inputs['Roughness'].default_value = 0.72 if aid != 'horse' else 0.55
    bp = n('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; bp.inputs['Distance'].default_value = 0.002; L.new(hair, bp.inputs['Height']); L.new(bp.outputs[0], pr.inputs['Normal'])
    return m

def flat_material(name, col, rough=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True; pr = m.node_tree.nodes['Principled BSDF']
    pr.inputs['Base Color'].default_value = (*col, 1); pr.inputs['Roughness'].default_value = rough
    t = m.node_tree.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 300; b = m.node_tree.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = 0.15
    m.node_tree.links.new(t.outputs['Fac'], b.inputs['Height']); m.node_tree.links.new(b.outputs[0], pr.inputs['Normal'])
    return m

# ================================================================ build
def mesh_from(name, V, F):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in V], [], F); me.update(); me.validate()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob

def apply_mods(ob):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    for md in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)

def join(obs):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); return obs[0]

def thin_parts(aid, D, mats):
    """Separate pieces (not remeshed): [(object, material slot name, bone for rigid weights or None)]."""
    sys.path.insert(0, ROOT); import props as P
    out = []
    def kit_ob(k, nm):
        V = k.V; Fc = [f[0] for f in k.F]; ob = mesh_from(nm, V, Fc)
        for p in ob.data.polygons: p.use_smooth = True
        return ob
    er = D['ears']
    for sx, s in ((1, 'L'), (-1, 'R')):
        k = P.Kit(3)
        r0 = mathutils.Vector(B(sx * er['root'][0], er['root'][1], er['root'][2])); t0 = mathutils.Vector(B(sx * er['tip'][0], er['tip'][1], er['tip'][2]))
        L_ = (t0 - r0).length; d = (t0 - r0).normalized(); up = mathutils.Vector((0, 0, 1)); side = d.cross(up).normalized() if abs(d.dot(up)) < 0.95 else mathutils.Vector((0, 1, 0))
        nrm = side.cross(d).normalized(); w = er['w']; upright = er.get('upright')
        def fn(u, v, r0=r0, d=d, side=side, nrm=nrm, L_=L_, w=w):
            prof = math.sin(math.pi * min(1.0, u * 1.05)) ** 0.7 * (1 - u) ** (0.15 if not upright else 1.0) if True else 1
            width = w * (math.sin(math.pi * (0.15 + 0.85 * u)) if not upright else (1 - u) * 1.2)
            p = r0 + d * (L_ * u) + side * (v - 0.5) * 2 * width + nrm * (0.25 * width * (1 - 4 * (v - 0.5) ** 2))
            return tuple(p)
        k.sheet(fn, 6, 4, 'x', thick=max(0.004, w * 0.12)); out.append((kit_ob(k, 'ear_' + s), 'coat', 'ear.' + s))
        ey = D['eyes']; e = mesh_from('eye_' + s, *ellipsoid(B(sx * ey['pos'][0], ey['pos'][1], ey['pos'][2]), (ey['r'], ey['r'] * 1.1, ey['r'] * 0.9), 10, 6))
        for p in e.data.polygons: p.use_smooth = True
        out.append((e, 'eye', 'head'))
        if D.get('horns'):
            hn = D['horns']; rt = hn['root']; pts = [B(sx * (rt[0] + p[0]), rt[1] + p[1], rt[2] + p[2]) for p in hn['pts']]
            k = P.Kit(5); n_ = len(pts); k.tube(pts, [hn['r'][0] + (hn['r'][1] - hn['r'][0]) * (i / (n_ - 1)) ** 0.8 for i in range(n_)], 'x', n=8)
            out.append((kit_ob(k, 'horn_' + s), 'horn', 'head'))
    if D.get('mane'):                                                                  # horse mane: a thick wavy strip on the neck crest
        k = P.Kit(7); M = D['mane']
        def fn(u, v):
            i = min(len(M) - 2, int(u * (len(M) - 1))); t = u * (len(M) - 1) - i; f = M[i][0] + (M[i + 1][0] - M[i][0]) * t; z = M[i][1] + (M[i + 1][1] - M[i][1]) * t
            h = 0.11 * (1 - 0.5 * u); return B(0.03 * (v - 0.2) + 0.012 * math.sin(u * 40), f - 0.02 * v, z + 0.03 - h * v)
        k.sheet(fn, 14, 3, 'x', thick=0.025); out.append((kit_ob(k, 'mane'), 'mane', None))
    if D.get('horsetail'):
        k = P.Kit(9); ht = D['horsetail']
        for j in range(5):
            dx = (j - 2) * 0.018; pts = [B(dx * (1 + i), f + 0.01 * j * i, z) for i, (f, z) in enumerate(ht)]
            k.tube(pts, [0.03, 0.035, 0.03, 0.012], 'x', n=6)
        out.append((kit_ob(k, 'horsetail'), 'mane', None))
    if D.get('beard'):
        k = P.Kit(11); f, z = D['beard']; k.tube([B(0, f, z), B(0, f - 0.01, z - 0.05), B(0, f - 0.025, z - 0.09)], [0.014, 0.012, 0.004], 'x', n=6); out.append((kit_ob(k, 'beard'), 'coat', 'head'))
    return out

def hen_parts():
    sys.path.insert(0, ROOT); import props as P
    C = chicken_table(); parts = []
    st = [(B(0, f, (zt + zb) / 2), (1, 0, 0), (0, 0, 1), w, (zt - zb) / 2, (zt - zb) / 2) for f, zt, zb, w in C['body']]
    parts.append(('torso',) + loft(st, n=16, e=1.0, belly=1.0))
    for key in ('neck', 'head'):
        T = C[key]; S = []
        for i, (f, z, w, h) in enumerate(T):
            a = T[max(0, i - 1)]; b = T[min(len(T) - 1, i + 1)]; d = np.array([0.0, -(b[0] - a[0]), b[1] - a[1]]); d /= np.linalg.norm(d) or 1
            sz = np.cross(d, np.array([1.0, 0, 0])); sz /= np.linalg.norm(sz) or 1; S.append((B(0, f, z), (1, 0, 0), tuple(sz), w, h, h))
        parts.append((key,) + loft(S, n=12, e=1.0, belly=1.0))
    L = C['leg']
    for sx in (1, -1):
        parts.append(('leg',) + loft(path_stations(L['pts'], L['r'], sx * L['x'], sub=3), n=8, e=1.0, belly=1.0))
        (wx, wf, wz), wr = C['wing']; parts.append(('wing',) + ellipsoid(B(sx * wx, wf, wz), wr, 12, 8))
    parts.append(('breast',) + ellipsoid(B(0, 0.07, 0.27), (0.07, 0.07, 0.06), 12, 8))
    return C, parts

def hen_thin(C):
    sys.path.insert(0, ROOT); import props as P
    out = []
    def kit_ob(k, nm):
        ob = mesh_from(nm, k.V, [f[0] for f in k.F])
        for p in ob.data.polygons: p.use_smooth = True
        return ob
    k = P.Kit(1)                                                                      # comb: a serrated crest on top of the head
    def comb(u, v):
        f = 0.115 + u * 0.05; base = 0.523 - 0.01 * u; top = base + 0.016 + 0.009 * abs(math.sin(u * math.pi * 3)); return B(0, f, base + (top - base) * v)
    k.sheet(comb, 12, 2, 'x', thick=0.005); out.append((kit_ob(k, 'comb'), 'comb', 'head'))
    k = P.Kit(2)
    for sx in (1, -1): k.ellip((0.004, 0.009, 0.012), 'x', M=P.T(B(sx * 0.006, 0.158, 0.476)), nu=8, nv=5)
    out.append((kit_ob(k, 'wattle'), 'comb', 'head'))
    k = P.Kit(3); k.lathe([(0.0, 0.0), (0.006, 0.0), (0.0, 0.022)], 'x', n=6, M=P.T(B(0, 0.16, 0.498), (-math.pi / 2 - 0.25, 0, 0)), cap0=True); out.append((kit_ob(k, 'beak'), 'beak', 'head'))
    k = P.Kit(4)                                                                      # tail feathers: a fan of curved blades
    for j in range(7):
        a = (j - 3) * 0.12
        def blade(u, v, a=a):
            f = -0.12 - 0.08 * u - 0.02 * u * u; z = 0.37 + 0.09 * u + 0.02 * math.sin(u * 2); x = math.sin(a) * (0.02 + 0.07 * u) + (v - 0.5) * 0.03 * (1 - 0.6 * u)
            return B(x, f + 0.02 * abs(a), z - 0.02 * abs(a) * 3)
        k.sheet(blade, 4, 1, 'x', thick=0.004)
    out.append((kit_ob(k, 'tailfeathers'), 'tail', 'tail2'))
    k = P.Kit(5); L = C['leg']
    for sx in (1, -1):
        f, z = L['pts'][-1]
        for a in (-0.45, 0.0, 0.45): k.tube([B(sx * L['x'], f, 0.008), B(sx * L['x'] + math.sin(a) * 0.045, f + math.cos(a) * 0.045, 0.004)], [0.006, 0.004], 'x', n=5)
        k.tube([B(sx * L['x'], f, 0.008), B(sx * L['x'], f - 0.028, 0.004)], [0.005, 0.003], 'x', n=5)
        out.append((kit_ob(k, 'toes_' + ('L' if sx > 0 else 'R')), 'leg', 'toes.' + ('L' if sx > 0 else 'R'))); k = P.Kit(6)
    ey = C['eyes']
    for sx, s in ((1, 'L'), (-1, 'R')):
        e = mesh_from('eye_' + s, *ellipsoid(B(sx * ey['pos'][0], ey['pos'][1], ey['pos'][2]), (ey['r'],) * 3, 8, 6)); out.append((e, 'eye', 'head'))
    return out

def remesh_body(parts, voxel, smooth=4):
    obs = [mesh_from(nm, V, F) for nm, V, F in parts]
    body = join(obs)
    m = body.modifiers.new('rm', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m.use_smooth_shade = True
    s = body.modifiers.new('sm', 'LAPLACIANSMOOTH'); s.iterations = smooth; s.lambda_factor = 0.6; s.use_volume_preserve = True
    apply_mods(body)
    for p in body.data.polygons: p.use_smooth = True
    return body

def decimate_to(ob, tris_target):
    ob.data.calc_loop_triangles(); n = len(ob.data.loop_triangles)
    if n > tris_target:
        d = ob.modifiers.new('dec', 'DECIMATE'); d.ratio = tris_target / n; d.use_collapse_triangulate = True; apply_mods(ob)
    ob.data.calc_loop_triangles(); return len(ob.data.loop_triangles)

def bone_weights(ob, arm, rigid=None, sides=True):
    """Vertex groups from the distance to each deform bone, scaled by the flesh round the bone (so a thick torso does not
    pull the legs and a thin leg does not pull the belly); leg bones only on their own side; tail bones only behind."""
    me = ob.data; P = np.array([v.co for v in me.vertices]); bones = [b for b in arm.data.bones if b.use_deform]
    H = np.array([b.head_local for b in bones]); Tl = np.array([b.tail_local for b in bones])
    def segd(A, Bq):
        d = Bq - A; L2 = max(float(d @ d), 1e-12); t = np.clip(((P - A) @ d) / L2, 0, 1); return np.linalg.norm(P - (A + t[:, None] * d), axis=1)
    Dm = np.stack([segd(H[i], Tl[i]) for i in range(len(bones))], 1)
    for i, b in enumerate(bones):                                                     # gating
        nm = b.name
        if nm.endswith(('.L', '.R')) and sides:
            sx = 1 if nm.endswith('.L') else -1; Dm[P[:, 0] * sx < -0.004, i] = 1e9
        if nm.startswith('tail'):
            yroot = arm.data.bones['tail1'].head_local[1]; Dm[P[:, 1] < yroot - 0.01, i] = 1e9
    near = np.argmin(Dm, 1); rad = np.ones(len(bones)) * 0.05
    for i in range(len(bones)):
        sel = Dm[near == i, i]
        if len(sel) > 8: rad[i] = max(np.median(sel), 0.006)
    Wt = (rad[None, :] / np.maximum(Dm, 1e-5)) ** 5
    Wt[Dm > 1e8] = 0
    idx = np.argsort(-Wt, 1)[:, :3]; out = np.zeros_like(Wt)
    for k in range(3): out[np.arange(len(P)), idx[:, k]] = Wt[np.arange(len(P)), idx[:, k]]
    out /= np.maximum(out.sum(1, keepdims=True), 1e-9)
    if rigid:
        for vi, bn in rigid.items():
            out[vi] = 0; out[vi, [b.name for b in bones].index(bn)] = 1.0
    for i, b in enumerate(bones):
        vg = ob.vertex_groups.get(b.name) or ob.vertex_groups.new(name=b.name)
        nz = np.nonzero(out[:, i] > 0.01)[0]
        for vi in nz: vg.add([int(vi)], float(out[vi, i]), 'REPLACE')

def build_animal(aid):
    sys.path.insert(0, ROOT); import props as P
    t0 = time.time(); sp = SPEC[aid]; P.reset(); sc = bpy.context.scene
    if aid == 'chicken':
        D, parts = hen_parts(); bones = bird_bones(D)
    else:
        D = table(aid); parts = body_parts(D); bones = quad_bones(D)
    hi = remesh_body(parts, sp['voxel'])
    hi.name = aid + '_hi'
    lo = hi.copy(); lo.data = hi.data.copy(); sc.collection.objects.link(lo); lo.name = aid + '_LOD0'
    thin = hen_thin(D) if aid == 'chicken' else thin_parts(aid, D, None)
    n_body = decimate_to(lo, int(sp['tris'] * (0.86 if thin else 1.0)))
    C = COATS[aid]
    mats = {'coat': coat_material(aid, D), 'eye': flat_material('eye', (0.012, 0.008, 0.006), 0.1), 'horn': flat_material('horn', C['horn'], 0.45),
            'mane': flat_material('mane', C['points'] if aid == 'horse' else C['second'], 0.6), 'comb': flat_material('comb', (0.45, 0.02, 0.015), 0.45),
            'beak': flat_material('beak', (0.5, 0.36, 0.12), 0.4), 'tail': flat_material('tail', (0.015, 0.025, 0.02), 0.35), 'leg': flat_material('leg', C['hoof'], 0.5)}
    for o in (hi, lo): o.data.materials.append(mats['coat'])
    # thin parts join the game mesh (each its own material slot for the bake) and the high mesh for the normal bake
    rigid_parts = []
    for ob, mk, bone in thin:
        ob.data.materials.append(mats[mk]); rigid_parts.append((ob, bone))
    nv0 = len(lo.data.vertices); rigid = {}; off = nv0
    for ob, bone in rigid_parts:
        if bone:
            for i in range(len(ob.data.vertices)): rigid[off + i] = bone
        off += len(ob.data.vertices)
    hi_thin = []
    for ob, bone in rigid_parts:
        c = ob.copy(); c.data = ob.data.copy(); sc.collection.objects.link(c); hi_thin.append(c)
    lo = join([lo] + [o for o, _ in rigid_parts]); hi = join([hi] + hi_thin)
    # UVs and the bake: colour from the coat, normal from the dense skin, AO soft
    P.unwrap(lo, margin=0.006, angle=78)
    res = sp['tex']; maps = bake_animal(lo, hi, res)
    bpy.data.objects.remove(hi, do_unlink=True)
    mat = P.game_material('M_' + aid, maps)
    me = lo.data
    for u in [u for u in me.uv_layers if u.name != 'UVMap']: me.uv_layers.remove(u)
    me.materials.clear(); me.materials.append(mat)
    arm = make_armature(aid + '_skeleton', bones)
    bone_weights(lo, arm, rigid)
    l1 = lo.copy(); l1.data = lo.data.copy(); sc.collection.objects.link(l1); l1.name = aid + '_LOD1'; l1.data.name = aid + '_LOD1'; lo.data.name = aid + '_LOD0'
    d = l1.modifiers.new('dec', 'DECIMATE'); d.ratio = 0.35; d.use_collapse_triangulate = True; apply_mods(l1)
    for o in (lo, l1):
        o.parent = arm; md = o.modifiers.new('skin', 'ARMATURE'); md.object = arm
    clips = make_clips(aid, arm, D)
    n0, n1 = P.tris(lo), P.tris(l1)
    os.makedirs(OUT, exist_ok=True); path = os.path.join(OUT, aid + '.glb')
    pts = np.array([v.co for v in lo.data.vertices]); lo_, hi_ = pts.min(0), pts.max(0)
    entry = dict(id=aid, roster=sp['roster'], name=sp['name'], file='pipeline/out/animals/%s.glb' % aid, zones=sp['zones'],
                 size_m=[round(float(hi_[0] - lo_[0]), 2), round(float(hi_[1] - lo_[1]), 2), round(float(hi_[2]), 2)],
                 footprint_m=[round(float(hi_[0] - lo_[0]), 2), round(float(hi_[1] - lo_[1]), 2)], lod_tris=[n0, n1], texture_px=res,
                 bones=[b.name for b in arm.data.bones], clips=clips)
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in (arm, lo, l1): o.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=False, export_image_format='JPEG', export_jpeg_quality=88,
                              export_animations=True, export_animation_mode='ACTIONS', export_frame_step=1, export_anim_slide_to_zero=False,
                              export_optimize_animation_size=True, export_reset_pose_bones=True, export_skins=True, export_def_bones=True, export_yup=True)
    entry['bytes'] = os.path.getsize(path)
    set_extras(path, entry)
    print('animal %-8s LOD0 %5d LOD1 %5d tris  %d bones  clips %s  %.0f KB  %.0f s' % (aid, n0, n1, len(entry['bones']), ','.join(clips), entry['bytes'] / 1024, time.time() - t0), flush=True)
    return entry

def set_extras(path, entry):
    import struct
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); rest = b[20 + n:]
    sc = J.setdefault('scenes', [{}])[J.get('scene', 0)]; sc.setdefault('extras', {})['rathayuga_animal'] = entry
    for a in J.get('animations', []):
        m = entry['clips'].get(a.get('name'))
        if m: a.setdefault('extras', {}).update(m)
    js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + len(rest)) + struct.pack('<II', len(js), 0x4E4F534A) + js + rest)

def bake_animal(lo, hi, res):
    sys.path.insert(0, ROOT); import props as P
    sc = bpy.context.scene; sc.cycles.samples = 4; out = {}
    for key, btype, nc in (('col', 'DIFFUSE', False), ('nrm', 'NORMAL', True), ('rgh', 'ROUGHNESS', True), ('ao', 'AO', True)):
        im = P._img(lo.name + '_' + key, res, nc, fill=(0.5, 0.5, 1.0) if key == 'nrm' else (1.0, 1.0, 1.0) if key == 'ao' else None); out[key] = im
        for m in lo.data.materials:
            nt = m.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; t.name = '_bake'; nt.nodes.active = t
        sel = btype == 'NORMAL'; hi.hide_render = not sel                               # the dense skin would shadow the game mesh in the AO
        if sel: P._select([hi, lo], active=lo)
        else: P._select([lo])
        kw = dict(type=btype, margin=16, use_clear=False, use_selected_to_active=sel)
        if sel: kw.update(cage_extrusion=0.015, max_ray_distance=0.04, normal_space='TANGENT')
        if btype == 'DIFFUSE': kw['pass_filter'] = {'COLOR'}
        sc.cycles.samples = 12 if btype == 'AO' else 4
        bpy.ops.object.bake(**kw)
        for m in lo.data.materials: m.node_tree.nodes.remove(m.node_tree.nodes['_bake'])
    px = lambda im: np.array(im.pixels[:], dtype=np.float32).reshape(res, res, 4)
    col, ao, rgh = px(out['col']), px(out['ao']), px(out['rgh'])
    a = np.clip(ao[..., :1] * 1.1, 0, 1); col[..., :3] *= (0.55 + 0.45 * a); out['col'].pixels.foreach_set(col.ravel())
    orm = np.ones_like(col); orm[..., 0] = a[..., 0]; orm[..., 1] = rgh[..., 0]; orm[..., 2] = 0.0
    im = P._img(lo.name + '_orm', res, True); im.pixels.foreach_set(orm.ravel()); out['orm'] = im
    return out

# ================================================================ animation (numpy forward kinematics on the rest pose)
def qaxis(axis, ang):
    a = np.asarray(axis, float); a = a / (np.linalg.norm(a) or 1); s = math.sin(ang / 2); return np.array([math.cos(ang / 2), a[0] * s, a[1] * s, a[2] * s])
def qmul(a, b):
    w1, x1, y1, z1 = a; w2, x2, y2, z2 = b
    return np.array([w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2, w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2, w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2])
def qmat(q):
    w, x, y, z = q / np.linalg.norm(q)
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def pitch(a): return qaxis((1, 0, 0), a)
def side(a): return qaxis((0, 0, 1), a)
def roll_(a): return qaxis((0, 1, 0), a)

class Skel:
    def __init__(s, arm):
        s.names = [b.name for b in arm.data.bones]; s.parent = {b.name: (b.parent.name if b.parent else None) for b in arm.data.bones}
        s.rest = {b.name: np.array(b.matrix_local) for b in arm.data.bones}; s.len = {b.name: b.length for b in arm.data.bones}
    def world(s, Q, Lc=None):
        Lc = Lc or {}; W = {}
        for n in s.names:
            M = np.eye(4); M[:3, :3] = qmat(Q.get(n, np.array([1.0, 0, 0, 0]))); T = np.eye(4); T[:3, 3] = Lc.get(n, (0, 0, 0))
            p = s.parent[n]
            W[n] = (W[p] @ np.linalg.inv(s.rest[p]) @ s.rest[n] if p else s.rest[n]) @ T @ M
        return W
    def head(s, W, n): return W[n][:3, 3]
    def tail(s, W, n): return (W[n] @ np.array([0, s.len[n], 0, 1]))[:3]
    def aim(s, Q, W, n, target_dir, extra=None):
        """Local pitch (about the bone's x axis) that points bone n along target_dir in the bone's own plane."""
        p = s.parent[n]; W0 = (W[p] @ np.linalg.inv(s.rest[p]) @ s.rest[n]) if p else s.rest[n]
        x0, y0 = W0[:3, 0], W0[:3, 1]; d = np.asarray(target_dir, float); d = d - (d @ x0) * x0; d /= np.linalg.norm(d) or 1
        ang = math.atan2(float(np.cross(y0, d) @ x0), float(y0 @ d)); q = pitch(ang)
        if extra is not None: q = qmul(q, extra)
        Q[n] = q; M = np.eye(4); M[:3, :3] = qmat(q); W[n] = W0 @ M
        return ang

def ik2(H, K, L1, L2, bend):
    """Two-bone planar IK in (y, z): from hip H to target K; bend +1 puts the middle joint towards +y (backwards)."""
    d = K - H; dist = np.linalg.norm(d); dist = min(max(dist, abs(L1 - L2) + 1e-4), L1 + L2 - 1e-4); u = d / (np.linalg.norm(d) or 1)
    a = (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist); a = max(-1.0, min(1.0, a)); h = math.sqrt(max(0.0, 1 - a * a)) * L1
    perp = np.array([0.0, u[2], -u[1]]) * (1 if bend > 0 else -1)                           # (y, z) rotated: +y side for bend +1 when leg points down
    if perp[1] * bend < 0: perp = -perp
    J = H + u * (a * L1) + perp * h
    return J

LEGS = {'front': ('scapula', 'front_upper', 'front_lower', 'front_cannon', 'front_foot'), 'hind': (None, 'hind_upper', 'hind_lower', 'hind_cannon', 'hind_foot')}

def make_clips(aid, arm, D):
    sk = Skel(arm); sp = SPEC[aid]; meta = {}
    sc = bpy.context.scene; sc.render.fps = FPS
    if arm.animation_data is None: arm.animation_data_create()
    for name in sp['clips']:
        frames, loop, speed = clip_frames(aid, name, sk, D)
        act = bpy.data.actions.new(name); act.use_fake_user = True
        n = len(frames)
        for b in sk.names:
            if b == 'root': continue
            for path, cnt, getter in (('rotation_quaternion', 4, lambda fr, b=b: fr[0].get(b, np.array([1.0, 0, 0, 0]))), ('location', 3, lambda fr, b=b: np.asarray(fr[1].get(b, (0, 0, 0)), float))):
                if path == 'location' and b != 'hips': continue
                arr = np.array([getter(fr) for fr in frames], dtype=np.float32)
                for k in range(cnt):
                    fc = act.fcurves.new('pose.bones["%s"].%s' % (b, path), index=k, action_group=b); fc.keyframe_points.add(n)
                    co = np.empty(2 * n, np.float32); co[0::2] = np.arange(n); co[1::2] = arr[:, k]; fc.keyframe_points.foreach_set('co', co)
                    fc.keyframe_points.foreach_set('interpolation', [1] * n); fc.update()
        act.frame_range = (0, n - 1)
        tr = arm.animation_data.nla_tracks.new(); tr.name = name; st = tr.strips.new(name, 0, act); tr.mute = True
        meta[name] = dict(frames=n, seconds=round(n / FPS, 3), loop=loop, speed=round(speed, 3), fps=FPS)
    arm.animation_data.action = None
    return meta

def clip_frames(aid, name, sk, D):
    """[(rotations {bone: quat}, locations {bone: vec})] per frame, loop flag, speed m/s."""
    sp = SPEC[aid]; bird = aid == 'chicken'
    if name == 'walk': v, T = sp['walk']; duty = 0.6 if bird else 0.66
    elif name == 'trot': v, T = sp['trot']; duty = 0.42
    else: v, T = 0.0, {'idle': 8.0, 'graze': 6.0, 'sniff': 5.0, 'peck': 3.0}[name]; duty = 1.0
    n = int(round(T * FPS)); out = []
    rest = sk.world({})
    for i in range(n):
        t = i / n; Q, Lc = {}, {}
        ph = 2 * math.pi * t
        # ---- body: bob, pitch, roll
        if name in ('walk', 'trot'):
            size = (D['torso'][0][1] if not bird else 0.4)
            bob = (0.010 if name == 'walk' else 0.022) * size * math.cos(2 * ph)
            hips_loc = np.array([0.0, 0.0, bob - (0.012 * size if name == 'trot' else 0.004 * size)])
            Q['hips'] = qmul(pitch(0.015 * math.sin(2 * ph)), roll_(0.02 * math.sin(ph)))
        elif name == 'idle':
            hips_loc = np.array([0.0, 0.0, 0.003 * math.sin(2 * ph)]); Q['hips'] = roll_(0.015 * math.sin(ph))
        else:
            hips_loc = np.zeros(3); Q['hips'] = np.array([1.0, 0, 0, 0])
        # bone-local translation of hips (its rest axes)
        R = sk.rest['hips'][:3, :3]; Lc['hips'] = tuple(R.T @ hips_loc)
        Q['spine'] = pitch(0.006 * math.sin(2 * ph)) if name == 'idle' else np.array([1.0, 0, 0, 0])
        Q['chest'] = qmul(pitch(0.012 * math.sin(ph * 2)), side(0.01 * math.sin(ph))) if name in ('walk', 'trot', 'idle') else np.array([1.0, 0, 0, 0])
        # ---- head and neck
        nk1, nk2, hd = np.array([1.0, 0, 0, 0]), np.array([1.0, 0, 0, 0]), np.array([1.0, 0, 0, 0])
        if name == 'idle':
            look = 0.35 * math.sin(ph) * math.sin(ph * 0.5 + 0.7) if not bird else 0.6 * (1 if (t * 6) % 2 < 1 else -1) * (0.5 + 0.5 * math.sin(ph * 3))
            nk1 = qmul(side(look * 0.5), pitch(0.03 * math.sin(ph * 2))); nk2 = side(look * 0.3); hd = qmul(side(look * 0.2), pitch(0.04 * math.sin(ph * 4 + 1)))
        elif name in ('walk', 'trot'):
            nod = (0.05 if aid in ('horse', 'cow', 'bullock', 'calf') else 0.03) * math.sin(2 * ph + 0.6)
            nk1 = pitch(nod); hd = pitch(-nod * 0.5)
            if bird:                                                              # head held still, then thrust forward
                u = (2 * t) % 1.0; s_ = (u / 0.7) if u < 0.7 else (1 - (u - 0.7) / 0.3); off = (s_ - 0.5) * v * T / 2
                nk1 = pitch(-off * 4.0); nk2 = pitch(off * 7.0); hd = pitch(-off * 3.0)
        elif name in ('graze', 'sniff', 'peck'):
            down = graze_pose(sk, D, aid, name)
            sweep = (0.18 if name != 'peck' else 0.25) * math.sin(ph if name != 'peck' else ph * 1)
            tug = 0.05 * max(0.0, math.sin(ph * (9 if name == 'graze' else 14))) ** 3 if name != 'peck' else 0.0
            if name == 'peck':
                u = (t / 0.75 * 3) % 1.0; pk = math.sin(math.pi * u / 0.3) if u < 0.3 else 0.0
                frac = 0.55 + 0.45 * pk if t < 0.75 else 0.2 + 0.35 * math.sin(math.pi * (1 - (t - 0.75) / 0.25)) ** 2
                a1, a2, a3 = [x * frac for x in down]
            else:
                a1, a2, a3 = down
            nk1 = qmul(side(sweep * 0.6), pitch(a1 + tug)); nk2 = qmul(side(sweep * 0.3), pitch(a2)); hd = qmul(pitch(a3 - tug * 1.5), side(0.03 * math.sin(ph * 12) if name == 'graze' else 0.0))
        Q['neck1'], Q['neck2'], Q['head'] = nk1, nk2, hd
        # ---- ears, tail, wings
        for s in 'LR':
            e = 'ear.' + s
            if e in sk.parent:
                fl = max(0.0, math.sin(ph * (3 if s == 'L' else 2) + (0 if s == 'L' else 2))) ** 12
                Q[e] = qmul(side(0.4 * fl * (1 if s == 'L' else -1)), pitch(0.15 * fl))
            w = 'wing.' + s
            if w in sk.parent: Q[w] = pitch(0.04 * math.sin(ph * 2)) if name != 'walk' else pitch(0.06 * math.sin(ph * 2))
        sw = (0.35 if name in ('idle', 'graze') else 0.15) * math.sin(ph * (2 if name != 'idle' else 3))
        for k in range(1, 6):
            tb = 'tail%d' % k
            if tb in sk.parent:
                Q[tb] = side(sw * (0.4 + 0.3 * k) * (1 if not bird else 0.3)) if aid not in ('dog', 'goat') else side(0.25 * math.sin(ph * (4 if name != 'idle' else 6)) * (0.5 + 0.3 * k))
        # ---- legs
        W = sk.world(Q, Lc)
        if bird:
            for s, off in (('L', 0.0), ('R', 0.5)):
                leg_pose(sk, Q, W, rest, ('thigh.' + s, 'shin.' + s, 'shank.' + s, 'toes.' + s), (t + off) % 1.0 if name == 'walk' else None, v, T, duty, name, bird=True, LC=Lc)
        else:
            offs = {'walk': {'hind.L': 0.0, 'front.L': 0.25, 'hind.R': 0.5, 'front.R': 0.75}, 'trot': {'front.L': 0.0, 'hind.R': 0.0, 'front.R': 0.5, 'hind.L': 0.5}}.get(name)
            for leg in ('front', 'hind'):
                for s in 'LR':
                    names = tuple((b + '.' + s) if b else None for b in LEGS[leg])
                    p = (t + offs[leg + '.' + s]) % 1.0 if offs else None
                    if name == 'idle' and leg == 'hind': p = None
                    leg_pose(sk, Q, W, rest, names, p, v, T, duty, name, front=(leg == 'front'), LC=Lc)
        out.append((Q, Lc))
    return out, True, v

_GRAZE = {}
def graze_pose(sk, D, aid, name):
    """Neck and head pitches that bring the muzzle (beak) down to the ground, in front of the chest (cached): the neck
    swings down and the head turns back up against it, so the face hangs about vertical (as a grazing animal holds it)."""
    key = (aid, name)
    if key in _GRAZE: return _GRAZE[key]
    rest = sk.world({}); n0 = sk.head(rest, 'neck1'); reach = float(np.linalg.norm(sk.tail(rest, 'head') - n0))
    target = 0.01 if aid == 'chicken' else (0.12 * reach if name == 'sniff' else 0.06 * reach)
    best = None
    for sgn in (-1.0, 1.0):                                                          # (bone axes may point either way)
        for a in np.linspace(0.0, 2.6, 66):
            for h in np.linspace(-1.2, 0.8, 41):
                ang = (sgn * a * 0.6, sgn * a * 0.4, sgn * h)
                W = sk.world({'neck1': pitch(ang[0]), 'neck2': pitch(ang[1]), 'head': pitch(ang[2])}); tip = sk.tail(W, 'head'); poll = sk.head(W, 'head')
                if n0[1] - tip[1] < 0.35 * reach: continue                            # the front is -y: the muzzle well ahead of the neck root
                if tip[1] - poll[1] > 0.08 * reach: continue                          # and not tucked back behind the poll
                err = abs(tip[2] - target) + 0.03 * a + 0.04 * abs(h)
                if best is None or err < best[0]: best = (err, ang)
    _GRAZE[key] = best[1] if best else (0.0, 0.0, 0.0); return _GRAZE[key]

def leg_pose(sk, Q, W, rest, names, p, v, T, duty, clip, front=True, bird=False, LC=None):
    """Pose one leg: the foot follows the ground (stance) or a swing arc; joints by planar IK."""
    if bird: sc_, up, lo_, can, foot = None, names[0], names[1], names[2], names[3]
    else: sc_, up, lo_, can, foot = names
    # rest positions (world) of the joints
    top = sk.head(rest, up); toe0 = sk.tail(rest, foot); fet0 = sk.head(rest, foot); L1 = sk.len[up]; L2 = sk.len[lo_]; L3 = sk.len[can]
    stance_len = v * T * duty
    lift = (0.0 if p is None else (0.06 if not bird else 0.035) * (1.6 if clip == 'trot' else 1.0)) * (L1 + L2 + L3) / 0.9
    if p is None:
        dy, dz, flex, roll = 0.0, 0.0, 0.0, 0.0
    elif p < duty:
        s = p / duty; dy = -stance_len / 2 + stance_len * s; dz = 0.0; flex = 0.0; roll = max(0.0, (s - 0.75) / 0.25)    # foot moves back (+y) under the body
    else:
        s = (p - duty) / (1 - duty); e = 0.5 - 0.5 * math.cos(math.pi * s); dy = stance_len / 2 - stance_len * e
        dz = lift * math.sin(math.pi * s) ** 0.9; flex = math.sin(math.pi * min(1.0, s * 1.25)) ** 1.2; roll = 1.0 - s
    toe = toe0 + np.array([0.0, dy, dz])
    if sc_:                                                                           # the shoulder blade swings with the leg
        Q[sc_] = pitch(-0.12 * (dy / max(stance_len, 0.01)) if v else 0.0); W.update(sk.world(Q, LC))
    Hj = sk.head(W, up)
    # foot (pastern + hoof): rest direction, turned up at roll-off and folded in the swing
    fdir0 = toe0 - fet0; Lf = np.linalg.norm(fdir0); fa0 = math.atan2(fdir0[1], -fdir0[2])
    fa = fa0 + (0.0 if p is None else (-0.5 * roll if p < duty else 0.0) + (0.9 if front else 0.6) * flex * (1 if not bird else -0.8))
    fet = toe - Lf * np.array([0.0, math.sin(fa), -math.cos(fa)])
    cdir0 = fet0 - sk.head(rest, can); ca0 = math.atan2(cdir0[1], -cdir0[2])
    ca = ca0 + (0.0 if p is None else ((1.1 if front else 0.45) * flex * (1 if not bird else -0.6)))
    K = fet - L3 * np.array([0.0, math.sin(ca), -math.cos(ca)])
    # knee/elbow side from the rest pose
    mid0 = sk.head(rest, lo_); a0 = top; k0 = sk.head(rest, can); u = (k0 - a0); u /= np.linalg.norm(u)
    bend = 1 if (np.cross(u, mid0 - a0)[0]) > 0 else -1
    J = ik2(Hj, K, L1, L2, 1)
    Jb = ik2(Hj, K, L1, L2, -1)
    def side_of(Jx): return np.sign(np.cross((K - Hj) / (np.linalg.norm(K - Hj) or 1), Jx - Hj)[0])
    if side_of(J) != bend: J = Jb
    sk.aim(Q, W, up, J - Hj); W.update(sk.world(Q, LC))
    sk.aim(Q, W, lo_, K - J); W.update(sk.world(Q, LC))
    sk.aim(Q, W, can, fet - K); W.update(sk.world(Q, LC))
    sk.aim(Q, W, foot, toe - fet); W.update(sk.world(Q, LC))

def main(ids):
    cat_path = os.path.join(OUT, 'catalogue.json'); cat = {}
    if os.path.exists(cat_path):
        try: cat = {e['id']: e for e in json.load(open(cat_path)).get('animals', [])}
        except Exception: cat = {}
    for aid in ids: cat[aid] = build_animal(aid)
    json.dump(dict(about='Animals made by pipeline/animals.py: procedural, skinned, with in-place clips. Head towards local -Y (glTF +Z); origin on the ground under the body.',
                   animals=[cat[k] for k in SPEC if k in cat]), open(cat_path, 'w'), indent=1)
    print('catalogue: %d animals -> %s' % (len(cat), cat_path))

if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('-')]
    bad = [a for a in args if a not in SPEC]
    if bad: raise SystemExit('unknown animals: %s' % ', '.join(bad))
    main(args or list(SPEC))
