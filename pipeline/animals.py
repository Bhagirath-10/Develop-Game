"""Village and town animals: zebu cow, bullock and calf, goat, village dog, hen and horse, made here from nothing (no
downloads, no scans), skinned to a small skeleton and animated by procedural clips.  Run with Blender as a module:

    /home/user/bl/venv/bin/python pipeline/animals.py              all animals
    /home/user/bl/venv/bin/python pipeline/animals.py cow dog      only these

What it makes (pipeline/out/animals/):
  <id>.glb        armature '<id>_skeleton' with two skinned meshes '<id>_LOD0' and '<id>_LOD1' (one material: baked base
                  colour, normal map and metallic-roughness textures; the occlusion / roughness / metal map is packed
                  R = AO, G = roughness, B = metal as for the props) and one glTF animation per clip; the clip facts
                  (frames, seconds, loop, speed in m/s) are in each animation's extras and in the scene extras
                  'rathayuga_animal'.
  catalogue.json  every animal: id, roster id (game/characters/roster.json), size, LOD triangles, bones, clips.

Clips, all at 30 frames a second and in place (the game moves the animal at the clip's speed; the feet stand still on
the ground in a walk at that speed):
    idle    loop 8 s: breathing, a slow look round, ear flicks, tail swish, weight shift
    walk    loop, one stride: four-beat lateral walk (left hind, left fore, right hind, right fore) with the head nodding
            twice a stride, hips rolling and the tail swinging; the hen steps left-right with the head held still and
            thrust forward
    trot    loop (horse, dog, goat): diagonal pairs, a short flight
    graze   loop 6 s (cattle, horse, goat): one fore foot forward, the neck lowered from its root to the withers so the
            muzzle crops the ground ahead of the hooves, tugs, a slow sweep, chewing
    sniff   loop 5 s (dog): nose along the ground, side to side
    peck    loop 3 s (hen): three quick pecks, look up

How an animal is made (from real proportions: Hariana / Kankrej zebu, a slim long-eared Indian goat, the Indian pariah
dog, the red junglefowl hen, a Marwari / Kathiawari horse):
  1. the torso, neck, head (a long skull in its own tilted frame: forehead line, deep jaw, muzzle), the legs (separate
     side width and front / back depth along the leg, so a cannon is flat with its tendon behind) and the tail are
     lofted from the species tables; hooves (cloven claws, a horse's single hoof, a dog's toes and pads) are modelled;
     muscle masses (shoulder, forearm, thigh, gaskin, hump, brisket, jowls, udder) are added as ellipsoids;
  2. the whole is joined by a voxel remesh into one closed skin and smoothed;
  3. the skin is sculpted by code: bone landmarks pushed out (hook and pin bones, spine, shoulder blade, elbow, hock,
     stifle, brow), hollows pushed in (flank hollow, jugular groove, nostrils, mouth line), ribs and skin folds rippled;
     the big forms reach the game mesh, the fine ones only the dense skin that the normal map is baked from;
  4. thin parts stay separate pieces on the same mesh: ears (cupped, thick-rimmed leaves), eyeballs with eyelids,
     horns, the tail switch, mane and tail hair, the hen's comb, wattles, beak, feathers and toes;
  5. the coat is a procedural material (region colours, hair streaks that run back along the body and down the legs,
     dust on the lower legs, wet nose, glossy eyes) baked into base colour, roughness and AO maps; the normal map comes
     from the sculpted skin plus the hair relief;
  6. weights from the distance to each bone, scaled by the flesh round that bone, kept to one side for the legs, then
     smoothed over the mesh so joints bend softly.

Axes as for the props: Blender z up, the animal's head towards -Y (glTF +Z), origin on the ground under the middle of
the body.  The skeleton's leg, spine, neck, head and tail bones have their x axis along the animal's left-right axis, so
a pitch is a turn about the bone's x axis.

SPEC is plain data (no Blender needed); tests/test_life.py reads it (max_tris: the LOD0 triangle budget)."""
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
    'cow':     dict(roster='cow', name='Zebu cow (Hariana type, white-grey)', tris=11600, max_tris=12000, tex=1024, voxel=0.0075, clips=['idle', 'walk', 'graze'], walk=(1.05, 1.25), zones=['courtyard', 'house_front', 'village', 'field_edge', 'river_bank', 'well_square', 'market_street']),
    'bullock': dict(roster='ox_draught', name='Zebu bullock (draught ox, Kankrej type)', tris=11600, max_tris=12000, tex=1024, voxel=0.008, clips=['idle', 'walk', 'graze'], walk=(1.0, 1.35), zones=['house_front', 'gate', 'field_edge', 'market_street', 'village', 'courtyard']),
    'calf':    dict(roster='cow', name='Zebu calf', tris=7700, max_tris=8000, tex=1024, voxel=0.0048, clips=['idle', 'walk', 'graze'], walk=(0.9, 0.9), zones=['courtyard', 'village', 'field_edge', 'river_bank', 'market_street']),
    'goat':    dict(roster='goat', name='Goat (Indian, long ears)', tris=7700, max_tris=8000, tex=1024, voxel=0.0042, clips=['idle', 'walk', 'trot', 'graze'], walk=(0.9, 0.8), trot=(2.0, 0.5), zones=['courtyard', 'village', 'field_edge', 'house_front']),
    'dog':     dict(roster='dog_village', name='Village dog (Indian pariah type)', tris=7700, max_tris=8000, tex=1024, voxel=0.0036, clips=['idle', 'walk', 'trot', 'sniff'], walk=(0.85, 0.6), trot=(2.2, 0.4), reach=0.2, heel=1.0, uv_angle=66, slivers=True, zones=['house_front', 'market_street', 'village', 'gate', 'well_square', 'field_edge']),
    'chicken': dict(roster='junglefowl', name='Village hen (red junglefowl type)', tris=3850, max_tris=4000, tex=512, voxel=0.0022, clips=['idle', 'walk', 'peck'], walk=(0.45, 0.5), zones=['courtyard', 'village', 'house_front']),
    'horse':   dict(roster='horse_riding', name='Horse (bay, riding / chariot; Marwari type)', tris=11600, max_tris=12000, tex=1024, voxel=0.008, clips=['idle', 'walk', 'trot', 'graze'], walk=(1.6, 1.1), trot=(3.6, 0.72), zones=['gate', 'school_of_arms', 'market_street']),
}

# ================================================================ table helpers (metres; f = forward, z = up, x = left)
def B(x, f, z): return (x, -f, z)                                       # table frame -> Blender (head towards -Y)
def Bv(v): return np.array([v[0], -v[1], v[2]], float)
def unit(v):
    v = np.asarray(v, float); n = np.linalg.norm(v); return v / n if n > 1e-12 else v

class Tab:
    """An animal table at scale s: everything is written at s = 1 and scaled here.  Sculpt marks, paint masks and
    muscle masses are lists of dicts in table coordinates."""
    def __init__(t, s=1.0):
        t.s = s; t.D = dict(ell=[], marks=[], paint=[], rough=[], scale=s)
    def sc(t, v): return tuple(c * t.s for c in v) if isinstance(v, (tuple, list)) else v * t.s
    def rows(t, rows, n):                                                       # scale the first n numbers of each row
        return [tuple(c * t.s for c in r[:n]) + tuple(r[n:]) for r in rows]
    # ---- head frame: s along the face from the back of the skull, t towards the forehead (dorsal), x to the side
    def head(t, O, ang, L, prof, k=1.0):
        t.h0 = dict(O=O, ang=math.radians(ang), L=L * k, k=k)
        t.D['head'] = dict(O=t.sc(O), ang=math.radians(ang), L=L * k * t.s, prof=[tuple(c * k * t.s for c in r[:4]) + tuple(r[4:]) for r in prof])
    def hp(t, sa, ta, x=0.0):                                                  # head-local -> table (unscaled)
        H = t.h0; a = H['ang']; k = H['k']
        return (x * k, H['O'][0] + (sa * math.cos(a) + ta * math.sin(a)) * k, H['O'][1] + (-sa * math.sin(a) + ta * math.cos(a)) * k)
    def hdir(t, sa, ta, x=0.0):                                                # head-local direction -> table
        a = t.h0['ang']; return (x, sa * math.cos(a) + ta * math.sin(a), -sa * math.sin(a) + ta * math.cos(a))
    # ---- muscle masses (joined by the remesh)
    def ell(t, c, r, pitch=0.0, mirror=True):
        t.D['ell'].append(dict(c=t.sc(c), r=t.sc(r), pitch=math.radians(pitch), mirror=mirror))
    def mus(t, c, r, a):                                                       # a muscle mass: a smooth bulge of the skin
        t.bump(c, r, a)
    def hell(t, sa, ta, x, r):                                                 # an ellipsoid in the head frame (r: side, along, dorsal)
        k = t.h0['k']; t.D['ell'].append(dict(c=t.sc(t.hp(sa, ta, x)), r=t.sc(tuple(c * k for c in r)), pitch=-t.h0['ang'], mirror=True))
    # ---- sculpt marks (fine: only on the dense skin, so only in the normal map)
    def bump(t, c, r, a, fine=False):
        r = r if isinstance(r, (tuple, list)) else (r, r, r)
        t.D['marks'].append(dict(k='bump', c=t.sc(c), r=t.sc(r), a=a * t.s, fine=fine))
    def hbump(t, sa, ta, x, r, a, fine=False):
        k = t.h0['k']; r = r if isinstance(r, (tuple, list)) else (r, r, r); t.bump(t.hp(sa, ta, x), tuple(c * k for c in r), a * k, fine)
    def line(t, pts, r, a, fine=False):
        t.D['marks'].append(dict(k='line', pts=[t.sc(p) for p in pts], r=r * t.s, a=a * t.s, fine=fine))
    def ribs(t, c, R, sp, a, slant=0.0, fine=False):
        t.D['marks'].append(dict(k='ribs', c=t.sc(c), R=t.sc(R), sp=sp * t.s, a=a * t.s, slant=slant, fine=fine))
    def folds(t, c, R, axis, sp, a, fine=True):
        t.D['marks'].append(dict(k='folds', c=t.sc(c), R=t.sc(R), axis=tuple(unit(axis)), sp=sp * t.s, a=a * t.s, fine=fine))
    # ---- coat paint (masks in table coordinates, mirrored left / right)
    def m_ell(t, c, r, soft=0.6):
        r = r if isinstance(r, (tuple, list)) else (r, r, r); return ('ell', t.sc(c), t.sc(r), soft)
    def m_below(t, z0, z1): return ('below', z0 * t.s, z1 * t.s)          # 1 below z0, 0 above z1
    def m_above(t, z0, z1): return ('above', z0 * t.s, z1 * t.s)          # 0 below z0, 1 above z1
    def m_ahead(t, f0, f1): return ('ahead', f0 * t.s, f1 * t.s)          # 0 behind f0, 1 ahead of f1
    def m_side(t, x0, x1): return ('side', x0 * t.s, x1 * t.s)            # 0 nearer the middle than x0, 1 beyond x1
    def m_noise(t, scale, lo, hi, det=4): return ('noise', scale / t.s, lo, hi, det)
    def paint(t, mask, col, amt=1.0): t.D['paint'].append((mask, tuple(col), amt))
    def rough(t, mask, val, amt=1.0): t.D['rough'].append((mask, val, amt))

def hoof_spec(kind, h, L, w, gap=0.0, slope=0.6): return dict(kind=kind, h=h, L=L, w=w, gap=gap, slope=slope)

# ================================================================ zebu cattle
def zebu(k=1.0, hump=1.0, horns='cow', udder=True, calf=False, dew=1.0, neck=1.0, sheath=False):
    t = Tab(k); D = t.D; nk = neck
    D['torso'] = t.rows([(-0.86, 1.16, 1.04, 0.05, 0.9, 0.9, 0.5), (-0.82, 1.21, 0.88, 0.115, 0.9, 0.8, 0.55), (-0.74, 1.255, 0.78, 0.17, 0.95, 0.75, 0.6),
                         (-0.62, 1.285, 0.75, 0.21, 1.0, 0.75, 0.62), (-0.50, 1.295, 0.74, 0.225, 1.0, 0.8, 0.6), (-0.36, 1.275, 0.66, 0.25, 0.95, 0.85, 0.52),
                         (-0.20, 1.265, 0.60, 0.275, 0.9, 0.85, 0.47), (-0.02, 1.265, 0.585, 0.285, 0.85, 0.85, 0.45), (0.14, 1.275, 0.60, 0.27, 0.8, 0.8, 0.48),
                         (0.28, 1.29, 0.62, 0.235, 0.7, 0.75, 0.5), (0.42, 1.27, 0.64, 0.205, 0.6, 0.7, 0.53), (0.54, 1.18, 0.67, 0.175, 0.6, 0.7, 0.55),
                         (0.64, 1.04, 0.72, 0.13, 0.6, 0.7, 0.55), (0.70, 0.93, 0.78, 0.06, 0.6, 0.7, 0.55)], 4)
    D['neck'] = t.rows([(0.40, 1.03, 0.19 * nk, 0.24, 0.27, 0.7, 0.8), (0.56, 1.05, 0.165 * nk, 0.19 * nk, 0.22 * nk, 0.7, 0.8), (0.72, 1.08, 0.13 * nk, 0.145 * nk, 0.16 * nk, 0.75, 0.8),
                        (0.85, 1.10, 0.10 * nk, 0.115, 0.12, 0.8, 0.8), (0.94, 1.12, 0.085, 0.095, 0.095, 0.85, 0.8)], 5)
    hk = 1.22 if calf else 1.0
    t.head((0.98, 1.13), 52 if not calf else 45, 0.50, [(0.00, 0.075, 0.075, 0.072, 0.85, 0.85), (0.04, 0.09, 0.12, 0.092, 0.85, 0.8), (0.10, 0.095, 0.15, 0.104, 0.85, 0.75),
                                       (0.17, 0.088, 0.14, 0.098, 0.8, 0.7), (0.25, 0.076, 0.105, 0.080, 0.8, 0.7), (0.33, 0.066, 0.082, 0.068, 0.8, 0.7),
                                       (0.41, 0.062, 0.072, 0.072, 0.85, 0.7), (0.47, 0.062, 0.07, 0.084, 0.9, 0.72), (0.50, 0.05, 0.055, 0.078, 0.92, 0.75),
                                       (0.518, 0.024, 0.026, 0.055, 0.95, 0.8)] if not calf else
           [(0.00, 0.075, 0.075, 0.072, 0.85, 0.85), (0.04, 0.095, 0.115, 0.094, 0.85, 0.8), (0.10, 0.10, 0.135, 0.104, 0.85, 0.75), (0.17, 0.088, 0.12, 0.094, 0.8, 0.7),
            (0.24, 0.074, 0.09, 0.076, 0.8, 0.7), (0.31, 0.066, 0.075, 0.068, 0.85, 0.7), (0.37, 0.062, 0.066, 0.07, 0.9, 0.7), (0.40, 0.046, 0.05, 0.06, 0.9, 0.75), (0.415, 0.02, 0.022, 0.032, 0.9, 0.8)], k=hk)
    L = 0.50 if not calf else 0.40; m = L                                       # muzzle s
    if dew > 0:                                                                 # dewlap: a deep thin fold under the neck, back to front
        D['dewlap'] = t.rows([(0.48, 0.66, 0.02, 0.03, 0.02), (0.56, 0.70, 0.03, 0.05, 0.05 * dew), (0.64, 0.76, 0.035, 0.06, 0.09 * dew), (0.74, 0.84, 0.035, 0.06, 0.09 * dew),
                              (0.84, 0.92, 0.03, 0.05, 0.06 * dew), (0.93, 0.98, 0.02, 0.03, 0.03)], 5)
    F = dict(x=0.15, pts=[(0.40, 1.18), (0.60, 0.94), (0.46, 0.67), (0.48, 0.38), (0.49, 0.12), (0.51, 0.065), (0.56, 0.0)],
             flesh=[(0.57, 0.92, 0.055, 0.09, 0.09), (0.50, 0.78, 0.065, 0.09, 0.095), (0.465, 0.65, 0.07, 0.08, 0.075), (0.47, 0.55, 0.058, 0.066, 0.05),
                    (0.477, 0.46, 0.044, 0.05, 0.038), (0.48, 0.39, 0.047, 0.048, 0.044), (0.483, 0.33, 0.037, 0.034, 0.04), (0.486, 0.23, 0.031, 0.029, 0.037),
                    (0.488, 0.16, 0.034, 0.032, 0.04), (0.49, 0.115, 0.04, 0.036, 0.044), (0.50, 0.08, 0.035, 0.033, 0.033), (0.51, 0.06, 0.033, 0.03, 0.03)])
    Hd = dict(x=0.15, pts=[(-0.56, 1.02), (-0.40, 0.74), (-0.67, 0.50), (-0.62, 0.12), (-0.60, 0.065), (-0.55, 0.0)],
              flesh=[(-0.55, 0.98, 0.07, 0.12, 0.13), (-0.48, 0.86, 0.085, 0.11, 0.14), (-0.45, 0.75, 0.085, 0.075, 0.13), (-0.51, 0.65, 0.058, 0.05, 0.085),
                     (-0.59, 0.56, 0.042, 0.035, 0.05), (-0.645, 0.50, 0.043, 0.038, 0.055), (-0.64, 0.42, 0.035, 0.034, 0.04), (-0.632, 0.28, 0.031, 0.031, 0.035),
                     (-0.626, 0.17, 0.034, 0.033, 0.038), (-0.62, 0.115, 0.04, 0.037, 0.043), (-0.61, 0.08, 0.035, 0.033, 0.033), (-0.60, 0.06, 0.033, 0.03, 0.03)])
    for leg in (F, Hd): D['front' if leg is F else 'hind'] = dict(x=leg['x'] * k, pts=t.rows(leg['pts'], 2), flesh=t.rows(leg['flesh'], 5))
    D['hoof'] = dict(hoof_spec('cloven', 0.065 * k, 0.10 * k, 0.026 * k, 0.006 * k, 0.75))
    D['tail'] = t.rows([(-0.82, 1.22, 0.035), (-0.87, 1.08, 0.026), (-0.89, 0.86, 0.019), (-0.90, 0.64, 0.016), (-0.90, 0.46, 0.014)], 3)
    D['switch'] = dict(L=0.26 * k, r=0.016 * k, n=9)
    # muscle masses
    t.mus((0.17, 0.50, 0.96), (0.09, 0.15, 0.20), 0.028); t.mus((0.16, 0.43, 0.76), (0.08, 0.09, 0.10), 0.022); t.mus((0.152, 0.48, 0.58), (0.06, 0.06, 0.09), 0.012)
    t.mus((0.18, -0.60, 0.98), (0.10, 0.18, 0.20), 0.03); t.mus((0.12, -0.76, 0.88), (0.08, 0.07, 0.14), 0.022); t.mus((0.15, -0.53, 0.66), (0.05, 0.07, 0.08), 0.012)
    t.ell((0.0, 0.62, 0.76), (0.10, 0.09, 0.10), mirror=False); t.ell((0.0, -0.82, 1.21), (0.055, 0.06, 0.04), mirror=False)
    if hump > 0:
        t.ell((0.0, 0.42, 1.16 + 0.06 * hump), (0.13 * hump ** 0.35, 0.17 * hump ** 0.4, 0.12 + 0.06 * hump), 25, mirror=False)
        t.ell((0.0, 0.30, 1.19 + 0.02 * hump), (0.15, 0.20, 0.10 + 0.02 * hump), -10, mirror=False)
    if udder:
        t.ell((0.0, -0.42, 0.66), (0.11, 0.13, 0.08), mirror=False)
        for f_ in (-0.37, -0.47): t.ell((0.045, f_, 0.585), (0.013, 0.013, 0.034))
    if sheath:
        t.ell((0.0, 0.10, 0.59), (0.03, 0.13, 0.035), 12, mirror=False); t.ell((0.0, 0.21, 0.565), (0.02, 0.03, 0.035), mirror=False)
    # head masses
    t.hell(0.13, -0.075, 0.07, (0.032, 0.08, 0.065)); t.hell(m * 0.95, 0.0, 0.0, (0.082, 0.045, 0.064)); t.hell(m * 0.88, -0.06, 0.0, (0.035, 0.04, 0.025))
    t.hell(0.03, 0.01, 0.075, (0.028, 0.03, 0.028))
    if not calf: t.hell(0.0, 0.07, 0.0, (0.06, 0.04, 0.035))                 # the zebu poll
    # sculpt: bones out, hollows in
    t.bump((0.21, -0.50, 1.27), (0.055, 0.06, 0.05), 0.03); t.bump((0.085, -0.81, 1.17), 0.04, 0.022)
    t.line([(0.0, -0.45, 1.30), (0.0, -0.80, 1.21)], 0.04, 0.012); t.line([(0.0, 0.22, 1.30), (0.0, -0.45, 1.29)], 0.022, 0.008)
    t.bump((0.24, -0.36, 1.12), (0.06, 0.10, 0.09), -0.035); t.bump((0.13, -0.48, 1.29), (0.05, 0.08, 0.04), -0.012); t.bump((0.17, -0.67, 1.22), (0.05, 0.08, 0.05), -0.015)
    t.line([(0.20, -0.43, 1.02), (0.17, -0.44, 0.78)], 0.02, -0.012)
    t.ribs((0.27, 0.0, 0.88), (0.2, 0.2, 0.16), 0.075, 0.0025 * (0.22 if calf else 1.0), 0.3)
    t.line([(0.20, 0.37, 1.20), (0.21, 0.57, 0.97)], 0.022, 0.011); t.line([(0.20, 0.30, 1.18), (0.22, 0.42, 0.90)], 0.03, -0.008)
    t.bump((0.17, 0.64, 0.93), 0.045, 0.015); t.bump((0.15, 0.40, 0.68), (0.04, 0.04, 0.05), 0.02); t.bump((0.20, 0.30, 0.70), 0.06, -0.012)
    t.bump((0.15, 0.50, 0.39), 0.03, 0.006); t.bump((0.15, -0.69, 0.52), 0.03, 0.015); t.bump((0.19, -0.41, 0.77), 0.045, 0.015)
    t.line([(0.11, 0.90, 1.03), (0.15, 0.55, 0.92)], 0.025, -0.008)
    t.hbump(0.10, 0.075, 0.085, 0.03, 0.008); t.hbump(0.06, 0.04, 0.09, 0.03, -0.006)
    t.hbump(m, 0.018, 0.034, 0.014, -0.013); t.line([t.hp(m * 0.86, -0.045, 0.055), t.hp(m * 1.02, -0.03, 0.045)], 0.008, -0.006)
    t.line([t.hp(0.15, 0.09, 0.0), t.hp(m * 0.9, 0.06, 0.0)], 0.025, 0.004)
    t.folds((0.12, 0.72, 1.05), (0.14, 0.2, 0.18), (0, 1, 0.3), 0.045, 0.003); t.folds((0.03, 0.72, 0.80), (0.06, 0.25, 0.15), (0, 1, 0), 0.05, 0.004)
    t.folds((0.17, 0.36, 0.70), (0.08, 0.06, 0.08), (0, 1, -0.3), 0.025, 0.003); t.folds((0.08, 0.98, 1.0), (0.08, 0.08, 0.08), (0, 1, 0.5), 0.03, 0.002)
    if udder: t.line([(0.12, 0.30, 0.64), (0.14, -0.25, 0.62)], 0.012, 0.005, fine=True)
    # thin parts
    ex = 0.86 * 0.104
    D['eyes'] = dict(c=t.sc(t.hp(0.115, 0.035, ex)), r=0.018 * k * (1.15 if calf else 1.0), out=(1.0, 0.3, 0.1), open=(44, 22))
    D['ears'] = dict(root=t.sc(t.hp(0.03, 0.01, 0.08)), dir=(1.0, -0.3, -0.95) if not calf else (1.0, -0.25, -0.6), L=(0.20 if not calf else 0.13) * k * hk, W=0.062 * k * hk * (1.1 if calf else 1.0),
                     shape='leaf', plane=(0, 1, 0), open=(0.2, 0.7, -0.7), cup=0.55, droop=0.25, thick=0.009 * k)
    if horns == 'cow': D['horns'] = dict(root=t.sc(t.hp(0.0, 0.06, 0.06)), pts=[(0, 0, 0), (0.045, -0.01, 0.035), (0.075, -0.02, 0.08), (0.08, -0.01, 0.12), (0.07, 0.01, 0.15)], r=(0.026, 0.006))
    if horns == 'bullock': D['horns'] = dict(root=t.sc(t.hp(0.0, 0.06, 0.065)), pts=[(0, 0, 0), (0.07, -0.01, 0.05), (0.13, -0.03, 0.13), (0.155, -0.03, 0.23), (0.14, 0.0, 0.32), (0.10, 0.05, 0.39)], r=(0.042, 0.008))
    if horns:
        D['horns']['pts'] = [t.sc(p) for p in D['horns']['pts']]; D['horns']['r'] = t.sc(D['horns']['r'])
    D['poll'] = t.sc(t.hp(0.0, 0.075)[1:]); D['muzzle'] = t.sc(t.hp(m, 0.0)[1:])
    return t

def zebu_paint(t, aid):
    D = t.D; hp = t.hp; m = 0.40 if aid == 'calf' else 0.50
    if aid == 'cow':
        C = dict(base=(0.42, 0.405, 0.375), shade=(0.12, 0.118, 0.114), fq=0.75, hq=0.35)
    elif aid == 'bullock':
        C = dict(base=(0.33, 0.325, 0.31), shade=(0.045, 0.045, 0.045), fq=0.9, hq=0.7)
    else:
        C = dict(base=(0.30, 0.18, 0.105), shade=(0.17, 0.095, 0.05), fq=0.35, hq=0.0)
    D['coat'] = dict(base=C['base'], rough=0.8, hair=0.45, bump=0.4, dust=(0.18, 0.40), belly_z=0.60)
    fq = ('max', ('mul', t.m_ahead(0.18, 0.42), t.m_above(0.80, 1.05)), t.m_ell((0.0, 0.40, 1.30), (0.3, 0.3, 0.3), 0.7))
    t.paint(('mul', fq, ('inv', t.m_ell(hp(0.3, 0.0, 0.0), (0.2, 0.35, 0.3), 0.6)), t.m_noise(3.0, 0.0, 0.45)), C['shade'], C['fq'])
    if C['hq']: t.paint(('mul', ('inv', t.m_ahead(-0.66, -0.42)), t.m_above(0.70, 1.0), t.m_side(0.0, 0.12)), C['shade'], C['hq'])
    t.paint(('mul', t.m_ell((0.0, 0.70, 0.78), (0.1, 0.30, 0.22), 0.7), ('inv', t.m_above(0.9, 1.0))), C['base'], 0.5)              # pale dewlap and brisket
    if aid == 'calf':
        t.paint(('mul', t.m_below(0.42, 0.56), ('inv', t.m_side(0.12, 0.2))), (0.58, 0.45, 0.30), 0.7)
        t.paint(t.m_below(0.30, 0.42), (0.55, 0.44, 0.32), 0.6)
    else:
        t.paint(('mul', t.m_below(0.66, 0.78), ('inv', t.m_side(0.14, 0.24))), tuple(min(1, c * 1.12) for c in C['base']), 0.25)
        grime = (0.12, 0.10, 0.08)
        t.paint(('mul', t.m_below(0.68, 0.84), ('inv', t.m_side(0.20, 0.30)), t.m_noise(5.0, 0.2, 0.6)), grime, 0.7)                 # grimy belly and lower flanks
        t.paint(('mul', t.m_ell((0.15, 0.48, 0.40), (0.07, 0.08, 0.10), 0.6), t.m_noise(9.0, 0.1, 0.55)), (0.07, 0.06, 0.05), 0.9)    # calloused knees
        t.paint(('mul', t.m_ell((0.15, -0.67, 0.50), (0.07, 0.09, 0.11), 0.6), t.m_noise(9.0, 0.1, 0.55)), (0.07, 0.06, 0.05), 0.85)  # hocks
        dung = ('mul', ('max', t.m_ell((0.13, -0.76, 0.80), (0.12, 0.14, 0.30), 0.8), t.m_ell((0.0, -0.85, 0.92), (0.09, 0.08, 0.26), 0.8)), t.m_noise(5.0, 0.35, 0.55))
        t.paint(dung, (0.075, 0.06, 0.035), 0.9)                                                                                   # dung on the hindquarters
    if aid != 'calf': t.paint(t.m_ell(hp(m * 0.25, 0.08, 0.0), (0.1, 0.12, 0.1), 0.8), C['shade'], 0.45)                              # grey forehead
    t.paint(t.m_ell(hp(0.115, 0.035, 0.094), (0.055, 0.06, 0.05), 0.6), (0.025, 0.023, 0.022), 1.0)                               # dark round the eyes
    t.paint(t.m_ell(hp(m * 0.97, 0.0, 0.0), (0.15, 0.12, 0.14), 0.45), (0.022, 0.02, 0.019) if aid != 'calf' else (0.08, 0.055, 0.045), 1.0)  # muzzle
    t.paint(t.m_ell(hp(m, 0.018, 0.034), 0.016, 0.4), (0.006, 0.005, 0.005), 1.0)
    t.paint(t.m_ell(hp(0.0, 0.0, 0.0), (0.12, 0.14, 0.14), 0.6), C['shade'], 0.3)                                                     # ear bases and poll
    if D.get('switch'): t.paint(t.m_ell((0.0, -0.9, 0.5), (0.04, 0.05, 0.08), 0.5), (0.02, 0.018, 0.017), 1.0)
    if aid == 'cow':
        t.paint(t.m_ell((0.0, -0.42, 0.63), (0.14, 0.17, 0.12), 0.6), (0.40, 0.28, 0.25), 0.75)
    t.paint(('mul', t.m_ell((0.0, -0.78, 0.95), (0.16, 0.12, 0.3), 0.8), t.m_noise(6.0, 0.4, 0.7)), (0.16, 0.13, 0.09), 0.45)        # dung stains
    hz = 0.065 * t.s
    t.paint(('below', hz, hz + 0.012 * t.s), (0.025, 0.022, 0.02), 1.0)                                                               # hooves
    t.rough(t.m_ell(hp(m * 0.98, 0.0, 0.0), (0.13, 0.1, 0.12), 0.5), 0.3); t.rough(('below', hz, hz + 0.01 * t.s), 0.45)

# ================================================================ horse (Marwari / Kathiawari type, bay)
def horse_tab():
    t = Tab(1.0); D = t.D
    D['torso'] = t.rows([(-0.89, 1.36, 1.17, 0.06, 0.9, 0.85, 0.5), (-0.85, 1.42, 1.00, 0.13, 0.9, 0.75, 0.55), (-0.75, 1.46, 0.93, 0.195, 0.95, 0.7, 0.58),
                         (-0.61, 1.475, 0.92, 0.225, 1.0, 0.72, 0.6), (-0.47, 1.455, 0.90, 0.235, 1.0, 0.8, 0.58), (-0.32, 1.42, 0.84, 0.24, 0.95, 0.85, 0.52),
                         (-0.16, 1.40, 0.79, 0.25, 0.9, 0.85, 0.48), (0.02, 1.40, 0.775, 0.25, 0.85, 0.85, 0.47), (0.18, 1.43, 0.785, 0.235, 0.75, 0.8, 0.5),
                         (0.32, 1.49, 0.81, 0.205, 0.55, 0.75, 0.52), (0.46, 1.45, 0.86, 0.185, 0.5, 0.7, 0.55), (0.60, 1.33, 0.92, 0.16, 0.55, 0.7, 0.55),
                         (0.70, 1.21, 0.98, 0.12, 0.6, 0.7, 0.55), (0.76, 1.11, 1.04, 0.05, 0.6, 0.7, 0.55)], 4)
    D['neck'] = t.rows([(0.42, 1.24, 0.16, 0.25, 0.26, 0.6, 0.8), (0.58, 1.38, 0.125, 0.21, 0.20, 0.55, 0.8), (0.73, 1.56, 0.095, 0.16, 0.15, 0.55, 0.8),
                        (0.86, 1.73, 0.08, 0.125, 0.11, 0.6, 0.8), (0.95, 1.85, 0.072, 0.10, 0.085, 0.7, 0.8)], 5)
    t.head((0.98, 1.87), 62, 0.58, [(0.00, 0.065, 0.08, 0.068, 0.8, 0.85), (0.05, 0.08, 0.15, 0.09, 0.85, 0.85), (0.12, 0.085, 0.16, 0.10, 0.85, 0.75),
                                    (0.20, 0.075, 0.13, 0.086, 0.8, 0.7), (0.30, 0.06, 0.085, 0.066, 0.8, 0.7), (0.40, 0.055, 0.065, 0.056, 0.8, 0.7),
                                    (0.48, 0.056, 0.06, 0.056, 0.85, 0.7), (0.54, 0.056, 0.064, 0.063, 0.9, 0.7), (0.575, 0.036, 0.046, 0.046, 0.9, 0.75), (0.59, 0.012, 0.016, 0.02, 0.9, 0.8)])
    m = 0.575
    D['front'] = dict(x=0.14, pts=t.rows([(0.36, 1.40), (0.66, 1.10), (0.50, 0.86), (0.53, 0.50), (0.54, 0.16), (0.575, 0.085), (0.62, 0.0)], 2),
                      flesh=t.rows([(0.62, 1.08, 0.06, 0.09, 0.09), (0.55, 0.95, 0.07, 0.09, 0.095), (0.51, 0.84, 0.072, 0.09, 0.08), (0.515, 0.72, 0.062, 0.072, 0.052),
                                    (0.52, 0.60, 0.046, 0.05, 0.04), (0.53, 0.51, 0.046, 0.045, 0.042), (0.532, 0.44, 0.031, 0.028, 0.04), (0.535, 0.30, 0.027, 0.024, 0.038),
                                    (0.538, 0.21, 0.029, 0.028, 0.04), (0.542, 0.16, 0.037, 0.034, 0.046), (0.558, 0.115, 0.031, 0.028, 0.03), (0.572, 0.085, 0.034, 0.03, 0.03)], 5))
    D['hind'] = dict(x=0.135, pts=t.rows([(-0.60, 1.20), (-0.38, 0.96), (-0.70, 0.58), (-0.66, 0.16), (-0.625, 0.085), (-0.58, 0.0)], 2),
                     flesh=t.rows([(-0.58, 1.15, 0.08, 0.13, 0.13), (-0.50, 1.01, 0.09, 0.11, 0.15), (-0.45, 0.90, 0.09, 0.08, 0.14), (-0.55, 0.76, 0.06, 0.05, 0.09),
                                   (-0.65, 0.64, 0.044, 0.035, 0.05), (-0.69, 0.58, 0.045, 0.04, 0.056), (-0.685, 0.50, 0.032, 0.032, 0.04), (-0.675, 0.32, 0.028, 0.028, 0.037),
                                   (-0.665, 0.21, 0.03, 0.03, 0.04), (-0.66, 0.16, 0.037, 0.035, 0.046), (-0.64, 0.115, 0.031, 0.028, 0.03), (-0.626, 0.085, 0.034, 0.03, 0.03)], 5))
    D['hoof'] = dict(hoof_spec('single', 0.085, 0.13, 0.058, 0.0, 0.7))
    D['tail'] = t.rows([(-0.86, 1.38, 0.05), (-0.93, 1.28, 0.04), (-0.96, 1.15, 0.03)], 3)
    t.mus((0.16, 0.55, 1.14), (0.09, 0.16, 0.22), 0.026); t.mus((0.08, 0.70, 1.0), (0.07, 0.07, 0.10), 0.02); t.mus((0.14, 0.52, 0.76), (0.06, 0.06, 0.10), 0.012)
    t.mus((0.16, -0.62, 1.22), (0.11, 0.2, 0.22), 0.03); t.mus((0.11, -0.80, 1.10), (0.08, 0.08, 0.16), 0.025); t.mus((0.135, -0.57, 0.77), (0.05, 0.07, 0.09), 0.012)
    t.ell((0.0, -0.86, 1.38), (0.055, 0.06, 0.045), mirror=False)
    t.hell(0.08, -0.08, 0.07, (0.04, 0.08, 0.075)); t.hell(m * 0.95, 0.0, 0.0, (0.06, 0.05, 0.06)); t.hell(m * 0.9, -0.05, 0.0, (0.035, 0.04, 0.03))
    t.hell(0.0, 0.05, 0.05, (0.025, 0.025, 0.025))
    t.bump((0.20, -0.52, 1.40), (0.05, 0.06, 0.05), 0.022); t.line([(0.0, -0.45, 1.46), (0.0, -0.85, 1.40)], 0.05, 0.006)
    t.line([(0.0, 0.40, 1.50), (0.0, -0.40, 1.42)], 0.025, -0.004)
    t.bump((0.22, -0.38, 1.24), (0.05, 0.10, 0.09), -0.02); t.ribs((0.24, 0.0, 1.02), (0.2, 0.2, 0.16), 0.065, 0.0022, 0.3)
    t.line([(0.18, 0.36, 1.40), (0.20, 0.60, 1.14)], 0.025, 0.01); t.bump((0.16, 0.68, 1.10), 0.045, 0.014); t.bump((0.14, 0.44, 0.86), 0.04, 0.016)
    t.line([(0.20, -0.62, 1.32), (0.17, -0.48, 0.96)], 0.05, -0.005)                                       # the line between quarter and thigh
    t.bump((0.135, -0.72, 0.61), 0.03, 0.012); t.bump((0.18, -0.40, 0.98), 0.045, 0.012); t.bump((0.14, 0.53, 0.51), 0.03, 0.005)
    t.line([(0.08, 0.90, 1.78), (0.13, 0.55, 1.22)], 0.025, -0.008)                                       # jugular groove
    t.hbump(0.09, 0.075, 0.08, 0.03, 0.008); t.hbump(0.06, 0.06, 0.085, 0.025, -0.012)                    # brow, the hollow above the eye
    t.line([t.hp(0.16, 0.0, 0.085), t.hp(0.32, 0.01, 0.06)], 0.012, 0.006)                                # facial crest
    t.hbump(m * 0.985, 0.022, 0.03, 0.014, -0.018); t.line([t.hp(m * 0.9, -0.04, 0.045), t.hp(m * 1.02, -0.03, 0.03)], 0.007, -0.006)
    t.line([(0.13, -0.10, 0.85), (0.15, 0.25, 0.86)], 0.01, 0.004, fine=True)                             # girth vein
    t.folds((0.08, 0.65, 1.42), (0.1, 0.15, 0.2), (0, 1, 1), 0.04, 0.002)
    D['eyes'] = dict(c=t.sc(t.hp(0.14, 0.04, 0.083)), r=0.023, out=(1.0, 0.3, 0.12), open=(42, 24), sink=0.8)
    D['ears'] = dict(root=t.hp(0.0, 0.065, 0.048), dir=(0.18, 0.02, 1.0), L=0.15, W=0.04, shape='lance', plane=(1, 0, 0), open=(0.3, 1.0, 0.0), cup=0.42, droop=0.0, tipin=0.35, thick=0.007)
    D['mane'] = dict(n=16, L=0.17, side=-1); D['forelock'] = dict(L=0.15)
    D['horsetail'] = dict(n=11, L=0.85)
    D['poll'] = t.hp(0.0, 0.065)[1:]; D['muzzle'] = t.hp(m, 0.0)[1:]
    D['coat'] = dict(base=(0.20, 0.072, 0.03), rough=0.55, hair=0.3, bump=0.22, dust=(0.12, 0.30), belly_z=0.80)
    t.paint(t.m_below(0.46, 0.60), (0.012, 0.010, 0.009), 1.0)                                               # black points
    t.paint(t.m_above(1.36, 1.48), (0.11, 0.035, 0.015), 0.45); t.paint(t.m_ell((0.0, 0.8, 1.7), (0.08, 0.2, 0.2), 0.9), (0.11, 0.035, 0.015), 0.4)
    t.paint(('mul', t.m_below(0.86, 0.95), ('inv', t.m_side(0.12, 0.2))), (0.30, 0.13, 0.06), 0.5)
    t.paint(t.m_ell((0.15, -0.30, 1.05), (0.12, 0.25, 0.18), 0.9), (0.27, 0.11, 0.05), 0.35)
    t.paint(t.m_ell(t.hp(m * 0.96, 0.0, 0.0), (0.08, 0.07, 0.08), 0.6), (0.03, 0.02, 0.016), 0.9)
    t.paint(t.m_ell(t.hp(0.14, 0.04, 0.09), 0.03, 0.6), (0.04, 0.02, 0.012), 0.7)
    et = np.array(t.hp(0.0, 0.065, 0.048)) + unit((0.18, 0.02, 1.0)) * 0.13; t.paint(t.m_ell(tuple(et), 0.035, 0.5), (0.012, 0.010, 0.009), 1.0)          # ear tips
    t.paint(('below', 0.085, 0.095), (0.03, 0.028, 0.026), 1.0)
    t.rough(t.m_ell(t.hp(m * 0.96, 0.0, 0.0), (0.06, 0.05, 0.06), 0.5), 0.35); t.rough(('below', 0.085, 0.095), 0.4)
    return t

# ================================================================ goat (slim Indian goat, long pendulous ears)
def goat_tab():
    t = Tab(1.0); D = t.D
    D['torso'] = t.rows([(-0.41, 0.68, 0.56, 0.04, 0.9, 0.9, 0.5), (-0.38, 0.71, 0.47, 0.085, 0.9, 0.8, 0.58), (-0.32, 0.725, 0.44, 0.11, 0.95, 0.75, 0.6),
                         (-0.24, 0.73, 0.45, 0.125, 1.0, 0.8, 0.58), (-0.14, 0.72, 0.41, 0.145, 0.95, 0.85, 0.5), (-0.02, 0.715, 0.39, 0.155, 0.9, 0.85, 0.46),
                         (0.10, 0.72, 0.40, 0.145, 0.8, 0.8, 0.48), (0.20, 0.745, 0.42, 0.12, 0.6, 0.75, 0.5), (0.29, 0.72, 0.45, 0.10, 0.55, 0.7, 0.52),
                         (0.35, 0.64, 0.48, 0.07, 0.6, 0.7, 0.55), (0.38, 0.57, 0.52, 0.035, 0.6, 0.7, 0.55)], 4)
    D['neck'] = t.rows([(0.24, 0.62, 0.075, 0.12, 0.12, 0.6, 0.8), (0.32, 0.72, 0.058, 0.085, 0.08, 0.6, 0.8), (0.39, 0.82, 0.048, 0.062, 0.058, 0.7, 0.8), (0.43, 0.89, 0.04, 0.05, 0.045, 0.8, 0.8),
                        (0.455, 0.92, 0.034, 0.04, 0.036, 0.8, 0.8)], 5)
    t.head((0.44, 0.92), 44, 0.222, [(0.00, 0.03, 0.03, 0.03, 0.85, 0.85), (0.03, 0.045, 0.06, 0.05, 0.85, 0.8), (0.07, 0.048, 0.065, 0.054, 0.85, 0.75),
                                     (0.11, 0.046, 0.05, 0.042, 0.8, 0.7), (0.155, 0.041, 0.036, 0.03, 0.75, 0.7), (0.19, 0.033, 0.028, 0.024, 0.8, 0.7),
                                     (0.21, 0.023, 0.022, 0.019, 0.85, 0.75), (0.222, 0.008, 0.008, 0.009, 0.9, 0.8)])
    m = 0.21
    D['front'] = dict(x=0.065, pts=t.rows([(0.20, 0.68), (0.30, 0.53), (0.22, 0.42), (0.25, 0.22), (0.255, 0.07), (0.265, 0.035), (0.29, 0.0)], 2),
                      flesh=t.rows([(0.28, 0.52, 0.035, 0.045, 0.045), (0.24, 0.45, 0.04, 0.045, 0.045), (0.232, 0.38, 0.032, 0.036, 0.03), (0.238, 0.30, 0.024, 0.024, 0.019),
                                    (0.246, 0.23, 0.022, 0.021, 0.02), (0.25, 0.18, 0.015, 0.014, 0.018), (0.252, 0.11, 0.0145, 0.014, 0.018), (0.256, 0.075, 0.018, 0.016, 0.02),
                                    (0.262, 0.045, 0.015, 0.014, 0.015), (0.265, 0.035, 0.015, 0.014, 0.014)], 5))
    D['hind'] = dict(x=0.065, pts=t.rows([(-0.28, 0.58), (-0.18, 0.43), (-0.33, 0.27), (-0.30, 0.07), (-0.285, 0.035), (-0.26, 0.0)], 2),
                     flesh=t.rows([(-0.27, 0.56, 0.045, 0.06, 0.06), (-0.22, 0.48, 0.048, 0.05, 0.07), (-0.215, 0.41, 0.04, 0.035, 0.06), (-0.265, 0.34, 0.025, 0.02, 0.034),
                                   (-0.32, 0.28, 0.021, 0.019, 0.027), (-0.315, 0.20, 0.0155, 0.015, 0.019), (-0.306, 0.11, 0.0145, 0.014, 0.018), (-0.30, 0.075, 0.018, 0.016, 0.02),
                                   (-0.29, 0.045, 0.015, 0.014, 0.015), (-0.285, 0.035, 0.015, 0.014, 0.014)], 5))
    D['hoof'] = dict(hoof_spec('cloven', 0.035, 0.05, 0.012, 0.003, 0.8))
    D['tail'] = t.rows([(-0.40, 0.69, 0.02), (-0.44, 0.74, 0.017), (-0.455, 0.80, 0.01)], 3)
    t.mus((0.08, 0.25, 0.58), (0.04, 0.08, 0.10), 0.012); t.mus((0.08, -0.29, 0.56), (0.05, 0.10, 0.10), 0.015); t.mus((0.065, 0.235, 0.36), (0.03, 0.03, 0.05), 0.005)
    t.mus((0.0, 0.34, 0.47), (0.05, 0.05, 0.05), 0.01); t.ell((0.0, -0.26, 0.42), (0.045, 0.055, 0.035), mirror=False)
    for f_ in (-0.24,): t.ell((0.025, f_, 0.37), (0.009, 0.009, 0.022))
    t.hell(0.08, -0.04, 0.035, (0.018, 0.04, 0.03)); t.hell(m * 0.95, -0.005, 0.0, (0.03, 0.025, 0.03)); t.hell(0.03, 0.0, 0.04, (0.015, 0.015, 0.015))
    t.bump((0.11, -0.25, 0.70), 0.035, 0.016); t.bump((0.04, -0.39, 0.67), 0.025, 0.012); t.line([(0.0, 0.20, 0.75), (0.0, -0.40, 0.69)], 0.015, 0.006)
    t.bump((0.12, -0.16, 0.60), (0.03, 0.06, 0.05), -0.016); t.ribs((0.14, 0.03, 0.54), (0.1, 0.12, 0.10), 0.038, 0.0007, 0.3)
    t.line([(0.10, 0.18, 0.70), (0.11, 0.28, 0.55)], 0.012, 0.006); t.bump((0.07, 0.21, 0.42), 0.02, 0.01); t.bump((0.065, -0.345, 0.29), 0.016, 0.008)
    t.bump((0.09, -0.19, 0.44), 0.025, 0.008)
    t.hbump(0.06, 0.04, 0.045, 0.015, 0.004); t.hbump(m, 0.012, 0.016, 0.007, -0.006); t.line([t.hp(m * 0.86, -0.025, 0.025), t.hp(m * 1.03, -0.017, 0.02)], 0.004, -0.003)
    t.line([t.hp(0.09, 0.05, 0.0), t.hp(0.22, 0.04, 0.0)], 0.012, 0.004)                                   # the roman nose
    t.folds((0.05, 0.35, 0.68), (0.06, 0.1, 0.1), (0, 1, 0.6), 0.02, 0.0015)
    D['eyes'] = dict(c=t.sc(t.hp(0.07, 0.03, 0.046)), r=0.011, out=(1.0, 0.25, 0.15), open=(40, 18), sink=0.78)
    D['ears'] = dict(root=t.hp(0.035, 0.005, 0.04), dir=(0.45, -0.05, -1.0), L=0.20, W=0.045, shape='long', plane=(0, 1, 0), open=(-0.8, 0.3, 0.0), cup=0.25, droop=-0.05, curl=0.3, thick=0.005)
    D['horns'] = dict(root=t.hp(0.0, 0.045, 0.022), pts=[(0, 0, 0), (0.006, -0.012, 0.035), (0.013, -0.035, 0.062), (0.019, -0.07, 0.072), (0.022, -0.098, 0.064)], r=(0.012, 0.003))
    D['poll'] = t.hp(0.0, 0.045)[1:]; D['muzzle'] = t.hp(m, 0.0)[1:]
    D['coat'] = dict(base=(0.21, 0.115, 0.055), rough=0.66, hair=0.6, bump=0.55, dust=(0.08, 0.20), belly_z=0.40)    # Sirohi-type brown, darker patches
    t.paint(('mul', t.m_noise(9.0, 0.5, 0.62, 3), ('inv', t.m_below(0.45, 0.5))), (0.09, 0.05, 0.026), 0.6)
    t.paint(t.m_ell(t.hp(0.12, 0.0, 0.0), (0.07, 0.1, 0.08), 0.7), (0.09, 0.05, 0.028), 0.6)
    t.paint(t.m_below(0.18, 0.30), (0.10, 0.06, 0.035), 0.5)
    t.paint(('mul', t.m_below(0.42, 0.48), ('inv', t.m_side(0.06, 0.1))), (0.36, 0.25, 0.15), 0.6)
    t.paint(t.m_ell((0.0, -0.24, 0.40), (0.05, 0.07, 0.05), 0.7), (0.20, 0.13, 0.11), 0.8)
    t.paint(t.m_ell(t.hp(m, 0.0, 0.0), (0.03, 0.025, 0.03), 0.6), (0.02, 0.016, 0.014), 0.6)
    t.paint(('below', 0.035, 0.042), (0.03, 0.027, 0.024), 1.0)
    t.rough(t.m_ell(t.hp(m, 0.0, 0.0), (0.025, 0.02, 0.025), 0.5), 0.35)
    return t

# ================================================================ dog (Indian pariah / native dog)
def dog_tab():
    """The Indian pariah (INDog): a medium, square-built dog, about 0.55 m at the withers; a deep chest down to the
    elbow and leg below it about as long as the chest is deep, a moderate tuck-up, a level back; a strong medium neck;
    a wedge head with a defined stop and a muzzle a little shorter than the skull; upright triangular ears; a sickle
    tail with a brush of hair carried up over the back; a short dense coat, fawn with a darker saddle and cream throat,
    chest, belly and legs."""
    t = Tab(1.0); D = t.D
    D['torso'] = t.rows([(-0.335, 0.505, 0.425, 0.04, 0.9, 0.9, 0.5), (-0.30, 0.535, 0.39, 0.078, 0.9, 0.8, 0.55), (-0.24, 0.545, 0.38, 0.09, 0.95, 0.8, 0.55),
                         (-0.16, 0.545, 0.37, 0.086, 0.95, 0.8, 0.5), (-0.07, 0.548, 0.34, 0.092, 0.9, 0.8, 0.5), (0.03, 0.553, 0.303, 0.104, 0.85, 0.75, 0.52),
                         (0.12, 0.562, 0.284, 0.11, 0.75, 0.7, 0.55), (0.20, 0.567, 0.287, 0.104, 0.62, 0.66, 0.56), (0.27, 0.545, 0.315, 0.09, 0.55, 0.62, 0.56),
                         (0.32, 0.50, 0.35, 0.066, 0.6, 0.6, 0.55), (0.35, 0.45, 0.375, 0.034, 0.6, 0.6, 0.55)], 4)
    D['neck'] = t.rows([(0.17, 0.47, 0.088, 0.11, 0.12, 0.85, 0.8), (0.22, 0.522, 0.078, 0.09, 0.10, 0.85, 0.8), (0.267, 0.572, 0.068, 0.074, 0.08, 0.85, 0.8),
                        (0.302, 0.614, 0.058, 0.062, 0.06, 0.85, 0.8), (0.328, 0.65, 0.052, 0.052, 0.042, 0.85, 0.8)], 5)
    t.head((0.335, 0.655), 14, 0.194, [(-0.025, 0.042, 0.036, 0.048, 0.8, 0.85), (0.012, 0.056, 0.050, 0.058, 0.8, 0.8), (0.05, 0.059, 0.054, 0.06, 0.8, 0.78),
                                      (0.078, 0.054, 0.049, 0.053, 0.85, 0.75), (0.098, 0.039, 0.043, 0.041, 0.85, 0.72), (0.124, 0.033, 0.037, 0.034, 0.85, 0.72),
                                      (0.15, 0.029, 0.031, 0.029, 0.85, 0.75), (0.172, 0.025, 0.025, 0.025, 0.9, 0.78), (0.186, 0.019, 0.018, 0.019, 0.9, 0.8),
                                      (0.194, 0.008, 0.008, 0.010, 0.9, 0.8)], k=1.08)
    m = 0.184
    D['front'] = dict(x=0.058, pts=t.rows([(0.165, 0.545), (0.29, 0.42), (0.195, 0.30), (0.212, 0.095), (0.23, 0.036), (0.243, 0.014), (0.273, 0.0)], 2),
                      flesh=t.rows([(0.275, 0.405, 0.036, 0.047, 0.047), (0.235, 0.345, 0.038, 0.045, 0.05), (0.198, 0.29, 0.032, 0.033, 0.04), (0.197, 0.24, 0.025, 0.028, 0.026),
                                    (0.201, 0.18, 0.022, 0.023, 0.021), (0.206, 0.13, 0.02, 0.019, 0.018), (0.212, 0.095, 0.02, 0.018, 0.019), (0.221, 0.06, 0.019, 0.017, 0.017),
                                    (0.23, 0.036, 0.02, 0.018, 0.017), (0.238, 0.022, 0.021, 0.02, 0.018)], 5))
    D['hind'] = dict(x=0.054, pts=t.rows([(-0.225, 0.44), (-0.13, 0.30), (-0.26, 0.125), (-0.245, 0.034), (-0.232, 0.013), (-0.205, 0.0)], 2),
                     flesh=t.rows([(-0.22, 0.43, 0.038, 0.06, 0.064), (-0.17, 0.36, 0.04, 0.056, 0.07), (-0.14, 0.30, 0.034, 0.036, 0.06), (-0.18, 0.24, 0.027, 0.025, 0.042),
                                   (-0.225, 0.175, 0.021, 0.018, 0.03), (-0.258, 0.125, 0.019, 0.016, 0.021), (-0.254, 0.08, 0.018, 0.016, 0.017), (-0.248, 0.046, 0.019, 0.017, 0.017),
                                   (-0.24, 0.025, 0.02, 0.018, 0.017)], 5))
    D['hoof'] = dict(hoof_spec('paw', 0.027, 0.056, 0.024))
    D['damp'] = {'hind_upper': (-0.21, -0.11, 0.30, 0.36)}                                                   # the thigh lets go of the flank
    # tail rows: (f, z, side half width, outer half depth, inner half depth): the brush hangs on the outer side of the curl
    D['tail'] = t.rows([(-0.315, 0.51, 0.025, 0.025, 0.025), (-0.362, 0.57, 0.032, 0.04, 0.03), (-0.372, 0.645, 0.036, 0.048, 0.03),
                        (-0.342, 0.707, 0.036, 0.047, 0.029), (-0.285, 0.727, 0.03, 0.037, 0.024), (-0.235, 0.705, 0.014, 0.017, 0.011)], 5)
    t.mus((0.07, 0.22, 0.45), (0.035, 0.07, 0.08), 0.01); t.mus((0.06, 0.22, 0.31), (0.025, 0.03, 0.05), 0.006); t.mus((0.07, -0.22, 0.42), (0.045, 0.075, 0.075), 0.012)
    t.mus((0.058, -0.18, 0.30), (0.03, 0.04, 0.05), 0.007); t.mus((0.0, 0.32, 0.40), (0.05, 0.05, 0.05), 0.012)
    t.ell((0.055, -0.205, 0.41), (0.04, 0.095, 0.10), 8)                                                     # thigh mass: flank into thigh, no seam
    t.ell((0.0, 0.30, 0.37), (0.055, 0.05, 0.05), mirror=False)                                                # forechest
    t.hell(0.04, -0.022, 0.036, (0.013, 0.034, 0.022)); t.hell(0.065, 0.008, 0.046, (0.01, 0.028, 0.014))       # jaw muscle, cheek bone (the wedge)
    t.bump((0.07, -0.25, 0.52), 0.025, 0.005); t.line([(0.0, 0.18, 0.57), (0.0, -0.32, 0.51)], 0.012, 0.002)
    t.ribs((0.09, 0.06, 0.40), (0.06, 0.10, 0.09), 0.032, 0.0006, 0.35, fine=True); t.bump((0.08, -0.12, 0.46), (0.03, 0.06, 0.05), -0.004)
    t.line([(0.08, 0.17, 0.53), (0.09, 0.27, 0.42)], 0.012, 0.004); t.bump((0.06, 0.20, 0.30), 0.016, 0.006); t.bump((0.054, -0.27, 0.135), 0.014, 0.006)
    t.hbump(0.075, 0.05, 0.03, 0.016, 0.004)                                                                  # brows
    t.line([t.hp(0.088, 0.05, 0.0), t.hp(0.02, 0.058, 0.0)], 0.007, -0.003)                                 # the furrow up the forehead
    t.hbump(m * 1.035, 0.004, 0.012, 0.006, -0.005); t.line([t.hp(m * 0.62, -0.03, 0.026), t.hp(m * 1.02, -0.017, 0.014)], 0.004, -0.003)
    D['eyes'] = dict(c=t.sc(t.hp(0.078, 0.03, 0.039)), r=0.0115, out=(0.85, 0.6, 0.1), open=(38, 22))
    D['ears'] = dict(root=t.hp(0.025, 0.054, 0.04), dir=(0.45, -0.03, 1.0), L=0.098, W=0.046, shape='tri', plane=(1, -0.8, 0), open=(0.9, 1.0, 0.0), cup=0.7, droop=0.0, tipin=0.0, thick=0.005)
    D['poll'] = t.hp(0.0, 0.05)[1:]; D['muzzle'] = t.hp(m, 0.0)[1:]
    # coat: short dense fur (fine streaks along the hair, clumps, dark-tipped hairs on the back)
    D['coat'] = dict(base=(0.33, 0.16, 0.058), rough=0.86, hair=0.75, bump=0.7, dust=(0.03, 0.10), belly_z=0.30,
                     fur=dict(across=210.0, along=26.0, clump=55.0, tips=(0.10, 0.045, 0.016)))
    t.paint(('mul', t.m_above(0.49, 0.57), t.m_noise(5.0, 0.15, 0.85)), (0.17, 0.08, 0.03), 0.5)          # darker saddle, dark-tipped hairs
    t.paint(t.m_ell((0.0, -0.33, 0.70), (0.07, 0.09, 0.07), 0.7), (0.16, 0.075, 0.027), 0.55)                # top of the tail
    t.paint(t.m_ell(t.hp(0.03, 0.06, 0.0), (0.05, 0.06, 0.04), 0.7), (0.20, 0.095, 0.035), 0.4)             # crown
    cream = (0.60, 0.47, 0.30)
    pale = ('max', ('mul', t.m_below(0.31, 0.36), t.m_above(0.25, 0.28), ('inv', t.m_side(0.04, 0.08))),   # belly
            t.m_ell((0.0, 0.33, 0.40), (0.05, 0.07, 0.11), 0.7),                                             # chest
            ('mul', t.m_ell((0.0, 0.27, 0.52), (0.05, 0.11, 0.09), 0.7), t.m_below(0.57, 0.62)),             # throat
            t.m_ell(t.hp(0.10, -0.035, 0.0), (0.035, 0.08, 0.025), 0.7),                                     # under the jaw
            ('mul', t.m_below(0.05, 0.11), t.m_noise(6.0, 0.25, 0.5)),                                       # pale toes, not always
            t.m_below(0.025, 0.04),                                                                         # toes
            t.m_ell((0.0, -0.235, 0.70), (0.03, 0.03, 0.03), 0.6))                                           # tail tip
    t.paint(pale, cream, 0.9)
    t.paint(t.m_ell(t.hp(m * 0.92, 0.01, 0.0), (0.035, 0.045, 0.035), 0.8), (0.09, 0.045, 0.02), 0.55)      # dark muzzle
    t.paint(t.m_ell(t.hp(m * 1.035, 0.004, 0.0), (0.02, 0.013, 0.018), 0.35), (0.012, 0.01, 0.01), 1.0)     # nose
    t.paint(t.m_ell(t.hp(0.078, 0.03, 0.039), 0.02, 0.5), (0.04, 0.025, 0.014), 0.8)                       # eye rims
    t.paint(('below', 0.006, 0.012), (0.03, 0.025, 0.022), 1.0)                                              # pads and nails
    t.rough(t.m_ell(t.hp(m * 1.035, 0.004, 0.0), (0.018, 0.013, 0.016), 0.4), 0.25)
    return t

# ================================================================ hen (red junglefowl type)
def hen_tab():
    """A village hen of the red junglefowl type: a compact egg of a body tilted forward (rump and tail high), a short
    S-curved neck under hackle feathers, a small head with a red comb and wattles, slate shanks."""
    t = Tab(1.0); D = t.D
    D['torso'] = t.rows([(-0.13, 0.385, 0.335, 0.025, 0.9, 0.9, 0.5), (-0.11, 0.39, 0.29, 0.05, 0.9, 0.9, 0.5), (-0.07, 0.385, 0.245, 0.068, 0.9, 0.9, 0.48),
                         (-0.02, 0.375, 0.222, 0.075, 0.9, 0.9, 0.45), (0.03, 0.362, 0.215, 0.073, 0.85, 0.9, 0.45), (0.075, 0.35, 0.225, 0.064, 0.8, 0.9, 0.45),
                         (0.105, 0.338, 0.245, 0.048, 0.8, 0.9, 0.5), (0.122, 0.322, 0.27, 0.028, 0.8, 0.9, 0.5)], 4)
    D['neck'] = t.rows([(0.06, 0.335, 0.045, 0.04, 0.05, 0.85, 0.85), (0.092, 0.37, 0.033, 0.03, 0.035, 0.85, 0.85), (0.104, 0.405, 0.025, 0.023, 0.025, 0.9, 0.9),
                        (0.098, 0.435, 0.02, 0.019, 0.019, 0.9, 0.9), (0.104, 0.457, 0.017, 0.016, 0.016, 0.9, 0.9)], 5)
    t.head((0.108, 0.462), 6, 0.048, [(0.0, 0.016, 0.015, 0.0155, 0.9, 0.85), (0.018, 0.019, 0.018, 0.019, 0.9, 0.85), (0.034, 0.015, 0.014, 0.0135, 0.9, 0.8), (0.046, 0.007, 0.007, 0.007, 0.9, 0.8)])
    D['leg'] = dict(x=0.036, pts=t.rows([(0.0, 0.235), (0.028, 0.17), (-0.004, 0.085), (0.01, 0.014)], 2),
                    flesh=t.rows([(0.0, 0.225, 0.03, 0.036, 0.036), (0.02, 0.175, 0.025, 0.027, 0.029), (0.008, 0.128, 0.011, 0.011, 0.013), (-0.003, 0.088, 0.007, 0.007, 0.008),
                                  (0.004, 0.048, 0.006, 0.006, 0.006), (0.01, 0.018, 0.0065, 0.0065, 0.0065)], 5))
    D['wing'] = ((0.066, -0.01, 0.315), (0.022, 0.10, 0.05))
    D['tail'] = t.rows([(-0.115, 0.375), (-0.155, 0.42), (-0.175, 0.46)], 2)
    t.ell((0.0, 0.06, 0.265), (0.062, 0.062, 0.058), mirror=False); t.ell((0.064, -0.015, 0.318), (0.022, 0.10, 0.05), -12); t.ell((0.0, -0.12, 0.38), (0.035, 0.035, 0.03), 30, mirror=False)
    t.ell((0.036, 0.0, 0.25), (0.026, 0.04, 0.04)); t.ell((0.034, 0.004, 0.212), (0.025, 0.036, 0.04), -10)    # feathered thighs
    t.bump((0.068, 0.03, 0.325), (0.018, 0.05, 0.026), 0.003); t.line([(0.072, 0.05, 0.325), (0.076, -0.10, 0.315)], 0.005, -0.0025)
    D['eyes'] = dict(c=t.hp(0.02, 0.005, 0.0155), r=0.0045, out=(1.0, 0.15, 0.1), open=(50, 40), iris=(0.45, 0.17, 0.03), q=0.6, sink=0.5)
    D['poll'] = t.hp(0.0, 0.016)[1:]; D['nose'] = t.hp(0.068, -0.004)[1:]; D['muzzle'] = t.hp(0.048, 0.0)[1:]
    D['coat'] = dict(base=(0.17, 0.095, 0.04), rough=0.7, hair=0.0, bump=0.45, dust=(0.0, 0.0), belly_z=0.2, feathers=True)
    t.paint(t.m_ell((0.0, 0.10, 0.42), (0.05, 0.05, 0.07), 0.8), (0.40, 0.23, 0.07), 0.8)                    # golden hackles
    t.paint(t.m_ell((0.0, 0.07, 0.26), (0.07, 0.07, 0.07), 0.8), (0.28, 0.15, 0.075), 0.6)                   # salmon-brown breast
    t.paint(t.m_ell((0.0, -0.15, 0.40), (0.05, 0.05, 0.06), 0.7), (0.06, 0.035, 0.018), 0.8)
    t.paint(t.m_ell(t.hp(0.024, -0.003, 0.0), (0.024, 0.02, 0.017), 0.5), (0.45, 0.04, 0.03), 0.95)         # red face skin
    _hen_lower(D, -0.025)
    t.paint(t.m_below(0.088, 0.10), (0.10, 0.10, 0.10), 1.0)                                                # slate shanks
    return t

def _hen_lower(D, dz):
    """Lower everything above the legs by dz (the legs keep their feet on the ground)."""
    D['torso'] = [(r[0], r[1] + dz, r[2] + dz) + tuple(r[3:]) for r in D['torso']]
    D['neck'] = [(r[0], r[1] + dz) + tuple(r[2:]) for r in D['neck']]
    D['head']['O'] = (D['head']['O'][0], D['head']['O'][1] + dz)
    (wx, wf, wz), wr = D['wing']; D['wing'] = ((wx, wf, wz + dz), wr)
    D['tail'] = [(f, z + dz) for f, z in D['tail']]
    for E in D['ell']: E['c'] = (E['c'][0], E['c'][1], E['c'][2] + dz)
    for m in D['marks']:
        if 'c' in m: m['c'] = (m['c'][0], m['c'][1], m['c'][2] + dz)
        if 'pts' in m: m['pts'] = [(p[0], p[1], p[2] + dz) for p in m['pts']]
    E = D['eyes']; E['c'] = (E['c'][0], E['c'][1], E['c'][2] + dz)
    for k in ('poll', 'nose', 'muzzle'): D[k] = (D[k][0], D[k][1] + dz)
    D['paint'] = [(('ell', M[1][:2] + (M[1][2] + dz,), M[2], M[3]) if M[0] == 'ell' else M, c, a) for M, c, a in D['paint']]

def table(aid):
    if aid == 'cow': t = zebu(1.0, hump=0.6, horns='cow', dew=0.9)
    elif aid == 'bullock': t = zebu(1.1, hump=1.8, horns='bullock', udder=False, dew=1.5, neck=1.12, sheath=True)
    elif aid == 'calf': t = zebu(0.62, hump=0.25, horns=None, udder=False, calf=True, dew=0.4)
    else: return {'horse': horse_tab, 'goat': goat_tab, 'dog': dog_tab, 'chicken': hen_tab}[aid]()
    zebu_paint(t, aid); return t

# ================================================================ geometry (numpy, Blender frame)
X3 = np.array([1.0, 0.0, 0.0]); Z3 = np.array([0.0, 0.0, 1.0])

def catmull(P, sub):
    """Catmull-Rom through the rows of P (every column interpolated), sub points per segment."""
    P = np.asarray(P, float); n = len(P)
    if n < 3 or sub <= 1: return P
    out = []
    for i in range(n - 1):
        p0 = P[max(i - 1, 0)]; p1 = P[i]; p2 = P[i + 1]; p3 = P[min(i + 2, n - 1)]
        for kk in range(sub):
            u = kk / sub; u2 = u * u; u3 = u2 * u
            out.append(0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3))
    out.append(P[-1]); return np.array(out)

def sec(a, w, ht, hb, e, kt, kb):
    """A point of a section: superellipse, its own half height above and below, narrowing towards top (kt) and bottom (kb)."""
    ca, sa = math.cos(a), math.sin(a)
    ex = math.copysign(abs(ca) ** e, ca); ez = math.copysign(abs(sa) ** e, sa)
    if sa >= 0: return w * (1 - (1 - kt) * sa * sa) * ex, ht * ez
    return w * (1 - (1 - kb) * sa * sa) * ex, hb * ez

def loft(stations, n=16, cap0=True, cap1=True):
    """stations: [(centre, side axis, up axis, half width, half height up, half height down, exponent, kt, kb)] -> closed tube."""
    V, F = [], []
    for c, sx, sz, w, ht, hb, e, kt, kb in stations:
        c, sx, sz = np.asarray(c, float), np.asarray(sx, float), np.asarray(sz, float)
        for j in range(n):
            u, v = sec(2 * math.pi * j / n, w, ht, hb, e, kt, kb); V.append(c + sx * u + sz * v)
    m = len(stations)
    for i in range(m - 1):
        for j in range(n): F.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    if cap0: ci = len(V); V.append(np.mean(V[:n], axis=0)); F += [(ci, (j + 1) % n, j) for j in range(n)]
    if cap1: ci = len(V); b = (m - 1) * n; V.append(np.mean(V[b:b + n], axis=0)); F += [(ci, b + j, b + (j + 1) % n) for j in range(n)]
    return V, F

def _pad(r, n=7, fill=(0.9, 0.9)): return tuple(r) + tuple(fill)[:max(0, n - len(r))]

def chain_stations(T, sub=3, e=0.85, x=0.0):
    """Midline chain [(f, z, half width, half height up, half height down, kt, kb)]: sections square to the path."""
    A = catmull([_pad(r) for r in T], sub); out = []
    for i in range(len(A)):
        a = A[max(0, i - 1)]; b = A[min(len(A) - 1, i + 1)]
        d = unit([0.0, -(b[0] - a[0]), b[1] - a[1]]); sz = unit(np.cross(d, X3))
        out.append((Bv((x, A[i][0], A[i][1])), X3, sz, A[i][2], A[i][3], A[i][4], e, A[i][5], A[i][6]))
    return out

def head_frame(H):
    a = H['ang']; return np.array(H['O'], float), np.array([math.cos(a), -math.sin(a)]), np.array([math.sin(a), math.cos(a)])

def head_stations(H, sub=3, e=0.8):
    O, ax, nr = head_frame(H); nB = Bv((0, nr[0], nr[1])); out = []
    for s_, top, bot, w, kt, kb in catmull(H['prof'], sub):
        cf = O + ax * s_ + nr * (top - bot) / 2
        out.append((Bv((0, cf[0], cf[1])), X3, nB, w, (top + bot) / 2, (top + bot) / 2, e, kt, kb))
    return out

def leg_stations(flesh, x, sub=3, e=0.9):
    """Leg [(f, z, side half width, front depth, back depth)]: the section's up axis points forward along a down leg."""
    A = catmull(flesh, sub); out = []
    for i in range(len(A)):
        a = A[max(0, i - 1)]; b = A[min(len(A) - 1, i + 1)]
        d = unit([0.0, -(b[0] - a[0]), b[1] - a[1]]); sz = unit(np.cross(d, X3))
        out.append((Bv((x, A[i][0], A[i][1])), X3, sz, A[i][2], A[i][3], A[i][4], e, 1.0, 1.0))
    return out

def ellipsoid(c, r, nu=16, nv=10, pitch=0.0, axes=None):
    """Ellipsoid with real poles; axes (side, forward, up) in Blender, default the table axes pitched up by pitch."""
    c = np.asarray(c, float)
    if axes is None: axes = (X3, np.array([0, -math.cos(pitch), math.sin(pitch)]), np.array([0, math.sin(pitch), math.cos(pitch)]))
    ax, ay, az = [np.asarray(a, float) for a in axes]
    V = [c - az * r[2]]
    for i in range(1, nv):
        lat = -math.pi / 2 + math.pi * i / nv
        for j in range(nu):
            lon = 2 * math.pi * j / nu
            V.append(c + ax * r[0] * math.cos(lat) * math.cos(lon) + ay * r[1] * math.cos(lat) * math.sin(lon) + az * r[2] * math.sin(lat))
    V.append(c + az * r[2]); top = len(V) - 1; F = []
    for j in range(nu): F.append((0, 1 + (j + 1) % nu, 1 + j))
    for i in range(nv - 2):
        b = 1 + i * nu
        for j in range(nu): F.append((b + j, b + (j + 1) % nu, b + nu + (j + 1) % nu, b + nu + j))
    b = 1 + (nv - 2) * nu
    for j in range(nu): F.append((b + j, b + (j + 1) % nu, top))
    return V, F

def rings_mesh(R, cap0=True, cap1=True):
    """Closed mesh from rings of equal length (a list of lists of points)."""
    n = len(R[0]); V = [p for r in R for p in r]; F = []
    for i in range(len(R) - 1):
        for j in range(n): F.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    if cap0: ci = len(V); V.append(np.mean(R[0], axis=0)); F += [(ci, (j + 1) % n, j) for j in range(n)]
    if cap1: ci = len(V); b = (len(R) - 1) * n; V.append(np.mean(R[-1], axis=0)); F += [(ci, b + j, b + (j + 1) % n) for j in range(n)]
    return V, F

def hoof_parts(H, x, pts):
    """Hooves under a leg: cloven claws (cattle, goat), a single hoof (horse) or toes and pads (dog)."""
    toe_f = pts[-1][0]; h, L, w = H['h'], H['L'], H['w']; out = []
    if H['kind'] == 'cloven':
        for side in (1, -1):
            R = []
            for i in range(6):
                u = i / 5; z = h * (1 - u) + 0.0015 * h / 0.065
                fc = toe_f - L * 0.5 - H['slope'] * h * 0.5 * (1 - u); rl = L * 0.5 * (0.72 + 0.28 * u); rw = w * (0.8 + 0.2 * u); ring = []
                for j in range(14):
                    a = 2 * math.pi * j / 14; ca, sa = math.cos(a), math.sin(a)
                    df = rl * sa * (1.0 if sa > 0 else 0.85); dx = rw * ca * (1 - 0.45 * max(0.0, sa) ** 2)
                    xx = x + side * (H['gap'] / 2 + rw) + dx
                    if side * (xx - x) < H['gap'] / 2: xx = x + side * H['gap'] / 2
                    ring.append(Bv((xx, fc + df, z)))
                R.append(ring)
            out.append(('hoof',) + rings_mesh(R))
    elif H['kind'] == 'single':
        R = []
        for i in range(7):
            u = i / 6; ring = []
            fc = toe_f - L * 0.5 - H['slope'] * h * 0.55 * (1 - u); r = w * (0.78 + 0.22 * u)
            for j in range(18):
                a = 2 * math.pi * j / 18; ca, sa = math.cos(a), math.sin(a)
                z = h * (1 - u) * (1 - 0.32 * max(0.0, -sa)) + 0.002
                ring.append(Bv((x + r * ca, fc + r * sa * (1.0 if sa > 0 else 0.92) * (L / (2 * w)), z)))
            R.append(ring)
        out.append(('hoof',) + rings_mesh(R))
    else:                                                                          # paw: four toes, a pad, the foot
        fc = toe_f - L * 0.5
        out.append(('paw',) + ellipsoid(Bv((x, fc - L * 0.05, h * 0.55)), (w * 0.85, L * 0.45, h * 0.55), 12, 8))
        for dx, df in ((0.27, 0.36), (-0.27, 0.36), (0.75, 0.16), (-0.75, 0.16)):
            out.append(('toe',) + ellipsoid(Bv((x + dx * w, fc + df * L, h * 0.42)), (w * 0.36, L * 0.2, h * 0.45), 10, 6))
        out.append(('pad',) + ellipsoid(Bv((x, fc - L * 0.12, h * 0.4)), (w * 0.6, L * 0.25, h * 0.4), 10, 6))
    return out

def body_parts(D):
    """Closed pieces that are joined by the remesh: [(name, verts, faces)]."""
    parts = []; st = []
    for f, zt, zb, w, kt, kb, mm in catmull(D['torso'], 2):
        zc = zb + (zt - zb) * mm; st.append((Bv((0, f, zc)), X3, Z3, w, zt - zc, zc - zb, 0.8, kt, kb))
    parts.append(('torso',) + loft(st, 28))
    parts.append(('neck',) + loft(chain_stations(D['neck']), 22))
    parts.append(('head',) + loft(head_stations(D['head']), 22))
    if D.get('dewlap'): parts.append(('dewlap',) + loft(chain_stations(D['dewlap'], e=0.9), 14))
    legs = [D['leg']] if 'leg' in D else [D['front'], D['hind']]
    for L in legs:
        for sx in (1, -1):
            parts.append(('leg',) + loft(leg_stations(L['flesh'], sx * L['x']), 16))
            if D.get('hoof'): parts += hoof_parts(D['hoof'], sx * L['x'], L['pts'])
    if D.get('tail') and len(D['tail'][0]) in (3, 5):                          # (f, z, r) or (f, z, side, outer, inner half widths)
        parts.append(('tail',) + loft(leg_stations([tuple(r) + (r[2],) * 2 if len(r) == 3 else tuple(r) for r in D['tail']], 0.0, sub=3), 12 if len(D['tail'][0]) == 5 else 10))
    for E in D['ell']:
        for sx in ((1, -1) if E['mirror'] and abs(E['c'][0]) > 1e-6 else (1,)):
            c = E['c']; parts.append(('ell',) + ellipsoid(Bv((sx * c[0], c[1], c[2])), E['r'], 18, 12, pitch=E['pitch']))
    return parts

# ================================================================ sculpting the dense skin
def _segd(P, a, b):
    d = b - a; L2 = max(float(d @ d), 1e-12); u = np.clip(((P - a) @ d) / L2, 0, 1); return np.linalg.norm(P - (a + u[:, None] * d), axis=1)

def sculpt(ob, marks, fine):
    """Push the skin along its normals: bumps and dents (snapped to the nearest skin point), ridges and grooves along
    lines, ribs, skin folds."""
    ms = [m for m in marks if bool(m.get('fine')) == fine]
    if not ms: return
    me = ob.data; n = len(me.vertices)
    V = np.empty(n * 3); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
    N = np.empty(n * 3); me.vertices.foreach_get('normal', N); N = N.reshape(-1, 3)
    kd = mathutils.kdtree.KDTree(n)
    for i in range(n): kd.insert(V[i], i)
    kd.balance()
    snap = lambda p: np.array(kd.find(tuple(p))[0])
    sides = lambda c: [c] if abs(c[0]) < 1e-6 else [c, (-c[0], c[1], c[2])]
    disp = np.zeros(n)
    for m in ms:
        if m['k'] == 'bump':
            r = np.array(m['r'])
            for c in sides(m['c']):
                cb = snap(Bv(c)); disp += m['a'] * np.exp(-1.5 * (((V - cb) / r) ** 2).sum(1))
        elif m['k'] == 'line':
            sg = (1,) if all(abs(p[0]) < 1e-6 for p in m['pts']) else (1, -1)
            for s in sg:
                P = [snap(Bv((s * p[0], p[1], p[2]))) for p in m['pts']]; dmin = np.full(n, 1e9)
                for a, b in zip(P, P[1:]): dmin = np.minimum(dmin, _segd(V, a, b))
                disp += m['a'] * np.exp(-1.5 * (dmin / m['r']) ** 2)
        elif m['k'] == 'ribs':
            R = np.array(m['R'])
            for c in sides(m['c']):
                d2 = (((V - Bv(c)) / R) ** 2).sum(1); msk = np.exp(-1.5 * d2 ** 2)
                ph = (-V[:, 1] + m['slant'] * V[:, 2]) / m['sp']; g = (0.5 + 0.5 * np.cos(2 * math.pi * ph)) ** 2
                disp += m['a'] * msk * (g - 0.4)
        elif m['k'] == 'folds':
            R = np.array(m['R']); ax = Bv(m['axis'])
            for c in sides(m['c']):
                d2 = (((V - Bv(c)) / R) ** 2).sum(1); msk = np.exp(-1.5 * d2)
                ph = (V @ ax) / m['sp'] + 0.25 * np.sin(V @ np.array([7.1, 13.3, 5.7]) / m['sp'] * 0.05)
                disp += m['a'] * msk * np.sin(2 * math.pi * ph) * (0.6 + 0.4 * np.sin(V @ np.array([3.1, -2.3, 4.7]) * 9))
    V += N * disp[:, None]
    me.vertices.foreach_set('co', V.ravel()); me.update()

# ================================================================ thin parts
def sheet_mesh(P, thick, wrap=False):
    """A sheet of points P[v][u] given thickness (closed: two faces and a rim).  wrap: u goes round (no seam column)."""
    P = np.asarray(P, float); nv1, nu1 = P.shape[:2]
    du = (np.roll(P, -1, 1) - np.roll(P, 1, 1)) if wrap else np.gradient(P, axis=1)
    dv = np.gradient(P, axis=0); Nn = np.cross(du, dv); Nn /= np.maximum(np.linalg.norm(Nn, axis=2, keepdims=True), 1e-12)
    th = np.broadcast_to(np.asarray(thick, float), (nu1,))[None, :, None] * 0.5
    V = list(np.concatenate([(P + Nn * th).reshape(-1, 3), (P - Nn * th).reshape(-1, 3)])); off = nv1 * nu1
    idx = lambda j, i: j * nu1 + (i % nu1); uc = nu1 if wrap else nu1 - 1; F = []
    for j in range(nv1 - 1):
        for i in range(uc):
            q = (idx(j, i), idx(j, i + 1), idx(j + 1, i + 1), idx(j + 1, i)); F.append(q); F.append(tuple(off + k for k in reversed(q)))
    for j in (0, nv1 - 1):
        for i in range(uc):
            a, b = idx(j, i), idx(j, i + 1); F.append((b, a, off + a, off + b) if j == 0 else (a, b, off + b, off + a))
    if not wrap:
        for i in (0, nu1 - 1):
            for j in range(nv1 - 1):
                a, b = idx(j, i), idx(j + 1, i); F.append((a, b, off + b, off + a) if i == 0 else (b, a, off + a, off + b))
    return V, F

def tube_mesh(pts, radii, n=8, sub=3, flat=1.0):
    """A smooth tapered tube along pts (Catmull-Rom), parallel-transported sections, closed."""
    P = catmull(np.column_stack([np.asarray(pts, float), np.asarray(radii, float)]), sub); C = P[:, :3]; Rr = P[:, 3]; m = len(C)
    T = [unit(C[min(i + 1, m - 1)] - C[max(i - 1, 0)]) for i in range(m)]
    up = Z3 if abs(T[0] @ Z3) < 0.9 else X3; Nn = [unit(up - T[0] * (up @ T[0]))]
    for i in range(1, m):
        v = Nn[-1] - T[i] * (Nn[-1] @ T[i]); Nn.append(unit(v))
    R = []
    for i in range(m):
        Bn = np.cross(T[i], Nn[i]); R.append([C[i] + (Nn[i] * math.cos(2 * math.pi * j / n) * flat + Bn * math.sin(2 * math.pi * j / n)) * Rr[i] for j in range(n)])
    return rings_mesh(R)

def ear_mesh(E, sx, nu=9, nv=5):
    root = Bv((sx * E['root'][0], E['root'][1], E['root'][2])); d = unit(Bv((sx * E['dir'][0], E['dir'][1], E['dir'][2])))
    hint = Bv((sx * E['plane'][0], E['plane'][1], E['plane'][2])); side = unit(hint - d * (hint @ d))
    nrm = unit(np.cross(d, side)); op = Bv((sx * E['open'][0], E['open'][1], E['open'][2]))
    if nrm @ op < 0: nrm = -nrm
    down = -Z3; inward = np.array([-sx, 0.0, 0.0]); L, W = E['L'], E['W']; shape = E['shape']
    P = np.zeros((nv + 1, nu + 1, 3))
    for i in range(nu + 1):
        u = i / nu
        if shape == 'leaf': wd = W * math.sin(math.pi * (0.14 + 0.84 * u)) ** 0.75
        elif shape == 'tri': wd = W * (1 - u) ** 0.85 * (0.8 + 0.2 * math.sin(math.pi * min(1.0, u * 2)))
        elif shape == 'lance': wd = W * math.sin(math.pi * (0.12 + 0.86 * u)) ** 0.65
        else: wd = W * math.sin(math.pi * (0.14 + 0.78 * u)) ** 0.45
        wd = max(wd, W * 0.05)
        spine = root + d * L * (u - 0.1) + down * E.get('droop', 0.0) * L * u * u + inward * E.get('tipin', 0.0) * L * u ** 2.5
        for j in range(nv + 1):
            v = 2 * j / nv - 1
            cup = E.get('cup', 0.4) * wd * (1 - v * v) * (1 - 0.45 * u); curl = E.get('curl', 0.0) * wd * v ** 4
            P[j, i] = spine + side * v * wd - nrm * cup + nrm * curl
    return sheet_mesh(P, [E['thick'] * (1 - 0.55 * i / nu) for i in range(nu + 1)])

def eye_frame(E, sx):
    c = Bv((sx * E['c'][0], E['c'][1], E['c'][2])); o = unit(Bv((sx * E['out'][0], E['out'][1], E['out'][2])))
    h = unit(np.cross(Z3, o)); v = unit(np.cross(o, h)); return c, o, h, v

def eye_meshes(E, sx):
    c, o, h, v = eye_frame(E, sx); r = E['r']; c = c - o * E.get('sink', 0.58) * r
    q = E.get('q', 1.0); ball = ellipsoid(c, (r, r, r * 0.97), int(12 * q), int(8 * q), axes=(h, v, o))
    ah, av = math.radians(E['open'][0]), math.radians(E['open'][1]); back = math.radians(100); nu, nv = int(18 * q), (3 if q >= 1 else 2)
    P = np.zeros((nv + 1, nu, 3))
    for i in range(nu):
        phi = 2 * math.pi * i / nu; th0 = 1 / math.sqrt((math.cos(phi) / ah) ** 2 + (math.sin(phi) / (av * (0.9 if math.sin(phi) > 0 else 1.1))) ** 2)
        for j in range(nv + 1):
            u = j / nv; th = th0 + (back - th0) * u; rr = r * (1.05 + 0.07 * (1 - u) ** 3)
            P[j, i] = c + (o * math.cos(th) + (h * math.cos(phi) + v * math.sin(phi)) * math.sin(th)) * rr
    return ball, sheet_mesh(P, r * 0.09, wrap=True)

def thin_parts(aid, D):
    """Separate pieces (not remeshed): [(name, verts, faces, material key, bone for rigid weights or None)]."""
    out = []; s = D.get('scale', 1.0)
    for sx, sd in ((1, 'L'), (-1, 'R')):
        if D.get('ears'): out.append(('ear_' + sd,) + ear_mesh(D['ears'], sx) + ('coat', 'ear.' + sd))
        ball, lid = eye_meshes(D['eyes'], sx); out.append(('eye_' + sd,) + ball + ('eye', 'head')); out.append(('lid_' + sd,) + lid + ('coat', 'head'))
        if D.get('horns'):
            hn = D['horns']; rt = hn['root']; pts = [Bv((sx * (rt[0] + p[0]), rt[1] + p[1], rt[2] + p[2])) for p in hn['pts']]
            nh = len(pts); rad = [hn['r'][0] + (hn['r'][1] - hn['r'][0]) * (i / (nh - 1)) ** 0.85 for i in range(nh)]
            pts = [pts[0] - unit(pts[1] - pts[0]) * hn['r'][0] * 1.2] + pts; rad = [rad[0] * 1.05] + rad
            out.append(('horn_' + sd,) + tube_mesh(pts, rad, 10, 3) + ('horn', 'head'))
    return out

def hen_thin(D):
    out = []; O, ax, nr = head_frame(D['head']); H = D['head']
    hpB = lambda sa, ta, x=0.0: Bv((x, *(O + ax * sa + nr * ta)))
    nu, nv = 8, 1; P = np.zeros((nv + 1, nu + 1, 3))                                 # comb: a small serrated crest
    for i in range(nu + 1):
        u = i / nu; base = hpB(-0.004 + 0.046 * u, 0.0135 - 0.004 * u)
        for j in range(nv + 1):
            hgt = (0.006 + 0.008 * abs(math.sin(u * math.pi * 3.5)) * math.sin(math.pi * min(1, u * 1.05))) * j / nv; P[j, i] = base + Bv((0, *(nr * hgt)))
    out.append(('comb',) + sheet_mesh(P, 0.0045) + ('comb', 'head'))
    for sx in (1, -1):
        out.append(('wattle',) + ellipsoid(hpB(0.041, -0.017, sx * 0.0038), (0.0032, 0.006, 0.0095), 8, 5, pitch=-H['ang']) + ('comb', 'head'))
    st = []                                                                          # beak: a curved cone
    for i in range(5):
        u = i / 4; sa = 0.040 + 0.019 * u; ta = -0.003 - 0.007 * u * u; d = unit(Bv((0, *(ax + nr * (-0.5 * u)))))
        st.append((hpB(sa, ta), X3, unit(np.cross(d, X3)), 0.0048 * (1 - u) ** 0.9 + 0.0005, 0.0055 * (1 - u) ** 0.9 + 0.0005, 0.0042 * (1 - u) + 0.0005, 0.9, 0.8, 0.8))
    out.append(('beak',) + loft(st, 8) + ('beak', 'head'))
    for sx, sd in ((1, 'L'), (-1, 'R')):
        ball, lid = eye_meshes(D['eyes'], sx); out.append(('eye_' + sd,) + ball + ('eye', 'head')); out.append(('lid_' + sd,) + lid + ('coat', 'head'))
    Lg = D['leg']
    for sx, sd in ((1, 'L'), (-1, 'R')):
        f, z = Lg['pts'][-1]; x = sx * Lg['x']; base = Bv((x, f, 0.008)); V, F = [], []
        for a, L_ in ((-0.45, 0.04), (0.0, 0.045), (0.45, 0.038), (math.pi, 0.02)):
            tip = Bv((x + math.sin(a) * L_ * sx, f + math.cos(a) * L_, 0.003)); mid = (base + tip) / 2 + np.array([0, 0, 0.003])
            v_, f_ = tube_mesh([base, mid, tip], [0.0042, 0.0036, 0.0016], 4, 1); b = len(V); V += v_; F += [tuple(i + b for i in q) for q in f_]
        out.append(('toes_' + sd, V, F, 'leg', 'toes.' + sd))
    return out

# ================================================================ skeleton
def quad_bones(D):
    """[(name, head (x, y, z) Blender, tail, parent, deform)] for a four-legged table."""
    bones = [('root', (0, 0, 0), (0, -0.2 * D['front']['pts'][0][1], 0), None, False)]
    T = D['torso']; zc = lambda f: np.interp(f, [t[0] for t in T], [(t[1] + t[2]) / 2 + (t[1] - t[2]) * 0.15 for t in T])
    fr = T[0][0] + 0.12 * D['scale']; fm = -0.05 * (T[-1][0] - T[0][0]); fc = D['front']['pts'][0][0]
    hp_ = (0, -fr, zc(fr)); sp = (0, -fm, zc(fm)); ch = (0, -fc, zc(fc)); nk = D['neck']
    bones += [('hips', sp, hp_, 'root', True), ('spine', sp, ch, 'hips', True)]
    O = D['head']['O']
    n0 = (0, -nk[0][0], nk[0][1] - 0.4 * nk[0][4])                       # the neck vertebrae leave the chest low
    n1 = (0, -nk[len(nk) // 2][0], nk[len(nk) // 2][1]); n2 = B(0, O[0], O[1])
    bones += [('chest', ch, n0, 'spine', True), ('neck1', n0, n1, 'chest', True), ('neck2', n1, n2, 'neck1', True), ('head', n2, B(0, *D['muzzle']), 'neck2', True)]
    tl = D.get('tail') or []
    prev = 'hips'
    for i in range(len(tl) - 1):
        nm = 'tail%d' % (i + 1); bones.append((nm, B(0, tl[i][0], tl[i][1]), B(0, tl[i + 1][0], tl[i + 1][1]), prev, True)); prev = nm
    er = D['ears']
    for sx, s in ((1, 'L'), (-1, 'R')):
        r0 = np.array(er['root']); tip = r0 + unit(er['dir']) * er['L'] * 0.8
        bones.append(('ear.' + s, B(sx * r0[0], r0[1], r0[2]), B(sx * tip[0], tip[1], tip[2]), 'head', True))
        F = D['front']; x = sx * F['x']; p = F['pts']
        bones += [('scapula.' + s, B(x * 0.7, *p[0]), B(x, *p[1]), 'chest', True), ('front_upper.' + s, B(x, *p[1]), B(x, *p[2]), 'scapula.' + s, True),
                  ('front_lower.' + s, B(x, *p[2]), B(x, *p[3]), 'front_upper.' + s, True), ('front_cannon.' + s, B(x, *p[3]), B(x, *p[4]), 'front_lower.' + s, True),
                  ('front_foot.' + s, B(x, *p[4]), B(x, *p[6]), 'front_cannon.' + s, True)]
        H = D['hind']; x = sx * H['x']; p = H['pts']
        bones += [('hind_upper.' + s, B(x, *p[0]), B(x, *p[1]), 'hips', True), ('hind_lower.' + s, B(x, *p[1]), B(x, *p[2]), 'hind_upper.' + s, True),
                  ('hind_cannon.' + s, B(x, *p[2]), B(x, *p[3]), 'hind_lower.' + s, True), ('hind_foot.' + s, B(x, *p[3]), B(x, *p[5]), 'hind_cannon.' + s, True)]
    return bones

def bird_bones(D):
    bones = [('root', (0, 0, 0), (0, -0.08, 0), None, False)]
    hip = B(0, -0.02, 0.275); ch = B(0, 0.07, 0.295)
    bones += [('hips', hip, B(0, -0.12, 0.325), 'root', True), ('spine', hip, ch, 'hips', True)]
    n = D['neck']; O = D['head']['O']
    bones += [('neck1', B(0, n[0][0], n[0][1]), B(0, n[1][0], n[1][1]), 'spine', True), ('neck2', B(0, n[1][0], n[1][1]), B(0, O[0], O[1]), 'neck1', True),
              ('head', B(0, O[0], O[1]), B(0, *D['nose']), 'neck2', True)]
    t = D['tail']; bones += [('tail1', B(0, *t[0]), B(0, *t[1]), 'hips', True), ('tail2', B(0, *t[1]), B(0, *t[2]), 'tail1', True)]
    L = D['leg']; p = L['pts']; (wx, wf, wz), wr = D['wing']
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
class NodeKit:
    def __init__(s, m):
        s.m = m; s.nt = m.node_tree; s.N = s.nt.nodes; s.L = s.nt.links; s.pr = s.N['Principled BSDF']
        tc = s.n('ShaderNodeTexCoord'); s.obj = tc.outputs['Object']; sep = s.n('ShaderNodeSeparateXYZ'); s.L.new(s.obj, sep.inputs[0])
        s.X, s.Y, s.Z = sep.outputs; s.AX = s.mth('ABSOLUTE', s.X)
        cb = s.n('ShaderNodeCombineXYZ'); s.L.new(s.AX, cb.inputs[0]); s.L.new(s.Y, cb.inputs[1]); s.L.new(s.Z, cb.inputs[2]); s.PM = cb.outputs[0]
    def n(s, t, **kw):
        x = s.N.new(t)
        for k, v in kw.items(): setattr(x, k, v)
        return x
    def link(s, v, sock):
        if isinstance(v, (int, float)): sock.default_value = v
        elif isinstance(v, tuple): sock.default_value = (*v, 1) if len(v) == 3 else v
        else: s.L.new(v, sock)
    def mth(s, op, a, b=None, clamp=False):
        x = s.n('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b)):
            if v is not None: s.link(v, x.inputs[i])
        return x.outputs[0]
    def rng(s, v, lo, hi):                                                     # 0 at lo .. 1 at hi (smooth)
        mr = s.n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); s.link(v, mr.inputs[0]); mr.inputs[1].default_value = lo; mr.inputs[2].default_value = hi
        return mr.outputs[0]
    def noise(s, scale, det=4, vec=None, rough=0.55):
        t = s.n('ShaderNodeTexNoise'); t.inputs['Detail'].default_value = det; t.inputs['Roughness'].default_value = rough
        if isinstance(scale, tuple):
            mp = s.n('ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale; s.L.new(vec or s.obj, mp.inputs['Vector']); s.L.new(mp.outputs[0], t.inputs['Vector']); t.inputs['Scale'].default_value = 1.0
        else: s.L.new(vec or s.obj, t.inputs['Vector']); t.inputs['Scale'].default_value = scale
        return t.outputs['Fac']
    def mix(s, fac, a, b, blend='MIX'):
        x = s.n('ShaderNodeMix', data_type='RGBA', blend_type=blend); s.link(fac, x.inputs[0]); s.link(a, x.inputs[6]); s.link(b, x.inputs[7]); return x.outputs[2]
    def mixf(s, fac, a, b):
        x = s.n('ShaderNodeMix', data_type='FLOAT'); s.link(fac, x.inputs[0]); s.link(a, x.inputs[2]); s.link(b, x.inputs[3]); return x.outputs[0]
    def dist_to(s, p, vec=None):
        d = s.n('ShaderNodeVectorMath', operation='DISTANCE'); s.L.new(vec or s.PM, d.inputs[0]); d.inputs[1].default_value = tuple(p); return d.outputs['Value']
    def mask(s, M):
        k = M[0]
        if k == 'ell':
            _, c, r, soft = M; cb = Bv((abs(c[0]), c[1], c[2])); rb = (r[0], r[1], r[2])
            mp = s.n('ShaderNodeMapping', vector_type='POINT'); s.L.new(s.PM, mp.inputs['Vector'])
            mp.inputs['Scale'].default_value = tuple(1.0 / max(v, 1e-4) for v in rb); mp.inputs['Location'].default_value = tuple(-cb[i] / max(rb[i], 1e-4) for i in range(3))
            ln = s.n('ShaderNodeVectorMath', operation='LENGTH'); s.L.new(mp.outputs[0], ln.inputs[0])
            return s.mth('SUBTRACT', 1.0, s.rng(ln.outputs['Value'], 1.0 - soft, 1.0))
        if k == 'below': return s.mth('SUBTRACT', 1.0, s.rng(s.Z, M[1], M[2]))
        if k == 'above': return s.rng(s.Z, M[1], M[2])
        if k == 'ahead': return s.rng(s.mth('MULTIPLY', s.Y, -1.0), M[1], M[2])
        if k == 'side': return s.rng(s.AX, M[1], M[2])
        if k == 'noise': return s.rng(s.noise(M[1], M[4]), M[2], M[3])
        if k == 'inv': return s.mth('SUBTRACT', 1.0, s.mask(M[1]))
        if k in ('mul', 'max'):
            v = s.mask(M[1])
            for sub in M[2:]: v = s.mth('MULTIPLY' if k == 'mul' else 'MAXIMUM', v, s.mask(sub))
            return v
        raise ValueError(M)

def coat_material(aid, D):
    """Base colour: the species' colour regions, hair streaks running back along the body and down the legs, a speckle,
    dust on the lower legs (feather scallops and pencilling for the hen).  Roughness by region.  Bump: the hair."""
    C = D['coat']; s = D.get('scale', 1.0); m = bpy.data.materials.new('coat_' + aid); m.use_nodes = True; K = NodeKit(m)
    base = C['base']; bz = C['belly_z'] * (s if aid in ('cow', 'bullock', 'calf') else 1.0)
    col = K.mix(K.rng(K.noise(2.2 / s, 3), 0.35, 0.7), tuple(c * 0.86 for c in base), tuple(min(1.0, c * 1.08) for c in base))
    for M, cc, amt in D['paint']:
        col = K.mix(K.mth('MULTIPLY', K.mask(M), amt), col, cc)
    legm = K.mth('SUBTRACT', 1.0, K.rng(K.Z, bz - 0.06 * s, bz + 0.02 * s))
    if C.get('feathers'):                                                      # hen: overlapping feathers, each pencilled, with a pale shaft
        mp = K.n('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (85.0, 62.0, 85.0); K.L.new(K.obj, mp.inputs['Vector'])
        vo = K.n('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 1.0; vo.inputs['Randomness'].default_value = 0.75; K.L.new(mp.outputs[0], vo.inputs['Vector'])
        loc = K.n('ShaderNodeVectorMath', operation='SUBTRACT'); K.L.new(mp.outputs[0], loc.inputs[0]); K.L.new(vo.outputs['Position'], loc.inputs[1])
        sp = K.n('ShaderNodeSeparateXYZ'); K.L.new(loc.outputs[0], sp.inputs[0]); lx, ly, lz = sp.outputs
        ln = K.n('ShaderNodeVectorMath', operation='LENGTH'); K.L.new(loc.outputs[0], ln.inputs[0]); r_ = ln.outputs['Value']
        shingle = K.rng(K.mth('ADD', ly, K.mth('MULTIPLY', lz, 0.3)), -0.55, 0.45)   # each feather rises towards its free (tail-ward) edge
        fringe = K.rng(r_, 0.38, 0.55)
        pencil = K.rng(K.mth('SINE', K.mth('MULTIPLY', r_, 26.0)), 0.55, 0.95)
        shaft = K.mth('MULTIPLY', K.mth('SUBTRACT', 1.0, K.rng(K.mth('ABSOLUTE', lx), 0.02, 0.07)), K.rng(ly, -0.4, 0.1))
        col = K.mix(K.mth('MULTIPLY', K.mth('SUBTRACT', 1.0, shingle), 0.28), col, (0.05, 0.028, 0.012))
        col = K.mix(K.mth('MULTIPLY', pencil, 0.3), col, (0.05, 0.028, 0.011))
        col = K.mix(K.mth('MULTIPLY', shaft, 0.4), col, (0.32, 0.22, 0.11))
        col = K.mix(K.mth('MULTIPLY', fringe, 0.25), col, (0.26, 0.16, 0.075))
        height = K.mth('ADD', K.mth('MULTIPLY', shingle, 0.8), K.mth('MULTIPLY', shaft, 0.15))
    else:
        fur = C.get('fur')                                                     # short dense fur (dog): finer, shorter streaks in clumps
        sa = (fur['across'] if fur else 75.0) / s; sl = (fur['along'] if fur else 7.0) / s
        body = K.noise((sa, sl, sa * 0.8), 5, rough=0.6); legs = K.noise((sa, sa, sl), 5, rough=0.6)
        hair = K.mixf(legm, body, legs); streak = K.rng(hair, 0.42, 0.72)
        if fur:                                                                # clumps: the coat lies in small overlapping tufts
            ck = fur['clump'] / s; clump = K.noise((ck, ck * 0.45, ck), 3, rough=0.5)
            hair = K.mth('ADD', K.mth('MULTIPLY', hair, 0.65), K.mth('MULTIPLY', clump, 0.5))
            col = K.mix(K.mth('MULTIPLY', K.mth('MULTIPLY', K.rng(body, 0.5, 0.75), K.rng(K.Z, 0.42 * s, 0.54 * s)), 0.4), col, fur['tips'])   # dark-tipped guard hairs on top
        col = K.mix(K.mth('MULTIPLY', streak, C['hair'] * 0.45), col, (0.55, 0.55, 0.55), 'MULTIPLY')
        fine = K.noise(320.0 / s, 2)
        col = K.mix(K.mth('MULTIPLY', K.rng(fine, 0.3, 0.7), 0.25), col, (1.15, 1.12, 1.1), 'MULTIPLY')
        if C['dust'][1] > 0:
            dz = K.mth('MULTIPLY', K.mth('SUBTRACT', 1.0, K.rng(K.Z, C['dust'][0] * s, C['dust'][1] * s)), K.rng(K.noise(9.0 / s, 4), 0.3, 0.6))
            col = K.mix(K.mth('MULTIPLY', dz, 0.55), col, (0.27, 0.21, 0.15))
        height = K.mth('ADD', hair, K.mth('MULTIPLY', fine, 0.25))
    K.L.new(col, K.pr.inputs['Base Color'])
    rgh = C['rough']
    for M, val, amt in D['rough']: rgh = K.mixf(K.mth('MULTIPLY', K.mask(M), amt), rgh, val)
    K.link(rgh, K.pr.inputs['Roughness'])
    bp = K.n('ShaderNodeBump'); bp.inputs['Strength'].default_value = C['bump']; bp.inputs['Distance'].default_value = 0.002 * s; K.L.new(height, bp.inputs['Height']); K.L.new(bp.outputs[0], K.pr.inputs['Normal'])
    return m

def eye_material(D, sx=1):
    """A wet dark eye: black pupil, iris ring, a little sclera at the corners; very low roughness."""
    E = D['eyes']; m = bpy.data.materials.new('eye'); m.use_nodes = True; K = NodeKit(m)
    c, o, h, v = eye_frame(E, 1); r = E['r']; pole = c + o * r
    d = K.dist_to(pole); iris = E.get('iris', (0.06, 0.03, 0.012))
    col = K.mix(K.rng(d, 0.92 * r, 1.0 * r), iris, (0.10, 0.07, 0.06))
    col = K.mix(K.mth('SUBTRACT', 1.0, K.rng(d, 0.32 * r, 0.42 * r)), col, (0.004, 0.004, 0.004))
    K.L.new(col, K.pr.inputs['Base Color']); K.pr.inputs['Roughness'].default_value = 0.04
    return m

def horn_material(D, col0=(0.20, 0.17, 0.13), col1=(0.025, 0.022, 0.02)):
    m = bpy.data.materials.new('horn'); m.use_nodes = True; K = NodeKit(m)
    hn = D.get('horns')
    if hn:
        rt = Bv(hn['root']); tip = Bv(np.array(hn['root']) + np.array(hn['pts'][-1])); Lh = float(np.linalg.norm(tip - rt)) or 0.1
        d = K.dist_to((abs(rt[0]), rt[1], rt[2])); u = K.rng(d, 0.1 * Lh, 1.0 * Lh)
        col = K.mix(u, col0, col1); rings = K.mth('SINE', K.mth('MULTIPLY', d, 2 * math.pi / (0.012 * D.get('scale', 1.0))))
        col = K.mix(K.mth('MULTIPLY', K.mth('SUBTRACT', 1.0, u), 0.12), col, (0.0, 0.0, 0.0))
        K.L.new(col, K.pr.inputs['Base Color'])
        bp = K.n('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; bp.inputs['Distance'].default_value = 0.002
        K.L.new(K.mth('ADD', K.mth('MULTIPLY', rings, K.mth('SUBTRACT', 1.0, u)), K.mth('MULTIPLY', K.noise((40.0, 40.0, 400.0), 3), 0.5)), bp.inputs['Height']); K.L.new(bp.outputs[0], K.pr.inputs['Normal'])
    K.pr.inputs['Roughness'].default_value = 0.42
    return m

def hair_material(col, rough=0.45):
    """Mane, tail and switch hair: strands down z, a sheen."""
    m = bpy.data.materials.new('hair'); m.use_nodes = True; K = NodeKit(m)
    st = K.noise((260.0, 260.0, 9.0), 4); c = K.mix(K.rng(st, 0.35, 0.7), tuple(x * 0.6 for x in col), tuple(min(1, x * 1.6) for x in col))
    K.L.new(c, K.pr.inputs['Base Color']); K.pr.inputs['Roughness'].default_value = rough
    bp = K.n('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.7; bp.inputs['Distance'].default_value = 0.003; K.L.new(st, bp.inputs['Height']); K.L.new(bp.outputs[0], K.pr.inputs['Normal'])
    return m

# ================================================================ alpha-cut cards: hair (mane, tail, switch) and feathers (hen)
# Each card is a ribbon of quads along a path, mapped root (v = 0) to tip (v = 1) onto one column of an RGBA atlas;
# the material cuts at alpha 0.5 (glTF alphaMode MASK), both sides drawn.  Hair atlases are drawn hair by hair by
# lib_scene.hair_card_texture (the character hair cards); the hen's feather atlas is drawn here.
HAIR_COLS = 8                   # lib_scene atlas: 0-2 dense clumps, 3-4 medium, 5 a pointed lock, 6 sparse, 7 stray hairs
FEATHER_COLS = 4                # 0 hackle, 1 tail feather, 2 covert, 3 primary

def card(path, across, half, col, ncols):
    """Ribbon along path (k,3) with half widths half (k,) in directions across (k,3) -> (V, F, UV)."""
    k = len(path); V, UV = [], []; u0 = (col + 0.03) / ncols; u1 = (col + 0.97) / ncols
    for j in range(k):
        v = 0.01 + 0.98 * j / (k - 1); a = unit(across[j])
        V += [np.asarray(path[j]) - a * half[j], np.asarray(path[j]) + a * half[j]]; UV += [(u0, v), (u1, v)]
    return V, [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(k - 1)], UV

def feather_atlas(name, W=512, H=256, seed=3):
    """Hen feathers, drawn: hackle (narrow, pointed, golden with a dark shaft stripe), tail feather (broad, dark
    brown, rounded tip), covert (rounded, pencilled brown with a pale shaft), primary (dark with buff edge bars).
    Barbs run out from the shaft towards the tip; the vane edge is ragged where barbs separate."""
    rng = np.random.default_rng(seed); cw = W // FEATHER_COLS
    y = (np.arange(H) + 0.5) / H; x = (np.arange(cw) + 0.5) / cw * 2 - 1; X, Y = np.meshgrid(x, y)
    img = np.zeros((H, W, 4), np.float32)
    kinds = [  # (half width profile fn, base colour, edge colour, shaft colour, pencil strength, pencil colour)
        (lambda t: 0.62 * np.clip(2.5 * t, 0, 1) * np.sqrt(np.clip(1 - ((t - 0.55) / 0.45).clip(0, None) ** 2, 0, 1)), (0.25, 0.14, 0.045), (0.34, 0.21, 0.07), (0.06, 0.035, 0.012), 0.15, (0.12, 0.06, 0.02)),
        (lambda t: 0.72 * np.clip(3.0 * t, 0, 1) * np.sqrt(np.clip(1 - ((t - 0.72) / 0.28).clip(0, None) ** 2, 0, 1)), (0.065, 0.04, 0.02), (0.10, 0.06, 0.03), (0.03, 0.02, 0.01), 0.35, (0.03, 0.018, 0.009)),
        (lambda t: 0.80 * np.sqrt(np.clip(np.sin(np.pi * np.clip(t, 0, 1) ** 0.6), 0, 1)), (0.15, 0.085, 0.036), (0.20, 0.12, 0.05), (0.30, 0.20, 0.10), 0.45, (0.05, 0.028, 0.012)),
        (lambda t: 0.50 * np.sqrt(np.clip(np.sin(np.pi * np.clip(t, 0, 1) ** 0.55), 0, 1)) * np.where(X > 0, 0.6, 1.0), (0.07, 0.045, 0.022), (0.25, 0.17, 0.08), (0.04, 0.03, 0.015), 0.5, (0.22, 0.15, 0.07))]
    for ci, (prof, base, edge, shaft, pen, pcol) in enumerate(kinds):
        t = (Y - 0.04) / 0.94; hw = prof(t) * (t > 0) * (t < 1)
        barb = (t - 0.55 * np.abs(X)) * 70.0                                     # barbs angle out and towards the tip
        rag = 0.08 * np.sin(barb * 0.9 + rng.uniform(0, 6)) * (rng.random((H, cw)) < 0.85)    # separations in the vane
        inside = np.abs(X) < hw * (1 + rag)
        a = inside.astype(np.float32) * (0.55 + 0.45 * (0.5 + 0.5 * np.sin(barb * 3.1)))  # barbs: fine alternation
        a = np.where(np.abs(X) < 0.03 + 0.02 * (1 - t), 1.0, a) * (t > 0) * (t < 1)        # the shaft
        rel = np.abs(X) / np.maximum(hw, 1e-3)
        c = np.array(base)[None, None] * (0.8 + 0.4 * rel[..., None] * 0.5) * (0.85 + 0.3 * t[..., None])
        c = c + (np.array(edge) - np.array(base))[None, None] * np.clip((rel - 0.7) / 0.3, 0, 1)[..., None]
        if pen: c = c * (1 - pen * (0.5 + 0.5 * np.sin(barb * 0.33))[..., None] ** 4) + np.array(pcol) * pen * (0.5 + 0.5 * np.sin(barb * 0.33))[..., None] ** 4
        c = np.where((np.abs(X) < 0.05 + 0.03 * (1 - t))[..., None], np.array(shaft)[None, None] * np.ones_like(c), c)
        img[:, ci * cw:(ci + 1) * cw, :3] = c; img[:, ci * cw:(ci + 1) * cw, 3] = a
    img[..., :3] = np.where(img[..., :3] <= 0.0031308, img[..., :3] * 12.92, 1.055 * np.power(np.clip(img[..., :3], 0, 1), 1 / 2.4) - 0.055)
    im = bpy.data.images.new(name, W, H, alpha=True); im.pixels.foreach_set(img.ravel()); im.alpha_mode = 'STRAIGHT'; im.file_format = 'PNG'; im.pack()
    return im

def card_material(name, img, rough=0.5):
    """Texture colour as base colour, texture alpha cut at 0.5 (glTF alphaMode MASK), both sides."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; pr = nt.nodes['Principled BSDF']
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.interpolation = 'Linear'; tx.extension = 'EXTEND'
    nt.links.new(tx.outputs['Color'], pr.inputs['Base Color'])
    gt = nt.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = 0.5
    nt.links.new(tx.outputs['Alpha'], gt.inputs[0]); nt.links.new(gt.outputs[0], pr.inputs['Alpha'])
    m.blend_method = 'CLIP'; m.use_backface_culling = False
    pr.inputs['Roughness'].default_value = rough; pr.inputs['Specular IOR Level'].default_value = 0.15
    return m

def ellipse_path(c, sz, side, w, ht, d, L, n):
    """Points falling from the top of a neck section (centre c, up sz, half width w, half height ht) round its side,
    d off the skin, for an arc of length L."""
    pts, th, acc, prev = [], 0.0, 0.0, None
    for _ in range(400):
        p = np.asarray(c) + X3 * side * (w + d) * math.sin(th) + np.asarray(sz) * (ht + d) * math.cos(th)
        if prev is not None: acc += float(np.linalg.norm(p - prev))
        pts.append((acc, p)); prev = p; th += 0.01
        if acc >= L or th > 2.3: break
    A = np.array([a for a, _ in pts]); P = np.array([p for _, p in pts]); tot = A[-1]
    return [P[np.searchsorted(A, tot * j / (n - 1)).clip(0, len(P) - 1)] for j in range(n)]

def cards_spec(aid, D):
    """[(group, [(V, F, UV, root)])]: the alpha cards of an animal; group 'hair' or 'feather'."""
    s = D.get('scale', 1.0); hair, fea = [], []
    rng = np.random.default_rng(7)
    if D.get('mane'):                                                            # horse mane: falls over the off side of the crest
        M = D['mane']; st = [x for x in chain_stations(D['neck'], 4) if -x[0][1] > 0.45]
        N = 30
        for layer, (dd, lk, n_) in enumerate(((0.006, 1.0, N), (0.02, 0.75, N - 6))):
            for i in range(n_):
                u = (i + 0.5 * layer) / n_; q = u * (len(st) - 1); i0 = min(int(q), len(st) - 2); f = q - i0
                a_, b_ = st[i0], st[i0 + 1]; c = a_[0] * (1 - f) + b_[0] * f; sz = unit(a_[2] * (1 - f) + b_[2] * f)
                w = a_[3] * (1 - f) + b_[3] * f; ht = a_[4] * (1 - f) + b_[4] * f
                Lh = M['L'] * lk * (0.8 + 0.25 * rng.random()) * (0.75 + 0.25 * u)
                P = ellipse_path(c, sz, M['side'], w, ht, dd, Lh, 5)
                tang = unit(b_[0] - a_[0]); acr = [tang] * 5
                hw = [0.032 - 0.004 * layer] * 5
                hair.append(card(P, acr, hw, int(rng.integers(0, 5)), HAIR_COLS) + (None,))
        O, ax, nr = head_frame(D['head']); pr = D['head']['prof']; Ff = D['forelock']
        top = lambda s_: np.interp(s_, [r[0] for r in pr], [r[1] for r in pr])
        for k in range(4):                                                     # forelock: locks lying down the forehead
            xk = (k - 1.5) * 0.016; Lk = Ff['L'] * (0.8 + 0.2 * ((k * 3) % 4) / 3); P = []
            for j in range(5):
                v = j / 4; s_ = -0.03 + Lk * v; p = O + ax * s_ + nr * (top(max(s_, 0.0)) + 0.006 + 0.01 * (s_ < 0))
                P.append(Bv((xk * (1 + 0.5 * v), p[0], p[1])))
            hair.append(card(P, [X3] * 5, [0.016 * (1 - 0.3 * v) for v in np.linspace(0, 1, 5)], 5 if k % 2 else 3, HAIR_COLS) + (None,))
    if D.get('horsetail'):                                                       # horse tail: hair from the top and sides of the dock
        T = D['horsetail']; tl = D['tail']; N = 26
        for k in range(N):
            fr = 0.12 + 0.88 * ((k * 7) % N) / N; i0 = min(int(fr * (len(tl) - 1)), len(tl) - 2); f_ = fr * (len(tl) - 1) - i0
            f0 = tl[i0][0] * (1 - f_) + tl[i0 + 1][0] * f_; z0 = tl[i0][1] * (1 - f_) + tl[i0 + 1][1] * f_; r0 = tl[i0][2] * (1 - f_) + tl[i0 + 1][2] * f_
            az = math.radians(-110 + 220 * ((k * 11) % N) / (N - 1)); rad = np.array([math.sin(az), 0.0, math.cos(az)])
            root = Bv((f0 * 0 + 0.0, f0, z0)) + rad * r0 * 0.8
            Lk = T['L'] * (0.85 + 0.2 * rng.random()) - (tl[0][1] - z0) * 0.6
            P = []
            for j in range(7):
                v = j / 6; back = 0.10 * math.sin(math.pi * min(1.0, v * 1.6)) + 0.02 * v
                P.append(root + np.array([rad[0] * (0.02 + 0.07 * v) + 0.01 * math.sin(k + 3 * v), back, -Lk * v ** 1.1]))
            P = [np.asarray(p, float) for p in P]
            fall = [unit(P[min(j + 1, 6)] - P[max(j - 1, 0)]) for j in range(7)]
            acr = [unit(np.cross(fd, rad)) for fd in fall]; hw = [0.035 * (1 - 0.35 * j / 6) for j in range(7)]
            hair.append(card(P, acr, hw, int(rng.integers(0, 3)), HAIR_COLS) + (P[0],))
            if k % 2 == 0: hair.append(card(P, [rad] * 7, [h_ * 0.8 for h_ in hw], int(rng.integers(3, 6)), HAIR_COLS) + (P[0],))
    if D.get('switch'):                                                          # cattle tail switch: a brush of crossed locks
        S = D['switch']; f, z, r = D['tail'][-1]; base = Bv((0, f, z + 0.03 * s))
        for k in range(8):
            az = math.pi * k / 4 + 0.3; rad = np.array([math.cos(az), math.sin(az), 0.0]); Lk = S['L'] * (0.8 + 0.25 * ((k * 5) % 8) / 7)
            P = [base + rad * S['r'] * (0.3 + 0.9 * v) + np.array([0, 0, -Lk * v]) for v in np.linspace(0, 1, 5)]
            hair.append(card(P, [np.cross(rad, Z3)] * 5, [S['r'] * (1.3 - 0.4 * v) for v in np.linspace(0, 1, 5)], int(rng.integers(0, 6)), HAIR_COLS) + (P[0],))
    if D['coat'].get('feathers'):
        fea = hen_cards(D, rng)
    out = []
    if hair: out.append(('hair', hair))
    if fea: out.append(('feather', fea))
    return out

def hen_cards(D, rng):
    """Hen: neck hackles over an S-curved neck, a tail of overlapping feathers angled up in a tent, folded primaries
    and coverts on the wing, saddle feathers over the rump."""
    out = []; st = chain_stations(D['neck'], 3)
    nst = len(st)
    for ring, uu in enumerate((0.95, 0.8, 0.65, 0.5, 0.35, 0.2)):                         # hackles: rings from the head down, over the back and sides
        q = uu * (nst - 1); i0 = min(int(q), nst - 2); f = q - i0; a_, b_ = st[i0], st[i0 + 1]
        c = a_[0] * (1 - f) + b_[0] * f; sz = unit(a_[2] * (1 - f) + b_[2] * f); w = a_[3] * (1 - f) + b_[3] * f; ht = a_[4] * (1 - f) + b_[4] * f; hb = a_[5] * (1 - f) + b_[5] * f
        down = unit(a_[0] - b_[0]) if i0 > 0 else unit(st[0][0] - st[1][0])
        nk = 9 + ring // 2
        for k in range(nk):
            az = math.radians(-145 + 290 * (k + 0.5 * (ring % 2)) / nk); rad = unit(X3 * math.sin(az) + sz * math.cos(az))
            hh = ht if math.cos(az) > 0 else hb
            root = c + X3 * math.sin(az) * w * 0.85 + sz * math.cos(az) * hh * 0.85
            L = 0.03 + 0.007 * ring + 0.004 * rng.random()
            P = [root + down * L * v + rad * (0.0015 + 0.004 * math.sin(math.pi * v * 0.7) + 0.002 * ring * v) for v in np.linspace(0, 1, 4)]
            acr = [unit(np.cross(rad, down))] * 4
            out.append(card(P, acr, [0.010, 0.013, 0.012, 0.008], 0, FEATHER_COLS) + (None,))
    tl = D['tail']; root0 = Bv((0, tl[0][0], tl[0][1]))                          # tail: two tents of overlapping feathers
    for sx in (1, -1):
        for k in range(5):
            el = math.radians(50 - 3.5 * k); spread = 0.010 + 0.008 * k; Lk = 0.11 + 0.01 * k - 0.002 * k * k
            d = unit(np.array([sx * spread * 2.2, math.cos(el), math.sin(el)]))      # back (+y in Blender) and up
            nout = unit(np.array([sx * 0.75, 0.0, 0.65]) - d * (np.array([sx * 0.75, 0.0, 0.65]) @ d))
            P = [root0 + np.array([sx * (0.004 + 0.006 * k), 0.006 * k, -0.004 * k]) + d * Lk * v + nout * (0.004 * k * v) - np.array([0, 0, 0.012 * v * v]) for v in np.linspace(0, 1, 5)]
            out.append(card(P, [unit(np.cross(d, nout))] * 5, [0.02, 0.025, 0.027, 0.027, 0.025], 1, FEATHER_COLS) + (P[0],))
    for k in range(3):                                                           # saddle coverts over the rump towards the tail
        for sx in (1, -1):
            r_ = Bv((sx * (0.018 + 0.012 * k), -0.06 - 0.02 * k, 0.363 - 0.004 * k)); d = unit(np.array([sx * 0.15, 1.0, 0.25]))
            P = [r_ + d * 0.06 * v + np.array([0, 0, 0.004 * math.sin(math.pi * v)]) for v in np.linspace(0, 1, 3)]
            out.append(card(P, [X3] * 3, [0.014, 0.016, 0.012], 2, FEATHER_COLS) + (P[0],))
    (wx, wf, wz), wr = D['wing']
    for sx in (1, -1):                                                           # folded wing: primaries under coverts on the flank
        for k in range(5):
            r_ = Bv((sx * (wx + 0.014 - 0.002 * k), wf - 0.02 - 0.012 * k, wz - 0.012 - 0.006 * k)); d = unit(np.array([0.0, 1.0, 0.18 - 0.03 * k]))
            P = [r_ + d * (0.10 - 0.008 * k) * v + np.array([sx * (0.006 * math.sin(math.pi * v) - 0.012 * v * v), 0, 0]) for v in np.linspace(0, 1, 4)]
            out.append(card(P, [Z3] * 4, [0.011, 0.013, 0.012, 0.009], 3, FEATHER_COLS) + (Bv((sx * (wx + 0.02), wf + 0.02, wz + 0.02)),))   # moves with the wing, not the thigh
        for row in range(0):
            for k in range(5):
                r_ = Bv((sx * (wx + 0.02 - 0.004 * row), wf + 0.06 - 0.028 * k, wz + 0.018)); d = unit(np.array([0.0, 1.0, -0.2]))
                P = [r_ + d * 0.045 * v + np.array([sx * 0.004 * math.sin(math.pi * v), 0, 0]) for v in np.linspace(0, 1, 3)]
                out.append(card(P, [Z3 * 0.9 + d * 0.1] * 3, [0.012, 0.015, 0.012], 2, FEATHER_COLS) + (P[0],))
    return out

def cards_object(name, cards, mat):
    """One mesh of cards with UVs; returns (object, root position per vertex)."""
    V, F, UV, R = [], [], [], []
    for v_, f_, uv_, root in cards:
        b = len(V); V += [tuple(map(float, p)) for p in v_]; F += [tuple(i + b for i in q) for q in f_]; UV += uv_
        R += [np.asarray(root if root is not None else p, float) for p in v_]        # root None: each vertex follows the skin under it
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); me.update()
    uvl = me.uv_layers.new(name='UVMap'); lv = np.zeros(len(me.loops), np.int64); me.loops.foreach_get('vertex_index', lv)
    uvl.data.foreach_set('uv', np.array(UV, np.float32)[lv].ravel())
    for p in me.polygons: p.use_smooth = True
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob, np.array(R)

def copy_root_weights(card_ob, roots, body_ob, nbody):
    """Each card vertex takes the bone weights of the skin vertex nearest its card's root (or nearest itself)."""
    P = np.array([v.co for v in body_ob.data.vertices])[:nbody]
    kd = mathutils.kdtree.KDTree(len(P))
    for i, p in enumerate(P): kd.insert(p, i)
    kd.balance()
    names = [g.name for g in body_ob.vertex_groups]; groups = {g.index: g.name for g in body_ob.vertex_groups}
    for nm in names:
        if nm not in card_ob.vertex_groups: card_ob.vertex_groups.new(name=nm)
    cache = {}
    for vi, r in enumerate(roots):
        key = tuple(np.round(r, 6))
        if key not in cache:
            j = kd.find(tuple(r))[1]; cache[key] = [(groups[g.group], g.weight) for g in body_ob.data.vertices[j].groups]
        for gname, w in cache[key]: card_ob.vertex_groups[gname].add([vi], w, 'REPLACE')

def flat_material(name, col, rough=0.5, bump=0.15, scale=300.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; K = NodeKit(m)
    nz = K.noise(scale, 3); c = K.mix(K.rng(nz, 0.3, 0.7), tuple(x * 0.85 for x in col), tuple(min(1, x * 1.12) for x in col))
    K.L.new(c, K.pr.inputs['Base Color']); K.pr.inputs['Roughness'].default_value = rough
    bp = K.n('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; K.L.new(nz, bp.inputs['Height']); K.L.new(bp.outputs[0], K.pr.inputs['Normal'])
    return m

# ================================================================ build
def mesh_from(name, V, F, recalc=False):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in V], [], F); me.update(); me.validate()
    if recalc:
        import bmesh
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob

def apply_mods(ob):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    for md in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)

def join(obs):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); return obs[0]

def remesh_body(parts, voxel, smooth=8):
    obs = [mesh_from(nm, V, F) for nm, V, F in parts]
    body = join(obs)
    m = body.modifiers.new('rm', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m.use_smooth_shade = True
    s = body.modifiers.new('sm', 'LAPLACIANSMOOTH'); s.iterations = smooth; s.lambda_factor = 0.6; s.use_volume_preserve = True
    apply_mods(body)
    for p in body.data.polygons: p.use_smooth = True
    return body

def decimate_to(ob, tris_target):
    """Collapse-decimate to exactly tris_target triangles where the collapse allows it (the ratio is refined a few
    times from the undecimated mesh; the closest count not above the target is kept), so the LOD counts in the
    catalogue do not drift by a triangle or two when a table changes."""
    ob.data.calc_loop_triangles(); n = len(ob.data.loop_triangles)
    if n <= tris_target: return n
    src = ob.data; tries = []; r = tris_target / n
    for _ in range(8):
        ob.data = src.copy(); d = ob.modifiers.new('dec', 'DECIMATE'); d.ratio = min(1.0, r); d.use_collapse_triangulate = True; apply_mods(ob)
        ob.data.calc_loop_triangles(); k = len(ob.data.loop_triangles); tries.append((k, ob.data))
        if k == tris_target: break
        r *= (tris_target + (0.5 if k < tris_target else -0.5)) / max(k, 1)
    ok = [x for x in tries if x[0] <= tris_target]
    keep = max(ok, key=lambda x: x[0])[1] if ok else min(tries, key=lambda x: x[0])[1]
    ob.data = keep; nm = src.name
    for _, me in tries:
        if me is not keep: bpy.data.meshes.remove(me)
    bpy.data.meshes.remove(src); keep.name = nm
    ob.data.calc_loop_triangles(); return len(ob.data.loop_triangles)

def fix_slivers(ob, min_deg=12.0, rounds=3):
    """Turn edges round needle-thin triangles left by the decimation (the triangle count stays): a sliver flips over
    when the skin bends and shades as a dark notch.  Returns the slivers left."""
    import bmesh
    bm = bmesh.new(); bm.from_mesh(ob.data); lim = math.radians(min_deg)
    def thin(f):
        return min(l.calc_angle() for l in f.loops) < lim
    for _ in range(rounds):
        bad = [f for f in bm.faces if len(f.verts) == 3 and thin(f)]
        if not bad: break
        reg = set(bad)
        for f in bad:
            for e in f.edges: reg.update(e.link_faces)
        edges = list({e for f in reg for e in f.edges if not e.is_boundary and all(len(x.verts) == 3 for x in e.link_faces)})
        bmesh.ops.beautify_fill(bm, faces=list(reg), edges=edges, method='ANGLE')
    left = sum(1 for f in bm.faces if len(f.verts) == 3 and thin(f))
    bm.to_mesh(ob.data); bm.free(); ob.data.update(); return left

def bone_weights(ob, arm, rigid=None, sides=True, smooth=6, damp=None):
    """Vertex groups from the distance to each deform bone, scaled by the flesh round the bone (so a thick torso does not
    pull the legs and a thin leg does not pull the belly); leg bones only on their own side; tail bones only behind; neck
    bones only in front of the withers; ear bones only for the ears.  Then smoothed over the mesh's edges, 4 bones a vertex.
    damp {bone name start: (f full, f none, z low, z high)}: that bone's pull fades out going forward from f full to f none
    above z low .. z high (table metres), so a swinging thigh does not drag the flank into a crease."""
    me = ob.data; P = np.array([v.co for v in me.vertices]); bones = [b for b in arm.data.bones if b.use_deform]; nb = len(bones); nv = len(P)
    H = np.array([b.head_local for b in bones]); Tl = np.array([b.tail_local for b in bones])
    Dm = np.stack([_segd(P, H[i], Tl[i]) for i in range(nb)], 1); gate = np.zeros_like(Dm, bool)
    names = [b.name for b in bones]
    for i, nm in enumerate(names):
        if nm.endswith(('.L', '.R')) and sides:
            sx = 1 if nm.endswith('.L') else -1; gate[P[:, 0] * sx < -0.004, i] = True
        if nm.startswith('tail'): gate[P[:, 1] < arm.data.bones['tail1'].head_local[1] - 0.01, i] = True
        if nm.startswith('ear.'): gate[:, i] = True
        if nm.startswith('neck') and 'neck1' in names: gate[P[:, 1] > arm.data.bones['neck1'].head_local[1] + 0.03, i] = True
    Dm[gate] = 1e9
    near = np.argmin(Dm, 1); rad = np.ones(nb) * 0.05
    for i in range(nb):
        sel = Dm[near == i, i]
        if len(sel) > 8: rad[i] = max(np.median(sel), 0.004)
    keep = np.ones_like(Dm)
    for pre, (f0, f1, z0, z1) in (damp or {}).items():
        sf = np.clip((-P[:, 1] - f0) / (f1 - f0), 0, 1); sz = np.clip((P[:, 2] - z0) / (z1 - z0), 0, 1)
        fade = 1.0 - (sf * sf * (3 - 2 * sf)) * (sz * sz * (3 - 2 * sz))
        for i, nm in enumerate(names):
            if nm.startswith(pre): keep[:, i] = fade
    Wt = (rad[None, :] / np.maximum(Dm, 1e-5)) ** 5 * keep; Wt[gate] = 0
    Wt /= np.maximum(Wt.sum(1, keepdims=True), 1e-12)
    E = np.empty(len(me.edges) * 2, np.int64); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
    cnt = np.zeros(nv); np.add.at(cnt, E[:, 0], 1); np.add.at(cnt, E[:, 1], 1); has = cnt > 0
    for it in range(smooth):
        acc = np.zeros_like(Wt); np.add.at(acc, E[:, 0], Wt[E[:, 1]]); np.add.at(acc, E[:, 1], Wt[E[:, 0]])
        Wt[has] = 0.5 * Wt[has] + 0.5 * acc[has] / cnt[has, None]; Wt *= keep; Wt[gate] = 0
        Wt /= np.maximum(Wt.sum(1, keepdims=True), 1e-12)
    idx = np.argsort(-Wt, 1)[:, :4]; out = np.zeros_like(Wt)
    for k in range(4): out[np.arange(nv), idx[:, k]] = Wt[np.arange(nv), idx[:, k]]
    out[out < 0.02] = 0; out /= np.maximum(out.sum(1, keepdims=True), 1e-9)
    if rigid:
        for vi, bn in rigid.items():
            out[vi] = 0; out[vi, names.index(bn)] = 1.0
    for i, b in enumerate(bones):
        vg = ob.vertex_groups.get(b.name) or ob.vertex_groups.new(name=b.name)
        for vi in np.nonzero(out[:, i] > 0.0)[0]: vg.add([int(vi)], float(out[vi, i]), 'REPLACE')

def build_animal(aid):
    sys.path.insert(0, ROOT); import props as P
    t0 = time.time(); sp = SPEC[aid]; P.reset(); sc = bpy.context.scene
    D = table(aid).D; bird = aid == 'chicken'
    parts = body_parts(D); bones = bird_bones(D) if bird else quad_bones(D)
    hi = remesh_body(parts, sp['voxel']); hi.name = aid + '_hi'
    E = D['eyes']; co = np.empty(len(hi.data.vertices) * 3); hi.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    pk = co[np.argmin(((co - np.asarray(Bv(E['c']))) ** 2).sum(1))] - unit(Bv(E['out'])) * 0.12 * E['r']
    E['c'] = (float(pk[0]), float(-pk[1]), float(pk[2]))                         # the eye centre just under the skin it sits in
    D['marks'].append(dict(k='bump', c=tuple(E['c']), r=(1.6 * E['r'],) * 3, a=-0.42 * E['r'], fine=False))  # eye socket
    sculpt(hi, D['marks'], False)
    lo = hi.copy(); lo.data = hi.data.copy(); sc.collection.objects.link(lo); lo.name = aid + '_LOD0'
    sculpt(hi, D['marks'], True)
    thin_spec = hen_thin(D) if bird else thin_parts(aid, D)
    thin = []
    for nm, V, F, mk, bone in thin_spec:
        ob = mesh_from(nm, V, F, recalc=True)
        for p in ob.data.polygons: p.use_smooth = True
        thin.append((ob, mk, bone))
    n_thin = sum(P.tris(o) for o, _, _ in thin)
    cspec = cards_spec(aid, D); n_cards = sum(2 * len(c[1]) for _, cs in cspec for c in cs)
    n_body = decimate_to(lo, sp['tris'] - n_thin - n_cards)
    if sp.get('slivers'): print('  slivers left %d' % fix_slivers(lo), flush=True)
    C = D['coat']; pts_col = (0.012, 0.010, 0.009)
    mats = {'coat': coat_material(aid, D), 'eye': eye_material(D), 'horn': horn_material(D),
            'hair': hair_material(pts_col), 'comb': flat_material('comb', (0.55, 0.03, 0.02), 0.45, 0.3, 500.0),
            'beak': flat_material('beak', (0.24, 0.19, 0.11), 0.35), 'tail': flat_material('tail', (0.07, 0.04, 0.02), 0.5, 0.3, 120.0),
            'wingtip': flat_material('wingtip', (0.10, 0.05, 0.022), 0.6, 0.3, 120.0), 'leg': flat_material('leg', (0.10, 0.10, 0.10), 0.5, 0.3, 600.0)}
    for o in (hi, lo): o.data.materials.append(mats['coat'])
    rigid = {}; off = len(lo.data.vertices); nbody = off
    for ob, mk, bone in thin:
        ob.data.materials.append(mats[mk])
        if bone:
            for i in range(len(ob.data.vertices)): rigid[off + i] = bone
        off += len(ob.data.vertices)
    hi_thin = []
    for ob, _, _ in thin:
        c = ob.copy(); c.data = ob.data.copy(); sc.collection.objects.link(c); hi_thin.append(c)
    lo = join([lo] + [o for o, _, _ in thin]); hi = join([hi] + hi_thin)
    P.unwrap(lo, margin=0.004, angle=sp.get('uv_angle', 80))
    res = sp['tex']; maps = bake_animal(lo, hi, res)
    bpy.data.objects.remove(hi, do_unlink=True)
    mat = P.game_material('M_' + aid, maps)
    me = lo.data
    for u in [u for u in me.uv_layers if u.name != 'UVMap']: me.uv_layers.remove(u)
    me.materials.clear(); me.materials.append(mat)
    arm = make_armature(aid + '_skeleton', bones)
    bone_weights(lo, arm, rigid, damp=D.get('damp'))
    l1 = lo.copy(); l1.data = lo.data.copy(); sc.collection.objects.link(l1); l1.name = aid + '_LOD1'; l1.data.name = aid + '_LOD1'; lo.data.name = aid + '_LOD0'
    decimate_to(l1, round(0.34 * P.tris(lo)))
    if cspec:                                                                    # alpha-cut hair / feather cards (LOD1: every other card)
        sys.path.insert(0, ROOT); import lib_scene as LS
        for grp, cs in cspec:
            if grp == 'hair': img = LS.hair_card_texture(aid + '_hair', color=(0.014, 0.011, 0.009), seed=21, W=512, H=512)
            else: img = feather_atlas(aid + '_feathers')
            cm = card_material(aid + '_' + grp, img, 0.45 if grp == 'hair' else 0.6)
            for tgt, sub in ((lo, cs), (l1, cs[::2])):
                cob, roots = cards_object(aid + '_' + grp, sub, cm); copy_root_weights(cob, roots, lo, nbody)
                nm_, dn_ = tgt.name, tgt.data.name; join([tgt, cob]); tgt.name = nm_; tgt.data.name = dn_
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
    print('animal %-8s LOD0 %5d LOD1 %5d tris (body %d, thin %d)  %d bones  clips %s  %.0f KB  %.0f s' % (aid, n0, n1, n_body, n_thin, len(entry['bones']), ','.join(clips), entry['bytes'] / 1024, time.time() - t0), flush=True)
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
        if sel: kw.update(cage_extrusion=0.012, max_ray_distance=0.035, normal_space='TANGENT')
        if btype == 'DIFFUSE': kw['pass_filter'] = {'COLOR'}
        sc.cycles.samples = 16 if btype == 'AO' else 4
        bpy.ops.object.bake(**kw)
        for m in lo.data.materials: m.node_tree.nodes.remove(m.node_tree.nodes['_bake'])
    px = lambda im: np.array(im.pixels[:], dtype=np.float32).reshape(res, res, 4)
    col, ao, rgh = px(out['col']), px(out['ao']), px(out['rgh'])
    a = np.clip(ao[..., :1] * 1.1, 0, 1); col[..., :3] *= (0.6 + 0.4 * a); out['col'].pixels.foreach_set(col.ravel())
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
I4 = np.array([1.0, 0, 0, 0])

class Skel:
    def __init__(s, arm):
        s.names = [b.name for b in arm.data.bones]; s.parent = {b.name: (b.parent.name if b.parent else None) for b in arm.data.bones}
        s.rest = {b.name: np.array(b.matrix_local) for b in arm.data.bones}; s.len = {b.name: b.length for b in arm.data.bones}
    def world(s, Q, Lc=None):
        Lc = Lc or {}; W = {}
        for n in s.names:
            M = np.eye(4); M[:3, :3] = qmat(Q.get(n, I4)); T = np.eye(4); T[:3, 3] = Lc.get(n, (0, 0, 0))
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
    perp = np.array([0.0, u[2], -u[1]]) * (1 if bend > 0 else -1)
    if perp[1] * bend < 0: perp = -perp
    return H + u * (a * L1) + perp * h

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
            for path, cnt, getter in (('rotation_quaternion', 4, lambda fr, b=b: fr[0].get(b, I4)), ('location', 3, lambda fr, b=b: np.asarray(fr[1].get(b, (0, 0, 0)), float))):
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

def pulse(t, t0, w=0.02):
    """A quick flick round time t0 of a loop (0..1, wrapping)."""
    d = (t - t0 + 0.5) % 1.0 - 0.5; return math.exp(-(d / w) ** 2)

def clip_frames(aid, name, sk, D):
    """[(rotations {bone: quat}, locations {bone: vec})] per frame, loop flag, speed m/s."""
    sp = SPEC[aid]; bird = aid == 'chicken'; cattle = aid in ('cow', 'bullock', 'calf')
    if name == 'walk': v, T = sp['walk']; duty = 0.6 if bird else 0.66
    elif name == 'trot': v, T = sp['trot']; duty = 0.42
    else: v, T = 0.0, {'idle': 8.0, 'graze': 6.0, 'sniff': 5.0, 'peck': 3.0}[name]; duty = 1.0
    n = int(round(T * FPS)); out = []
    rest = sk.world({}); size = max(t[1] for t in D['torso'])
    down = graze_pose(sk, D, aid, name) if name in ('graze', 'sniff', 'peck') else None
    fwd = 0.10 * size if name == 'graze' else 0.0
    for i in range(n):
        t = i / n; Q, Lc = {}, {}
        ph = 2 * math.pi * t
        # ---- body: bob, pitch, roll, yaw
        if name in ('walk', 'trot'):
            bob = (0.010 if name == 'walk' else 0.022) * size * math.cos(2 * ph)
            hips_loc = np.array([0.0, 0.0, bob - (0.012 * size if name == 'trot' else 0.004 * size)])
            rl = 0.035 if name == 'walk' else 0.015
            Q['hips'] = qmul(qmul(pitch(0.012 * math.sin(2 * ph)), roll_(rl * math.sin(ph))), side(0.03 * math.sin(ph)))
            Q['spine'] = side(-0.015 * math.sin(ph))
            Q['chest'] = qmul(qmul(pitch(0.012 * math.sin(ph * 2)), side(-0.02 * math.sin(ph))), roll_(-rl * 0.6 * math.sin(ph)))
        elif name == 'idle':
            sh = math.sin(ph) * 0.5 + 0.5 * math.sin(ph * 2 + 1)
            hips_loc = np.array([0.0, 0.0, 0.002 * size * math.sin(ph * 6)]); Q['hips'] = roll_(0.014 * sh)
            Q['spine'] = pitch(0.006 * math.sin(ph * 6)); Q['chest'] = qmul(pitch(0.01 * math.sin(ph * 6 + 0.5)), roll_(-0.008 * sh))
        else:
            hips_loc = np.array([0.0, 0.0, 0.002 * size * math.sin(ph * 4)]); Q['hips'] = roll_(0.01 * math.sin(ph))
            Q['spine'] = pitch(0.0); Q['chest'] = pitch(CHEST.get(aid, 0.04) if not bird else 0.0)
        R = sk.rest['hips'][:3, :3]; Lc['hips'] = tuple(R.T @ hips_loc)
        # ---- head and neck
        nk1, nk2, hd = I4, I4, I4
        if name == 'idle':
            look = 0.35 * math.sin(ph) * math.sin(ph * 0.5 + 0.7) if not bird else 0.6 * (1 if (t * 6) % 2 < 1 else -1) * (0.5 + 0.5 * math.sin(ph * 3))
            chew = 0.025 * math.sin(ph * 14) * (0.5 + 0.5 * math.sin(ph)) if cattle or aid == 'goat' else 0.0
            nk1 = qmul(side(look * 0.5), pitch(0.03 * math.sin(ph * 2))); nk2 = side(look * 0.3)
            hd = qmul(side(look * 0.2 + chew), pitch(0.04 * math.sin(ph * 4 + 1) - 0.12 * pulse(t, 0.55, 0.03) * (aid == 'dog')))
        elif name in ('walk', 'trot'):
            nod = (0.06 if aid in ('horse', 'cow', 'bullock', 'calf') else 0.035) * math.sin(2 * ph - 0.6) * (1.0 if name == 'walk' else 0.5)
            nk1 = pitch(nod); nk2 = pitch(nod * 0.3); hd = pitch(-nod * 0.7)
            if bird:                                                              # head held still, then thrust forward
                u = (2 * t) % 1.0; s_ = (u / 0.7) if u < 0.7 else (1 - (u - 0.7) / 0.3); off = (s_ - 0.5) * v * T / 2
                nk1 = pitch(-off * 4.0); nk2 = pitch(off * 7.0); hd = pitch(-off * 3.0)
        else:
            sweep = (0.14 if name != 'peck' else 0.25) * math.sin(ph)
            tug = 0.05 * max(0.0, math.sin(ph * (9 if name == 'graze' else 14))) ** 3 if name != 'peck' else 0.0
            if name == 'peck':
                u = (t / 0.75 * 3) % 1.0; pk = math.sin(math.pi * u / 0.3) if u < 0.3 else 0.0
                frac = 0.55 + 0.45 * pk if t < 0.75 else 0.2 + 0.35 * math.sin(math.pi * (1 - (t - 0.75) / 0.25)) ** 2
                a1, a2, a3 = [x * frac for x in down]
            else: a1, a2, a3 = down
            nk1 = qmul(side(sweep * 0.6), pitch(a1 - tug)); nk2 = qmul(side(sweep * 0.3), pitch(a2)); hd = qmul(pitch(a3 + tug * 1.5), side(0.03 * math.sin(ph * 12) if name == 'graze' else 0.0))
        Q['neck1'], Q['neck2'], Q['head'] = nk1, nk2, hd
        # ---- ears, tail, wings
        for s in 'LR':
            e = 'ear.' + s
            if e in sk.parent:
                sg = 1 if s == 'L' else -1
                if name == 'idle': fl = pulse(t, 0.15 if s == 'L' else 0.5) + pulse(t, 0.82, 0.025)
                elif name in ('graze', 'sniff'): fl = pulse(t, 0.3 if s == 'L' else 0.72)
                else: fl = 0.0
                swiv = 0.12 * math.sin(ph * (1 if name == 'idle' else 0) + (0 if s == 'L' else 1.5)) if aid in ('horse', 'dog') else 0.0
                bobe = 0.05 * math.sin(2 * ph + (0.3 if s == 'L' else 0.0)) if name in ('walk', 'trot') else 0.0
                Q[e] = qmul(side((0.45 * fl + swiv) * sg), pitch(0.2 * fl + bobe))
            w = 'wing.' + s
            if w in sk.parent: Q[w] = pitch(0.04 * math.sin(ph * 2)) if name != 'walk' else pitch(0.06 * math.sin(ph * 2))
        tails = [b for b in ('tail1', 'tail2', 'tail3', 'tail4', 'tail5') if b in sk.parent]
        for k, tb in enumerate(tails, 1):
            if aid == 'dog':
                Q[tb] = side(0.18 * math.sin(ph * (3 if name == 'walk' else 2 if name == 'trot' else 5) - k * 0.3) * (0.4 + 0.2 * k))
            elif aid == 'goat':
                Q[tb] = side(0.3 * math.sin(ph * (8 if name == 'idle' else 4)) * (0.5 + 0.3 * k)) if name != 'walk' else side(0.1 * math.sin(ph) * k)
            elif bird:
                Q[tb] = side(0.06 * math.sin(ph * 2) * k)
            elif name in ('walk', 'trot'):
                Q[tb] = qmul(side(0.13 * math.sin(ph - 0.5 * k) * (0.5 + 0.35 * k)), pitch(0.03 * math.sin(2 * ph - 0.4 * k)))
            else:
                swat = pulse(t, 0.35, 0.05) + 0.7 * pulse(t, 0.42, 0.04)
                Q[tb] = side((0.08 * math.sin(ph * 2 - 0.5 * k) + 0.55 * swat * math.sin(ph * 10 - 0.7 * k)) * (0.5 + 0.35 * k))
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
                    leg_pose(sk, Q, W, rest, names, p, v, T, duty, name, front=(leg == 'front'), LC=Lc, fwd=fwd if (leg == 'front' and s == 'L') else 0.0,
                             reach=sp.get('reach', 0.0) * v * T * duty if (leg == 'front' and p is not None) else 0.0, heel=sp.get('heel', -1.0))
        out.append((Q, Lc))
    return out, True, v

_GRAZE = {}
CHEST = {'dog': 0.25, 'goat': 0.06}                                              # chest pitched down while grazing / sniffing
def graze_pose(sk, D, aid, name):
    """Neck and head pitches that bring the muzzle (beak) to the ground ahead of the fore hooves (cached): the neck
    lowers from its root with both neck bones sharing the bend, and the face hangs steeply as a grazing animal holds it."""
    key = (aid, name)
    if key in _GRAZE: return _GRAZE[key]
    bird = aid == 'chicken'
    W0 = sk.world({'chest': pitch(CHEST.get(aid, 0.04) if not bird else 0.0)}); size = max(t[1] for t in D['torso'])
    rel = {n: np.linalg.inv(sk.rest[sk.parent[n]]) @ sk.rest[n] for n in ('neck1', 'neck2', 'head')}
    base = W0[sk.parent['neck1']]
    toes = [sk.tail(W0, n) for n in sk.names if n.startswith(('front_foot', 'toes'))]; toe_y = min(p[1] for p in toes) if toes else 0.0
    zt = 0.01 if bird else {'sniff': 0.09, 'goat': 0.10}.get(name if name == 'sniff' else aid, 0.025) * size
    face = math.radians({'chicken': 55, 'dog': 55, 'goat': 62}.get(aid, 70))
    ahead = (0.12 if bird else {'goat': 0.2, 'dog': 0.4}.get(aid, 0.3)) * size
    def R(a): M = np.eye(4); M[:3, :3] = qmat(pitch(a)); return M
    best = None
    for a1 in np.linspace(0.0, 1.8, 37):
        W1 = base @ rel['neck1'] @ R(a1)
        for a2 in np.linspace(-0.3, 1.3, 33):
            W2 = W1 @ rel['neck2'] @ R(a2); hb = W2 @ rel['head']
            for a3 in np.linspace(-1.4, 1.2, 27):
                W3 = hb @ R(a3); tip = (W3 @ np.array([0, sk.len['head'], 0, 1]))[:3]; hd = W3[:3, 3]
                dv = tip - hd; ang = math.atan2(-dv[2], math.hypot(dv[0], dv[1])) if dv[1] < 0 else math.pi - math.atan2(-dv[2], math.hypot(dv[0], dv[1]))
                err = 8 * abs(tip[2] - zt) / size + 4 * max(0.0, tip[1] - (toe_y - ahead)) / size + 0.6 * abs(ang - face) + 3.0 * max(0.0, dv[1]) / size + 0.25 * abs(a1 - a2) + 0.05 * (a1 + abs(a2))
                if best is None or err < best[0]: best = (err, (float(a1), float(a2), float(a3)))
    _GRAZE[key] = best[1]; return best[1]

def leg_pose(sk, Q, W, rest, names, p, v, T, duty, clip, front=True, bird=False, LC=None, fwd=0.0, reach=0.0, heel=-1.0):
    """Pose one leg: the foot follows the ground (stance) or a swing arc; joints by planar IK.  fwd: stand this foot
    that much further forward (a grazing animal's leading fore foot); reach: centre this foot's stride that much
    further forward (a dog's fore foot lands well ahead of the shoulder and leaves under the elbow); heel: +1 lifts the heel
    as the stance ends (a paw rolling over its toes), -1 lays the foot flatter."""
    if bird: sc_, up, lo_, can, foot = None, names[0], names[1], names[2], names[3]
    else: sc_, up, lo_, can, foot = names
    top = sk.head(rest, up); toe0 = sk.tail(rest, foot); fet0 = sk.head(rest, foot); L1 = sk.len[up]; L2 = sk.len[lo_]; L3 = sk.len[can]
    stance_len = v * T * duty
    lift = (0.0 if p is None else (0.06 if not bird else 0.035) * (1.6 if clip == 'trot' else 1.0)) * (L1 + L2 + L3) / 0.9
    if p is None:
        dy, dz, flex, roll = -fwd, 0.0, 0.0, 0.0
    elif p < duty:
        s = p / duty; dy = -stance_len / 2 + stance_len * s; dz = 0.0; flex = 0.0; roll = max(0.0, (s - 0.75) / 0.25)
    else:
        s = (p - duty) / (1 - duty); e = 0.5 - 0.5 * math.cos(math.pi * s); dy = stance_len / 2 - stance_len * e
        dz = lift * math.sin(math.pi * s) ** 0.9; flex = math.sin(math.pi * min(1.0, s * 1.25)) ** 1.2; roll = 1.0 - s
    toe = toe0 + np.array([0.0, dy - reach, dz])
    if sc_:
        Q[sc_] = pitch(-0.12 * (dy / max(stance_len, 0.01)) if v else 0.0); W.update(sk.world(Q, LC))
    Hj = sk.head(W, up)
    fdir0 = toe0 - fet0; Lf = np.linalg.norm(fdir0); fa0 = math.atan2(fdir0[1], -fdir0[2])
    fa = fa0 + (0.0 if p is None else (0.5 * heel * roll if p < duty else 0.0) + (0.9 if front else 0.6) * flex * (1 if not bird else -0.8))
    fet = toe - Lf * np.array([0.0, math.sin(fa), -math.cos(fa)])
    cdir0 = fet0 - sk.head(rest, can); ca0 = math.atan2(cdir0[1], -cdir0[2])
    ca = ca0 + (0.0 if p is None else ((1.1 if front else 0.45) * flex * (1 if not bird else -0.6)))
    K = fet - L3 * np.array([0.0, math.sin(ca), -math.cos(ca)])
    mid0 = sk.head(rest, lo_); a0 = top; k0 = sk.head(rest, can); u = (k0 - a0); u /= np.linalg.norm(u)
    bend = 1 if (np.cross(u, mid0 - a0)[0]) > 0 else -1
    J = ik2(Hj, K, L1, L2, 1); Jb = ik2(Hj, K, L1, L2, -1)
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
