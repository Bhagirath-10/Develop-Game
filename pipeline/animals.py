"""Village and town animals: zebu cow, bullock and calf, goat, village dog, hen and horse; and the wild, working and war
animals: elephants, chital, golden jackal, mongoose, donkey, Indian vulture and house crow.  Made here from nothing (no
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
The wild, working and war animals (their feet stay within a few millimetres of their place at the clip's speed: 'slip_mm'):
    walk, trot          as above; an elephant's 'trot' is its fast walk (it never trots), 'charge' the fastest, ears spread
    run                 gallop (chital, jackal)
    graze, sniff        an elephant's 'graze' takes grass with the trunk and puts it in the mouth
    trumpet, howl       played once (elephant, jackal), from the idle pose back to it
    walk, hop, peck     vulture, crow
    takeoff             played once: crouch, spring at about a quarter of the clip, three beats; it ends where 'fly' begins
    fly, glide          loops; the body stays over the origin at standing height, the game lifts and moves it
Seats of the elephants (bones, upright, +Z forward in the file): seat_mahout on the neck, seat_rider and seat_rider2 on the
back (on top of the pad where there is one).  The birds have their wings twice, folded (bones fold.L / fold.R) and open
(wing1-3), and every clip shows one pair by the bones' scale; the file's rest pose has them folded.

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

ELE = ['idle', 'walk', 'trot', 'charge', 'graze', 'trumpet']
SPEC = {
    'cow':     dict(roster='cow', name='Zebu cow (Hariana type, white-grey)', tris=11600, max_tris=12000, tex=1024, voxel=0.0075, clips=['idle', 'walk', 'graze'], walk=(1.05, 1.25), zones=['courtyard', 'house_front', 'village', 'field_edge', 'river_bank', 'well_square', 'market_street']),
    'bullock': dict(roster='ox_draught', name='Zebu bullock (draught ox, Kankrej type)', tris=11600, max_tris=12000, tex=1024, voxel=0.008, clips=['idle', 'walk', 'graze'], walk=(1.0, 1.35), zones=['house_front', 'gate', 'field_edge', 'market_street', 'village', 'courtyard']),
    'calf':    dict(roster='cow', name='Zebu calf', tris=7700, max_tris=8000, tex=1024, voxel=0.0048, clips=['idle', 'walk', 'graze'], walk=(0.9, 0.9), zones=['courtyard', 'village', 'field_edge', 'river_bank', 'market_street']),
    'goat':    dict(roster='goat', name='Goat (Indian, long ears)', tris=7700, max_tris=8000, tex=1024, voxel=0.0042, clips=['idle', 'walk', 'trot', 'graze'], walk=(0.9, 0.8), trot=(2.0, 0.5), zones=['courtyard', 'village', 'field_edge', 'house_front']),
    'dog':     dict(roster='dog_village', name='Village dog (Indian pariah type)', tris=7700, max_tris=8000, tex=1024, voxel=0.0036, clips=['idle', 'walk', 'trot', 'sniff'], walk=(0.85, 0.6), trot=(2.2, 0.4), reach=0.2, heel=1.0, uv_angle=66, slivers=True, zones=['house_front', 'market_street', 'village', 'gate', 'well_square', 'field_edge']),
    'chicken': dict(roster='junglefowl', name='Village hen (red junglefowl type)', tris=3850, max_tris=4000, tex=512, voxel=0.0022, clips=['idle', 'walk', 'peck'], walk=(0.45, 0.5), zones=['courtyard', 'village', 'house_front']),
    'horse':   dict(roster='horse_riding', name='Horse (bay, riding / chariot; Marwari type)', tris=11600, max_tris=12000, tex=1024, voxel=0.008, clips=['idle', 'walk', 'trot', 'graze'], walk=(1.6, 1.1), trot=(3.6, 0.72), zones=['gate', 'school_of_arms', 'market_street']),
    # wild, working and war animals (no zones: missions and the wild life of the land place them, not the towns)
    'elephant':       dict(roster='elephant_work', name='Elephant (Asian bull, tusker)', tris=12000, max_tris=12000, tex=1024, voxel=0.0135, clips=ELE, walk=(1.6, 1.35), trot=(4.2, 0.76), charge=(5.6, 0.66), zones=[]),
    'elephant_work':  dict(roster='elephant_work', name='Working elephant (rope girths and a sack pad)', tris=13200, max_tris=14000, tex=1024, voxel=0.0135, clips=ELE, walk=(1.6, 1.35), trot=(4.2, 0.76), charge=(5.6, 0.66), zones=[]),
    'elephant_war':   dict(roster='elephant_war', name='War elephant (caparison, pad, bells, tusk rings)', tris=14600, max_tris=15000, tex=1024, voxel=0.0135, clips=ELE, walk=(1.6, 1.35), trot=(4.2, 0.76), charge=(5.6, 0.66), zones=[]),
    'elephant_young': dict(roster='elephant_work', name='Young elephant (no tusks)', tris=9600, max_tris=10000, tex=1024, voxel=0.0085, clips=ELE, walk=(1.2, 1.1), trot=(3.2, 0.60), charge=(4.4, 0.50), zones=[]),
    'chital':         dict(roster='chital', name='Chital stag (spotted deer, antlers)', tris=9600, max_tris=10000, tex=1024, voxel=0.0046, clips=['idle', 'walk', 'trot', 'run', 'graze'], walk=(1.1, 1.0), trot=(3.0, 0.60), run=(8.0, 0.4667), zones=[]),
    'chital_doe':     dict(roster='chital', name='Chital doe (spotted deer)', tris=8600, max_tris=9000, tex=1024, voxel=0.0038, clips=['idle', 'walk', 'trot', 'run', 'graze'], walk=(1.0, 0.9333), trot=(2.8, 0.5667), run=(7.6, 0.4333), zones=[]),
    'jackal':         dict(roster='jackal', name='Golden jackal', tris=7700, max_tris=8000, tex=1024, voxel=0.0034, clips=['idle', 'walk', 'trot', 'run', 'sniff', 'howl'], walk=(0.9, 0.6667), trot=(2.0, 0.3333), run=(6.0, 0.3667), uv_angle=66, zones=[]),
    'mongoose':       dict(roster='mongoose', name='Mongoose, one half of it gold (Ashvamedhika Parva 90)', tris=4600, max_tris=5000, tex=512, voxel=0.0017, clips=['idle', 'walk', 'trot', 'run', 'sniff'], walk=(0.45, 0.50), trot=(1.05, 0.2667), run=(2.8, 0.30), uv_angle=66, zones=[]),
    'donkey':         dict(roster='donkey', name='Donkey (grey, dark cross on the back)', tris=10600, max_tris=11000, tex=1024, voxel=0.0064, clips=['idle', 'walk', 'trot', 'graze'], walk=(1.2, 1.0333), trot=(2.8, 0.60), zones=[]),
    'vulture':        dict(roster='vulture', name='Indian vulture', tris=5600, max_tris=6000, tex=1024, voxel=0.0044, clips=['idle', 'walk', 'hop', 'peck', 'takeoff', 'fly', 'glide'], walk=(0.55, 0.9), hop=(1.3, 0.50), fly=(11.0, 0.50), glide=(12.0, 6.0), zones=[]),
    'crow':           dict(roster='crow', name='House crow (grey neck)', tris=3900, max_tris=4000, tex=512, voxel=0.0019, clips=['idle', 'walk', 'hop', 'peck', 'takeoff', 'fly', 'glide'], walk=(0.40, 0.5333), hop=(1.0, 0.3333), fly=(9.0, 0.30), glide=(9.0, 4.0), zones=[]),
}
SPARE = ('mongoose',)                                                            # (the page goes on without it: preview/src/game/acting_animals.js has a drawing of it)
ONCE = ('trumpet', 'takeoff', 'howl')                                             # clips played once (from the idle pose back to it; a take-off ends in the first moment of 'fly')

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
    if aid in WILD: return WILD[aid](aid)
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
        elif shape == 'fox': wd = W * max(0.05, math.sin(math.pi * (0.27 + 0.71 * u))) ** 0.85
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
        if k == 'left':                                                        # one half of the beast only (the mongoose): 0 on its right, 1 on its left
            return s.rng(s.X, M[1], M[2])
        if k == 'noise': return s.rng(s.noise(M[1], M[4]), M[2], M[3])
        if k == 'spots':                                                       # rows of round spots along the body: the girth unrolled round its middle line
            _, zc, R, fr, r0, soft = M; a = s.mth('ARCTAN2', s.AX, s.mth('SUBTRACT', s.Z, zc)); cb = s.n('ShaderNodeCombineXYZ'); s.L.new(s.mth('MULTIPLY', s.Y, fr), cb.inputs[0]); s.L.new(s.mth('MULTIPLY', a, R * fr), cb.inputs[1])
            vo = s.n('ShaderNodeTexVoronoi', voronoi_dimensions='2D'); vo.inputs['Scale'].default_value = 1.0; vo.inputs['Randomness'].default_value = 0.62; s.L.new(cb.outputs[0], vo.inputs['Vector'])
            return s.mth('SUBTRACT', 1.0, s.rng(vo.outputs['Distance'], r0 - soft, r0 + soft))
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
    if C.get('hide'): col, height = hide_color(K, C, s, col)
    elif C.get('feathers'):                                                      # hen: overlapping feathers, each pencilled, with a pale shaft
        mp = K.n('ShaderNodeMapping'); fe = C['feathers'] if isinstance(C['feathers'], dict) else {}; dk = fe.get('dark', (0.05, 0.028, 0.012)); on = K.mth('SUBTRACT', 1.0, K.mask(C['bare'])) if C.get('bare') else 1.0
        mp.inputs['Scale'].default_value = fe.get('scale', (85.0, 62.0, 85.0)); K.L.new(K.obj, mp.inputs['Vector'])
        vo = K.n('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 1.0; vo.inputs['Randomness'].default_value = 0.75; K.L.new(mp.outputs[0], vo.inputs['Vector'])
        loc = K.n('ShaderNodeVectorMath', operation='SUBTRACT'); K.L.new(mp.outputs[0], loc.inputs[0]); K.L.new(vo.outputs['Position'], loc.inputs[1])
        sp = K.n('ShaderNodeSeparateXYZ'); K.L.new(loc.outputs[0], sp.inputs[0]); lx, ly, lz = sp.outputs
        ln = K.n('ShaderNodeVectorMath', operation='LENGTH'); K.L.new(loc.outputs[0], ln.inputs[0]); r_ = ln.outputs['Value']
        shingle = K.rng(K.mth('ADD', ly, K.mth('MULTIPLY', lz, 0.3)), -0.55, 0.45)   # each feather rises towards its free (tail-ward) edge
        fringe = K.rng(r_, 0.38, 0.55)
        pencil = K.rng(K.mth('SINE', K.mth('MULTIPLY', r_, 26.0)), 0.55, 0.95)
        shaft = K.mth('MULTIPLY', K.mth('SUBTRACT', 1.0, K.rng(K.mth('ABSOLUTE', lx), 0.02, 0.07)), K.rng(ly, -0.4, 0.1))
        amt = lambda v, a: K.mth('MULTIPLY', K.mth('MULTIPLY', v, a), on) if C.get('bare') else K.mth('MULTIPLY', v, a)
        col = K.mix(amt(K.mth('SUBTRACT', 1.0, shingle), fe.get('under', 0.28)), col, dk)
        col = K.mix(amt(pencil, fe.get('pencil', 0.3)), col, fe.get('dark', (0.05, 0.028, 0.011)))
        col = K.mix(amt(shaft, fe.get('line', 0.4)), col, fe.get('shaft', (0.32, 0.22, 0.11)))
        col = K.mix(amt(fringe, fe.get('fringe', 0.25)), col, fe.get('edge', (0.26, 0.16, 0.075)))
        height = K.mth('ADD', K.mth('MULTIPLY', shingle, 0.8), K.mth('MULTIPLY', shaft, 0.15))
        if C.get('bare'): height = K.mth('MULTIPLY', height, on)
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
    bp = K.n('ShaderNodeBump'); bp.inputs['Strength'].default_value = C['bump']; bp.inputs['Distance'].default_value = (0.009 if C.get('hide') else 0.002) * s; K.L.new(height, bp.inputs['Height']); K.L.new(bp.outputs[0], K.pr.inputs['Normal'])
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

def feather_atlas(name, W=512, H=256, seed=3, kinds=None):
    """Hen feathers, drawn: hackle (narrow, pointed, golden with a dark shaft stripe), tail feather (broad, dark
    brown, rounded tip), covert (rounded, pencilled brown with a pale shaft), primary (dark with buff edge bars).
    Barbs run out from the shaft towards the tip; the vane edge is ragged where barbs separate."""
    rng = np.random.default_rng(seed); cw = W // FEATHER_COLS
    y = (np.arange(H) + 0.5) / H; x = (np.arange(cw) + 0.5) / cw * 2 - 1; X, Y = np.meshgrid(x, y)
    img = np.zeros((H, W, 4), np.float32)
    kinds = kinds or [  # (half width profile fn, base colour, edge colour, shaft colour, pencil strength, pencil colour)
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
        R += [root if isinstance(root, list) else np.asarray(root if root is not None else p, float) for p in v_]        # root None: each vertex follows the skin under it; a list: its bones and weights
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); me.update()
    uvl = me.uv_layers.new(name='UVMap'); lv = np.zeros(len(me.loops), np.int64); me.loops.foreach_get('vertex_index', lv)
    uvl.data.foreach_set('uv', np.array(UV, np.float32)[lv].ravel())
    for p in me.polygons: p.use_smooth = True
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob, R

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
        if isinstance(r, list):
            for gname, w in r: card_ob.vertex_groups[gname].add([vi], w, 'REPLACE')
            continue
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

# ================================================================ wild, working and war animals
# The same steps as above with, per animal, its own bones, pieces and movement: a table's D['wild'] names the functions
# (bones, pieces, cards, frames) that take the place of the village animals' ones.
ELE_KEYS = ('elephant', 'elephant_work', 'elephant_war', 'elephant_young')

def about(sk, bone, axis, ang):
    """A turn of a bone about an axis given in the rest pose's space (Blender x left, -y forward, z up)."""
    return qaxis(sk.rest[bone][:3, :3].T @ np.asarray(axis, float), ang)

def elephant_tab(aid):
    """The Asian elephant (a grown tusker, 2.75 m at the shoulder, about as long from forehead to rump): a convex back,
    the twin-domed forehead the highest point, small ears that do not cover the shoulder with the top edge folded over,
    pillar legs (the sole's rim is half the shoulder height) with five nails before and four behind, a trunk to the
    ground.  The young one is the same animal smaller, without tusks."""
    young = aid == 'elephant_young'; t = Tab(0.60 if young else 1.0); D = t.D; k = t.s
    D['torso'] = t.rows([(-1.33, 1.96, 1.60, 0.12, 0.9, 0.9, 0.5), (-1.27, 2.15, 1.36, 0.31, 0.85, 0.9, 0.5), (-1.10, 2.36, 1.20, 0.47, 0.72, 0.9, 0.48),
                         (-0.85, 2.53, 1.13, 0.57, 0.58, 0.9, 0.46), (-0.55, 2.67, 1.07, 0.65, 0.5, 0.88, 0.44), (-0.20, 2.77, 1.03, 0.71, 0.46, 0.86, 0.43),
                         (0.15, 2.80, 1.04, 0.72, 0.45, 0.85, 0.43), (0.45, 2.77, 1.08, 0.68, 0.45, 0.82, 0.44), (0.72, 2.69, 1.15, 0.60, 0.48, 0.8, 0.46),
                         (0.95, 2.57, 1.27, 0.50, 0.55, 0.8, 0.48), (1.12, 2.42, 1.44, 0.38, 0.6, 0.8, 0.5), (1.22, 2.28, 1.60, 0.20, 0.7, 0.8, 0.5)], 4)
    D['neck'] = t.rows([(0.72, 2.06, 0.45, 0.58, 0.60, 0.55, 0.8), (0.98, 2.13, 0.40, 0.50, 0.52, 0.55, 0.8), (1.20, 2.20, 0.35, 0.46, 0.45, 0.6, 0.8), (1.38, 2.24, 0.30, 0.40, 0.36, 0.7, 0.8)], 5)
    t.head((1.24, 2.60), 56, 1.05, [(-0.12, 0.10, 0.12, 0.16, 0.9, 0.9), (0.0, 0.26, 0.26, 0.31, 0.9, 0.9), (0.18, 0.325, 0.38, 0.365, 0.85, 0.85), (0.38, 0.325, 0.44, 0.355, 0.8, 0.8),
                                    (0.58, 0.29, 0.42, 0.30, 0.8, 0.75), (0.76, 0.24, 0.33, 0.245, 0.85, 0.8), (0.92, 0.19, 0.22, 0.20, 0.9, 0.9), (1.05, 0.10, 0.12, 0.12, 0.9, 0.9)])
    # the trunk: (f, z, half width, front, back), hanging, the tip curled a little forward
    trunk = [(1.66, 2.14, 0.205, 0.17, 0.20), (1.80, 1.86, 0.180, 0.165, 0.18), (1.885, 1.55, 0.152, 0.148, 0.155), (1.925, 1.22, 0.128, 0.128, 0.132), (1.935, 0.90, 0.108, 0.110, 0.110),
             (1.945, 0.62, 0.091, 0.094, 0.090), (1.985, 0.40, 0.077, 0.080, 0.074), (2.065, 0.235, 0.066, 0.066, 0.062), (2.165, 0.165, 0.058, 0.055, 0.052)]
    D['trunk'] = t.rows(trunk, 5)
    D['front'] = dict(x=0.36 * k, pts=t.rows([(0.52, 2.30), (0.93, 1.72), (0.68, 1.28), (0.74, 0.62), (0.76, 0.21), (0.79, 0.12), (0.955, 0.0)], 2),
                      flesh=t.rows([(0.84, 1.78, 0.19, 0.26, 0.28), (0.78, 1.52, 0.215, 0.24, 0.26), (0.735, 1.30, 0.205, 0.215, 0.235), (0.735, 1.10, 0.180, 0.185, 0.20), (0.74, 0.88, 0.162, 0.165, 0.168),
                                    (0.75, 0.66, 0.156, 0.163, 0.150), (0.755, 0.46, 0.142, 0.145, 0.138), (0.76, 0.28, 0.150, 0.152, 0.150), (0.765, 0.15, 0.178, 0.185, 0.178), (0.765, 0.055, 0.200, 0.212, 0.198),
                                    (0.765, -0.006, 0.195, 0.207, 0.190)], 5))
    D['hind'] = dict(x=0.33 * k, pts=t.rows([(-0.95, 1.80), (-0.73, 1.08), (-0.93, 0.50), (-0.905, 0.19), (-0.88, 0.11), (-0.70, 0.0)], 2),
                     flesh=t.rows([(-0.93, 1.74, 0.21, 0.30, 0.30), (-0.88, 1.48, 0.235, 0.28, 0.32), (-0.80, 1.24, 0.215, 0.235, 0.275), (-0.80, 1.05, 0.185, 0.195, 0.215), (-0.85, 0.82, 0.155, 0.158, 0.165),
                                   (-0.895, 0.60, 0.142, 0.143, 0.152), (-0.905, 0.42, 0.134, 0.136, 0.140), (-0.90, 0.26, 0.142, 0.146, 0.142), (-0.895, 0.14, 0.165, 0.176, 0.166), (-0.89, 0.05, 0.182, 0.198, 0.184),
                                   (-0.89, -0.006, 0.178, 0.194, 0.178)], 5))
    D['tail'] = t.rows([(-1.24, 2.14, 0.085), (-1.375, 1.93, 0.052), (-1.42, 1.65, 0.037), (-1.43, 1.32, 0.029), (-1.42, 1.02, 0.024)], 3); D['switch'] = dict(L=0.30 * k, r=0.02 * k, n=9)
    # skull and jaw
    t.ell((0.130, 1.33, 2.605), (0.235, 0.30, 0.305), 28); t.ell((0.20, 1.34, 2.42), (0.19, 0.25, 0.32), 10); t.ell((0.0, 1.36, 2.60), (0.24, 0.30, 0.285), 28, mirror=False); t.ell((0.0, 1.15, 2.46), (0.30, 0.34, 0.26), 0, mirror=False); t.ell((0.085, 1.475, 2.47), (0.215, 0.215, 0.36), 24)            # the two domes
    t.ell((0.20, 1.36, 2.02), (0.165, 0.25, 0.32), -20); t.ell((0.0, 1.41, 1.70), (0.150, 0.24, 0.15), -30, mirror=False); t.ell((0.0, 1.555, 1.535), (0.058, 0.125, 0.062), -36, mirror=False)   # jaws, chin and lip
    t.ell((0.165, 1.68, 1.95), (0.095, 0.13, 0.24), 24)                                                                             # tusk sheaths
    t.ell((0.0, 1.62, 2.32), (0.20, 0.17, 0.22), 30, mirror=False)                                                                  # root of the trunk
    t.ell((0.0, 1.22, 1.85), (0.22, 0.24, 0.24), -30, mirror=False)                                                                  # throat
    # body masses
    t.ell((0.40, 0.78, 1.75), (0.20, 0.36, 0.48), 12); t.ell((0.27, 0.95, 1.70), (0.25, 0.24, 0.40), 10); t.ell((0.38, -0.88, 1.70), (0.215, 0.40, 0.52), -6); t.ell((0.0, 0.95, 1.42), (0.30, 0.24, 0.24), mirror=False)
    t.ell((0.0, -1.18, 2.12), (0.14, 0.14, 0.17), mirror=False)
    # sculpt: landmarks out, hollows in, big folds
    t.bump((0.0, 1.45, 2.90), (0.05, 0.20, 0.16), -0.022); t.bump((0.33, 1.46, 2.46), (0.12, 0.10, 0.12), -0.045)                    # the dip between the domes, the temple hollow
    t.line([(0.25, 1.66, 2.38), (0.33, 1.54, 2.30)], 0.05, 0.022); t.bump((0.33, 1.36, 2.17), (0.1, 0.10, 0.08), 0.02)                 # brow, cheek bone
    t.bump((0.33, 1.44, 2.33), (0.03, 0.02, 0.035), -0.012, fine=True)                                                              # the gland of the temple
    t.line([(0.0, -1.18, 2.32), (0.0, -0.60, 2.68), (0.0, 0.0, 2.82), (0.0, 0.62, 2.74)], 0.075, 0.022)                              # spine
    t.bump((0.40, -0.98, 2.28), (0.12, 0.14, 0.12), 0.030); t.bump((0.50, -0.62, 1.92), (0.16, 0.16, 0.30), -0.045)                   # hip bone, flank hollow
    t.line([(0.42, 0.50, 2.35), (0.55, 0.93, 1.75)], 0.07, 0.030); t.line([(0.48, 0.36, 2.25), (0.58, 0.50, 1.50)], 0.08, -0.022)       # shoulder blade and behind it
    t.bump((0.45, 0.62, 1.30), (0.10, 0.08, 0.10), 0.025); t.bump((0.36, 0.90, 0.64), (0.14, 0.09, 0.10), 0.012); t.bump((0.36, -0.58, 1.08), (0.14, 0.09, 0.12), 0.022)     # elbow, wrist, knee
    t.ribs((0.66, 0.0, 1.95), (0.30, 0.55, 0.45), 0.17, 0.003, 0.25)
    t.line([(0.40, -0.42, 1.18), (0.44, -0.62, 1.42), (0.42, -0.70, 1.75)], 0.05, 0.020)                                              # the skin fold from belly to thigh
    t.folds((0.36, 0.76, 0.45), (0.25, 0.25, 0.30), (0, 0.1, 1), 0.085, 0.0045, fine=True); t.folds((0.33, -0.90, 0.45), (0.25, 0.25, 0.26), (0, 0.1, 1), 0.08, 0.0045, fine=True)
    t.folds((0.36, 0.62, 1.30), (0.25, 0.25, 0.22), (0, 0.5, 1), 0.075, 0.006, fine=True); t.folds((0.28, 0.98, 2.0), (0.30, 0.18, 0.40), (0, 1, 0.1), 0.085, 0.007, fine=True)
    t.folds((0.36, -0.70, 1.15), (0.25, 0.25, 0.25), (0, -0.4, 1), 0.085, 0.005, fine=True); t.folds((0.1, -1.27, 1.75), (0.3, 0.2, 0.35), (0.25, 0, 1), 0.07, 0.005, fine=True)
    t.line([(0.20, 1.44, 1.80), (0.12, 1.62, 1.66)], 0.022, -0.022)                                                                   # the mouth
    # eyes, ears, tusks
    D['eyes'] = dict(c=t.sc((0.335, 1.565, 2.225)), r=0.030 * k * (1.15 if young else 1.0), out=(1.0, 0.42, 0.0), open=(46, 25), iris=(0.055, 0.028, 0.012), sink=0.70, q=0.7)
    D['flap'] = dict(inner=t.rows([(0.250, 1.27, 2.70), (0.315, 1.31, 2.56), (0.340, 1.33, 2.41), (0.345, 1.34, 2.26), (0.335, 1.35, 2.12), (0.310, 1.36, 2.00)], 3),
                     outer=t.rows([(0.40, 1.00, 2.76), (0.56, 0.77, 2.64), (0.68, 0.67, 2.38), (0.69, 0.73, 2.12), (0.62, 0.90, 1.89), (0.48, 1.13, 1.69)], 3), thick=0.020 * k, fold=0.10 * k)
    if not young:
        D['horns'] = dict(root=t.sc((0.165, 1.735, 1.80)), pts=[t.sc(p) for p in ((0, 0, 0), (0.035, 0.12, -0.165), (0.06, 0.31, -0.29), (0.065, 0.53, -0.335), (0.045, 0.74, -0.285), (0.01, 0.88, -0.19))],
                          r=(0.052, 0.013), cols=((0.62, 0.47, 0.28), (0.74, 0.64, 0.46)), plain=True)
    D['poll'] = t.sc((1.42, 2.98)); D['muzzle'] = t.sc((1.78, 1.98))
    # the skin
    D['coat'] = dict(base=(0.150, 0.128, 0.108), rough=0.88, hide=True, bump=1.0, belly_z=1.1)
    t.paint(('mul', t.m_above(2.05, 2.75), t.m_noise(1.7, 0.30, 0.62)), (0.300, 0.235, 0.165), 0.55)                                   # dust thrown on the back and the head
    t.paint(('mul', t.m_below(0.25, 1.05), t.m_noise(2.6, 0.30, 0.65)), (0.235, 0.180, 0.125), 0.65)                                   # dried mud on the legs
    t.paint(('mul', ('inv', t.m_side(0.2, 0.5)), t.m_below(1.12, 1.35), t.m_above(0.9, 1.0)), (0.10, 0.082, 0.068), 0.5)                # the belly
    t.paint(t.m_noise(0.9, 0.42, 0.62), (0.105, 0.092, 0.082), 0.45)                                                                     # darker clouds
    pink = (0.40, 0.235, 0.175)
    t.paint(('mul', t.m_ell((0.0, 1.95, 1.62), (0.30, 0.22, 0.75), 0.8), t.m_noise(24.0, 0.52, 0.60, 3), t.m_noise(3.0, 0.38, 0.60)), pink, 0.75)   # freckled pink on the trunk
    t.paint(('mul', t.m_ell((0.60, 0.92, 1.90), (0.35, 0.28, 0.34), 0.7), t.m_noise(26.0, 0.50, 0.58, 3)), pink, 0.60)                    # and the rim of the ears
    t.paint(t.m_ell((0.335, 1.565, 2.225), (0.09, 0.075, 0.065), 0.7), (0.075, 0.060, 0.050), 0.8)
    t.paint(('mul', t.m_ell((0.33, 1.47, 2.24), (0.05, 0.05, 0.16), 0.8), t.m_noise(8.0, 0.3, 0.6)), (0.06, 0.048, 0.04), 0.5)              # the tear stain
    t.rough(t.m_ell((0.0, 2.16, 0.17), (0.07, 0.07, 0.06), 0.6), 0.45)
    D['gear'] = {'elephant_work': 'work', 'elephant_war': 'war'}.get(aid)
    D['wild'] = dict(parts=lambda D: [('trunk',) + loft(chain_stations(D['trunk']), 20)], bones=elephant_bones, pieces=elephant_pieces, frames=elephant_frames, attrs=trunk_attrs, gates=elephant_gates(D), smooth=14, even=14)
    D['damp'] = {'hind_upper': t.sc((-0.62, -0.25, 1.2, 1.5)), 'hind_lower': t.sc((-0.62, -0.25, 1.2, 1.5)), 'scapula': t.sc((0.35, -0.15, 0.2, 0.4))}
    return t

def elephant_gates(D):
    """{bone: P -> True where it has no pull}: the trunk's bones take the trunk only, the jaw the chin only."""
    k = D['scale']; T = D['trunk']; G = {}
    for i in range(1, 7): G['trunk%d' % i] = lambda P, i=i: (P[:, 1] > -1.52 * k) | (P[:, 2] > (2.30 - 0.1 * i) * k) | (np.abs(P[:, 0]) > 0.30 * k)
    G['jaw'] = lambda P: (P[:, 1] > -1.32 * k) | (P[:, 2] > 1.80 * k - 0.62 * (-P[:, 1] - 1.44 * k)) | (P[:, 1] < -1.69 * k) | (P[:, 2] < 1.38 * k)
    notrunk = lambda P: (P[:, 1] < -1.80 * k) & (P[:, 2] < 1.55 * k)
    for n in ('scapula.L', 'scapula.R', 'chest', 'neck1', 'neck2'): G[n] = notrunk
    G['neck1'] = lambda P: notrunk(P) | (P[:, 1] > -0.70 * k)
    G['head'] = lambda P: (P[:, 1] < -1.70 * k) & (P[:, 2] < 1.45 * k)
    return G

TRUNK_AT = [0, 1.45, 2.9, 4.3, 5.6, 6.8, 8]                                       # the bones' joints along the trunk's rows

def elephant_bones(D):
    k = D['scale']; b = quad_bones(dict(D, ears=dict(root=(0.33 * k, 1.3 * k, 2.4 * k), dir=(0.6, -1, 0), L=0.4 * k)))
    out = []; F = D['flap']; I, O = np.array(F['inner']), np.array(F['outer'])
    nk = (0, -0.86 * k, 2.10 * k), (0, -1.10 * k, 2.26 * k), (0, -1.26 * k, 2.38 * k)
    for nm, h, t_, par, df in b:
        if nm == 'chest': t_ = nk[0]
        if nm == 'neck1': h, t_ = nk[0], nk[1]
        if nm == 'neck2': h, t_ = nk[1], nk[2]
        if nm == 'head': h = nk[2]
        if nm.startswith('ear.'):
            s = 1 if nm.endswith('L') else -1; a = I[2]; m = 0.5 * (I[2] + O[2]); e = O[2]
            out.append((nm, B(s * a[0], a[1], a[2]), B(s * m[0], m[1], m[2]), 'head', True)); out.append(('ear_tip.' + nm[-1], B(s * m[0], m[1], m[2]), B(s * e[0], e[1], e[2]), nm, True)); continue
        out.append((nm, h, t_, par, df))
    P = np.array(D['trunk'])[:, :2]; q = [tuple(np.array([np.interp(u, range(len(P)), P[:, j]) for j in (0, 1)])) for u in TRUNK_AT]; par = 'head'
    for i in range(6): out.append(('trunk%d' % (i + 1), B(0, *q[i]), B(0, *q[i + 1]), par, True)); par = 'trunk%d' % (i + 1)
    out.append(('jaw', B(0, 1.30 * k, 1.92 * k), B(0, 1.62 * k, 1.51 * k), 'head', True))
    up = 0.25 * k
    lift = {None: 0.0, 'work': 0.10, 'war': 0.15}[D.get('gear')] * k                 # sockets point up: what hangs on one stands upright and looks ahead
    for nm, f, z, pr in (('seat_mahout', 1.00, 2.685, 'neck1'), ('seat_rider', 0.30, 2.82, 'spine'), ('seat_rider2', -0.32, 2.78, 'spine')):
        z = z * k + (lift if pr == 'spine' else 0.0); out.append((nm, B(0, f * k, z), B(0, f * k, z + up), pr, True))
    return out

def trunk_attrs(ob, D):
    """Vertex attributes for the skin material: 'along' the way along the trunk (m), 'trunk' 1 on the trunk."""
    me = ob.data; n = len(me.vertices); P = np.empty(n * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3)
    T = catmull(D['trunk'], 8); C = np.stack([np.zeros(len(T)), -T[:, 0], T[:, 1]], 1); arc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
    best = np.full(n, 1e9); al = np.zeros(n); rd = np.zeros(n)
    for i in range(len(C) - 1):
        d = C[i + 1] - C[i]; L2 = float(d @ d); u = np.clip(((P - C[i]) @ d) / L2, 0, 1); ds = np.linalg.norm(P - (C[i] + u[:, None] * d), axis=1)
        m = ds < best; best[m] = ds[m]; al[m] = arc[i] + u[m] * math.sqrt(L2); rd[m] = T[i, 2]
    on = np.clip(1.6 - best / np.maximum(rd * 1.05, 1e-3), 0, 1) * np.clip((al - 0.02 * D['scale']) / (0.30 * D['scale']), 0, 1) * (P[:, 1] < -1.60 * D['scale'])
    for nm, v in (('along', al), ('trunk', np.clip(on * 2, 0, 1))):
        a = me.attributes.new(nm, 'FLOAT', 'POINT'); a.data.foreach_set('value', v.astype(np.float32))

def flap_mesh(F, sx, nu=8, nv=13):
    """An elephant's ear: a sheet from its line on the head to its free edge, the top edge rolled over, the back edge wavy."""
    I, O = catmull(F['inner'], 3), catmull(F['outer'], 3); nv0 = len(I) - 1; P = np.zeros((nv + 1, nu + 1, 3)); Lh = np.linalg.norm(O[nv0 // 2] - I[nv0 // 2])
    for j in range(nv + 1):
        q = j / nv * nv0; j0 = min(int(q), nv0 - 1); f = q - j0; a = I[j0] * (1 - f) + I[j0 + 1] * f; b = O[j0] * (1 - f) + O[j0 + 1] * f; v = j / nv
        for i in range(nu + 1):
            u = i / nu; p = a + (b - a) * (u * 1.12 - 0.12)
            p = p + np.array([Lh * (0.13 * math.sin(math.pi * u) - 0.05 * u * u * math.sin(9 * v + 1.0)), 0, 0])             # hollow behind, a wavy rim
            top = max(0.0, 1 - v / 0.24) ** 1.3 * (0.25 + 0.75 * u)                                                     # the top rolls outwards and down
            p = p + np.array([F['fold'] * 0.75 * top, 0.0, -F['fold'] * 0.55 * top])
            P[j, i] = Bv((sx * p[0], p[1], p[2]))
    if sx < 0: P = P[:, ::-1]
    th = [F['thick'] * (1 - 0.6 * i / nu) for i in range(nu + 1)]
    return sheet_mesh(P, th if sx > 0 else th[::-1])

def elephant_pieces(aid, D, lo):
    """Tusks, eyes, ears, nails and the gear; weights: a bone, [(bone, share)], '@skin' (as the skin under it) or a function
    of the points."""
    out = []; k = D['scale']; F = D['flap']; I = np.array(F['inner']); O = np.array(F['outer'])
    for nm, V, Fc, mk, bone in thin_parts(aid, dict(D, ears=None)):
        if nm.startswith('horn'): nm = nm.replace('horn', 'tusk')
        out.append((nm, V, Fc, mk, bone))
    for sx, sd in ((1, 'L'), (-1, 'R')):
        V, Fc = flap_mesh(F, sx)
        def w(P, sx=sx, sd=sd):
            res = []
            for p in P:
                f, z = -p[1], p[2]; a = np.interp(z, I[::-1, 2], I[::-1, 1]); b = np.interp(z, np.sort(O[:, 2]), O[np.argsort(O[:, 2]), 1]); u = np.clip((a - f) / max(a - b, 0.1 * k), 0, 1)
                h = np.clip(1 - u / 0.30, 0, 1); e = np.clip((u - 0.42) / 0.45, 0, 1); res.append([('head', h), ('ear.' + sd, (1 - h) * (1 - e)), ('ear_tip.' + sd, (1 - h) * e)])
            return res
        out.append(('ear_' + sd, V, Fc, 'coat', w))
        for leg, n, zc, fr, fw, arc in (('front', 5, 0.062, 0.765, 0.198, 62), ('hind', 4, 0.055, -0.89, 0.183, 50)):
            L = D[leg]
            for i in range(n):
                a = math.radians(-arc + 2 * arc * i / (n - 1)); big = 1.0 - 0.22 * abs(2 * i / (n - 1) - 1)
                c = Bv((sx * L['x'] + math.sin(a) * fw * 0.93 * k, fr * k + math.cos(a) * fw * k * 1.0, zc * k)); rad = np.array([math.sin(a), -math.cos(a), 0.0]); tg = np.array([math.cos(a), math.sin(a), 0.0])
                out.append(('nail',) + ellipsoid(c, (0.040 * k * big, 0.024 * k, 0.050 * k * big), 7, 4, axes=(tg, rad, unit(Z3 - rad * 0.25))) + ('nail', '%s_foot.%s' % (leg, sd)))
    if D.get('gear'): out += elephant_gear(D, lo)
    return out

# ---- the gear: laid on the skin by rays
class OnSkin:
    """Points on the body mesh by rays: over(f, ang): the skin seen from outside at station f, ang from straight up."""
    def __init__(s, ob, D):
        dg = bpy.context.evaluated_depsgraph_get(); s.bvh = mathutils.bvhtree.BVHTree.FromObject(ob, dg); s.k = D['scale']; s.D = D
    def hit(s, o, d):
        r = s.bvh.ray_cast(mathutils.Vector([float(x) for x in o]), mathutils.Vector([float(x) for x in d])); return None if r[0] is None else (np.array(r[0]), np.array(r[1]))
    def over(s, f, ang, zc=None):
        T = s.D['torso']; zc = np.interp(f, [t[0] for t in T], [(t[1] + t[2]) / 2 for t in T]) if zc is None else zc
        d = np.array([math.sin(ang), 0.0, math.cos(ang)]); c = np.array([0.0, -f, zc]); h = s.hit(c + d * 3.0 * s.k, -d); return h[0] if h else c + d * 0.5 * s.k
    def ring(s, f, off, n=28, lean=0.0, a0=-180.0, a1=180.0, zc=None):
        return [(lambda p, d: p + d * off)(s.over(f + lean * math.cos(math.radians(a)), math.radians(a), zc), np.array([math.sin(math.radians(a)), 0, math.cos(math.radians(a))])) for a in np.linspace(a0, a1, n + 1)]

def uv_sheet(P, thick):
    """A sheet of points P[v][u] with a thickness and its own cloth coordinates (u, v 0..1): (V, F, UV per vertex)."""
    V, F = sheet_mesh(P, thick); nv, nu = np.asarray(P).shape[:2]; uv = [(i / (nu - 1), j / (nv - 1)) for j in range(nv) for i in range(nu)]; return V, F, uv + uv

def rope_mesh(pts, r, n=5):
    P = [np.asarray(p, float) for p in pts]; return tube_mesh(P, [r] * len(P), n, 1)

def closed_rope(pts, r, n=5):
    P = [np.asarray(p, float) for p in pts]; P = P[:-1] if np.linalg.norm(P[0] - P[-1]) < 1e-6 else P; m = len(P); V, F = [], []
    for i in range(m):
        t_ = unit(P[(i + 1) % m] - P[i - 1]); a = unit(np.cross(t_, np.array([0, 1.0, 0]) if abs(t_[1]) < 0.9 else Z3)); b = np.cross(t_, a)
        V += [P[i] + (a * math.cos(2 * math.pi * j / n) + b * math.sin(2 * math.pi * j / n)) * r for j in range(n)]
    for i in range(m):
        for j in range(n): F.append((i * n + j, i * n + (j + 1) % n, ((i + 1) % m) * n + (j + 1) % n, ((i + 1) % m) * n + j))
    return V, F

def bell_mesh(c, r, axis=(0, 0, 1)):
    st = []; R = []
    for z, w in ((0.95, 0.18), (0.80, 0.52), (0.45, 0.72), (0.0, 0.86), (-0.35, 1.0), (-0.42, 0.90)): R.append([np.asarray(c) + np.array([math.cos(2 * math.pi * j / 8) * w * r, math.sin(2 * math.pi * j / 8) * w * r, z * r]) for j in range(8)])
    return rings_mesh(R)

def drape(S, f0, f1, nf, na, off, hem, amax=88.0, skirt=0.05):
    """A cloth over the back: at each station from the ridge down the side to the widest place, then hanging to the hem(f)."""
    k = S.k; rows = []
    for i in range(nf):
        f = f0 + (f1 - f0) * i / (nf - 1); half = []
        for sx in (1, -1):
            pts = []; wide = 0.0
            for a in np.linspace(0, amax, 24):
                p = S.over(f, sx * math.radians(a)); d = np.array([sx * math.sin(math.radians(a)), 0, math.cos(math.radians(a))]); p = p + d * off
                wide = max(wide, abs(p[0])); pts.append(np.array([sx * wide, -f, p[2]]))
            h = hem(f); z0 = pts[-1][2]
            if z0 > h: pts += [np.array([sx * (wide + skirt * k * u ** 1.5 * (1 + 0.5 * math.sin(f / k * 13 + sx))), -f, z0 + (h - z0) * u]) for u in np.linspace(0.15, 1, 7)]
            pts = [p for p in pts if p[2] >= h - 1e-6]
            A = np.array(pts); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=1))]); q = np.linspace(0, s[-1], na // 2 + 1); half.append(np.stack([np.interp(q, s, A[:, j]) for j in range(3)], 1))
        rows.append(np.concatenate([half[1][::-1], half[0][1:]]))
    return np.array(rows)

def elephant_gear(D, lo):
    k = D['scale']; S = OnSkin(lo, D); war = D['gear'] == 'war'; out = []; SK = '@skin'
    add = lambda nm, m, mat, w=SK: out.append((nm, m[0], m[1], mat, w) + ((m[2],) if len(m) > 2 else ()))
    if war:                                                                       # the caparison and its fringe of tassels
        hem = lambda f: (1.36 + 0.10 * math.cos((f / k + 0.12) * 1.6)) * k
        P = drape(S, -1.02 * k, 0.60 * k, 13, 18, 0.030 * k, hem); add('jhul', uv_sheet(P, 0.012 * k), 'cloth')
        for side_ in (P[:, 0], P[:, -1]):
            for u in np.linspace(0, 1, 13):
                q = u * (len(side_) - 1); i = min(int(q), len(side_) - 2); c = side_[i] * (1 - q + i) + side_[i + 1] * (q - i)
                add('tassel', loft([(c + np.array([0, 0, z * k]), X3, np.array([0, 1.0, 0]), r * k, r * k, r * k, 1.0, 1, 1) for z, r in ((0.012, 0.010), (-0.02, 0.022), (-0.05, 0.014), (-0.13, 0.026))], 5, False, True), 'tassel')
    # the pad: a long stuffed sack across the back, roped down
    f0, f1, hw, th = (-0.66, 0.50, 40.0, 0.13) if war else (-0.62, 0.58, 46.0, 0.10)
    base = 0.045 if war else 0.012; nf, na = 9, 12; top = np.zeros((nf, na + 1, 3))
    for i in range(nf):
        for j in range(na + 1):
            a = math.radians(-hw + 2 * hw * j / na); v = 2 * j / na - 1; u = 2 * i / (nf - 1) - 1; f = (f0 + (f1 - f0) * i / (nf - 1)) * k
            puff = (1 - abs(v) ** 5) * (1 - abs(u) ** 6) * (0.90 + 0.10 * math.cos(v * math.pi * 3)); top[i, j] = S.over(f, a) + np.array([math.sin(a), 0, math.cos(a)]) * (base + 0.012 + th * puff) * k
    bot = np.array([[S.over((f0 + (f1 - f0) * i / (nf - 1)) * k, math.radians(-hw + 2 * hw * j / na)) + np.array([0, 0, base * 0.6 * k]) for j in range(na + 1)] for i in range(nf)])
    V = list(top.reshape(-1, 3)) + list(bot.reshape(-1, 3)); n1 = na + 1; o = nf * n1; F = []
    for i in range(nf - 1):
        for j in range(na): F.append((i * n1 + j, i * n1 + j + 1, (i + 1) * n1 + j + 1, (i + 1) * n1 + j))
    rim = [j for j in range(n1)] + [i * n1 + na for i in range(1, nf)] + [(nf - 1) * n1 + j for j in range(na - 1, -1, -1)] + [i * n1 for i in range(nf - 2, 0, -1)]
    for a, b in zip(rim, rim[1:] + rim[:1]): F.append((a, b, b + o, a + o))
    uv = [(i / (nf - 1), j / na) for i in range(nf) for j in range(n1)]
    add('pad', (V, F, uv + uv), 'pad')
    rr = 0.019 * k; ro = 0.045 if war else 0.012
    def over_pad(f, off):                                                       # a girth: over the pad, round the belly
        R = []
        for a in np.linspace(-180, 180, 33):
            p = S.over(f, math.radians(a)); d = np.array([math.sin(math.radians(a)), 0, math.cos(math.radians(a))]); v = abs(a) / hw
            h = (base + 0.012 + th * (1 - min(1, v) ** 5)) if v < 1.0 else (off if abs(a) < 95 else 0.006); R.append(p + d * (h * k + rr * 0.55))
        return R
    for f in ((0.34, -0.40) if war else (0.36, 0.28, -0.36, -0.44)): add('girth', closed_rope(over_pad(f * k, ro), rr), 'rope')
    for f in (0.50, -0.58): add('bolster', rope_mesh([S.over(f * k, math.radians(a)) + np.array([math.sin(math.radians(a)), 0, math.cos(math.radians(a))]) * (base + th * 0.72) * k for a in np.linspace(-hw * 0.92, hw * 0.92, 11)], 0.052 * k, 8), 'pad2')
    # crupper (from the pad under the tail) and breast rope
    tail = np.array(Bv((0, -1.33 * k, 2.02 * k)))
    for sx in (1, -1):
        P = [S.over(f * k, sx * math.radians(a)) + np.array([sx * math.sin(math.radians(a)), 0, math.cos(math.radians(a))]) * (ro * k + rr * 0.6) for f, a in ((-0.55, 34), (-0.72, 35), (-0.90, 37), (-1.08, 42), (-1.20, 52))]
        P += [Bv((sx * 0.15 * k, -1.345 * k, 1.97 * k)), Bv((sx * 0.02 * k, -1.40 * k, 1.90 * k))]; add('crupper', rope_mesh(P, rr * 0.9), 'rope')
    ch = []
    for a in np.linspace(-150, 150, 25):                                          # a neck rope lying on the shoulders, with bells
        f = 0.98 - 0.02 * math.cos(math.radians(a)); p = S.over(f * k, math.radians(a), 2.02 * k); ch.append(p + np.array([math.sin(math.radians(a)), 0, math.cos(math.radians(a))]) * rr * 0.6)
    ch.append(ch[0]); add('neck_rope', closed_rope(ch[:-1], rr * 0.9), 'rope')
    n = len(ch) - 1
    for i in ((2, 5, 19, 22) if war else (2, 22)): add('bell', bell_mesh(ch[i] + np.array([0, -0.02 * k, -0.085 * k]), 0.062 * k), 'bronze')
    if war:                                                                       # the forehead cloth with bosses, bronze rings on the tusks
        nf_, na_ = 8, 9; Q = np.zeros((nf_, na_, 3)); lastn = None
        for i in range(nf_):
            u = i / (nf_ - 1); z = (2.74 - 0.66 * u) * k; w = (0.225 * (1 - u ** 1.8) + 0.015) * k
            for j in range(na_):
                x = (2 * j / (na_ - 1) - 1) * w; h = S.hit((x, -3.2 * k, z + 0.62 * k), unit((0, 1.0, -0.38))); Q[i, j] = (h[0] + h[1] * 0.016 * k) if h else Q[i - 1, j]
        add('brow_cloth', uv_sheet(Q[:, ::-1], 0.008 * k), 'cloth2', 'head')
        for i, j in ((1, 4), (3, 4), (5, 4), (2, 2), (2, 6)): add('boss', ellipsoid(Q[i, j] + np.array([0, -0.012 * k, 0]), (0.034 * k, 0.018 * k, 0.034 * k), 8, 5), 'bronze', 'head')
        hn = D['horns']; rt = np.array(hn['root']); C = catmull(np.column_stack([[Bv(rt + np.array(p)) for p in hn['pts']], np.linspace(hn['r'][0], hn['r'][1], len(hn['pts']))]), 6)
        for sx in (1, -1):
            for q in (0.36, 0.66):
                i = int(q * (len(C) - 1)); c, d = C[i, :3] * (sx, 1, 1), unit((C[i + 1, :3] - C[i - 1, :3]) * (sx, 1, 1)); a = unit(np.cross(d, X3)); b = np.cross(d, a)
                add('tusk_ring', loft([(c + d * z * k, a, b, r_, r_, r_, 1.0, 1, 1) for z, r_ in ((-0.035, C[i, 3] * 1.02), (-0.03, C[i, 3] * 1.22), (0.0, C[i, 3] * 1.30), (0.03, C[i, 3] * 1.20), (0.035, C[i, 3] * 0.98))], 10, False, False), 'bronze', 'head')
    return out

# ---- materials of the hide and the gear
def hide_color(K, C, s, col):
    """An elephant's skin: a fine net of cracks, deeper creases (level on the legs, rings round the trunk), all darker in
    the depth.  Returns (colour, height)."""
    warp = K.n('ShaderNodeVectorMath', operation='ADD'); nz = K.n('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 5.0 / s; nz.inputs['Detail'].default_value = 3; K.L.new(K.obj, nz.inputs['Vector'])
    sc_ = K.n('ShaderNodeVectorMath', operation='SCALE'); K.L.new(nz.outputs['Color'], sc_.inputs[0]); sc_.inputs['Scale'].default_value = 0.10 * s; K.L.new(K.obj, warp.inputs[0]); K.L.new(sc_.outputs[0], warp.inputs[1]); wv = warp.outputs[0]
    def cells(scale, lo, hi):
        mp = K.n('ShaderNodeMapping'); mp.inputs['Scale'].default_value = tuple(x / s for x in scale); K.L.new(wv, mp.inputs['Vector']); vo = K.n('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); vo.inputs['Scale'].default_value = 1.0
        K.L.new(mp.outputs[0], vo.inputs['Vector']); return K.mth('SUBTRACT', 1.0, K.rng(vo.outputs['Distance'], lo, hi))
    def crease(scale, w, det=4):                                               # thin winding lines: where a noise passes its middle
        n = K.noise(tuple(x / s for x in scale), det, wv, 0.5); return K.mth('SUBTRACT', 1.0, K.rng(K.mth('ABSOLUTE', K.mth('SUBTRACT', n, 0.5)), 0.0, w))
    at = lambda nm: (lambda x: (setattr(x, 'attribute_name', nm), x.outputs['Fac'])[1])(K.n('ShaderNodeAttribute'))
    tr, al = at('trunk'), at('along'); body = K.mth('SUBTRACT', 1.0, tr)
    fine = cells((62.0, 52.0, 56.0), 0.0, 0.18); net = cells((24.0, 19.0, 22.0), 0.0, 0.11)
    leg = K.mth('SUBTRACT', 1.0, K.rng(K.Z, 1.05 * s, 1.55 * s))
    lines = K.mixf(leg, crease((8.0, 5.5, 10.0), 0.040), crease((3.5, 3.5, 19.0), 0.050))
    long_ = crease((2.6, 3.4, 2.2), 0.022, 3)
    wob = K.mth('MULTIPLY', K.noise(6.0 / s, 3), 5.0); ph = K.mth('ADD', K.mth('MULTIPLY', al, 2 * math.pi / (0.052 * s)), wob)
    ring = K.rng(K.mth('SINE', ph), 0.25, 0.95); ring2 = K.rng(K.mth('SINE', K.mth('MULTIPLY', ph, 2.37)), 0.45, 1.0)
    front = K.rng(K.mth('SUBTRACT', al, K.mth('MULTIPLY', K.AX, 0.0)), 0.0, 0.5 * s)
    rings = K.mth('MULTIPLY', K.mth('MULTIPLY', tr, front), K.mth('MAXIMUM', ring, K.mth('MULTIPLY', ring2, 0.45)))
    soft = K.rng(K.noise(1.3 / s, 3), 0.35, 0.65)                                # some places smoother than others
    dep = K.mth('ADD', K.mth('MULTIPLY', fine, 0.24), K.mth('MULTIPLY', net, 0.30)); dep = K.mth('ADD', dep, K.mth('MULTIPLY', K.mth('MULTIPLY', lines, body), K.mixf(leg, K.mixf(soft, 0.16, 0.42), 0.62)))
    dep = K.mth('ADD', dep, K.mth('MULTIPLY', K.mth('MULTIPLY', long_, body), K.mixf(soft, 0.10, 0.30))); dep = K.mth('ADD', dep, K.mth('MULTIPLY', rings, 0.80))
    dark = K.mth('MINIMUM', K.mth('MULTIPLY', dep, 0.50), 0.62)
    grain = K.noise(150.0 / s, 3); col = K.mix(K.mth('MULTIPLY', K.rng(grain, 0.35, 0.7), 0.30), col, (1.35, 1.33, 1.30), 'MULTIPLY')
    col = K.mix(dark, col, (0.030, 0.024, 0.020)); return col, K.mth('ADD', K.mth('SUBTRACT', 1.0, dep), K.mth('MULTIPLY', grain, 0.10))

def cloth_material(name, ground, band, thread, nu=9.0, nv=16.0, field=True):
    """Woven, block-printed cloth on its own coordinates: a madder ground with rows of flowers, ochre bands at the rim."""
    m = bpy.data.materials.new(name); m.use_nodes = True; K = NodeKit(m); uv = K.n('ShaderNodeUVMap'); uv.uv_map = 'proc'; sp = K.n('ShaderNodeSeparateXYZ'); K.L.new(uv.outputs[0], sp.inputs[0]); u, v = sp.outputs[0], sp.outputs[1]
    edge = K.mth('MINIMUM', K.mth('MINIMUM', u, K.mth('SUBTRACT', 1.0, u)), K.mth('MINIMUM', v, K.mth('SUBTRACT', 1.0, v)))
    col = K.mix(K.rng(K.noise(9.0, 3), 0.3, 0.7), tuple(c * 0.75 for c in ground), tuple(c * 1.15 for c in ground))
    if field:
        fu, fv = K.mth('SUBTRACT', K.mth('FRACT', K.mth('MULTIPLY', u, nu)), 0.5), K.mth('SUBTRACT', K.mth('FRACT', K.mth('MULTIPLY', v, nv)), 0.5)
        r = K.mth('SQRT', K.mth('ADD', K.mth('MULTIPLY', fu, fu), K.mth('MULTIPLY', fv, fv))); a = K.mth('ARCTAN2', fv, fu); pet = K.mth('ADD', 0.24, K.mth('MULTIPLY', K.mth('COSINE', K.mth('MULTIPLY', a, 8.0)), 0.07))
        fl = K.mth('SUBTRACT', 1.0, K.rng(K.mth('SUBTRACT', r, pet), -0.02, 0.02)); heart = K.mth('SUBTRACT', 1.0, K.rng(r, 0.08, 0.11)); col = K.mix(K.mth('MULTIPLY', fl, 0.85), col, thread); col = K.mix(heart, col, ground)
    inb = lambda a, b: K.mth('MULTIPLY', K.rng(edge, a - 0.002, a + 0.002), K.mth('SUBTRACT', 1.0, K.rng(edge, b - 0.002, b + 0.002)))
    col = K.mix(K.mth('SUBTRACT', 1.0, K.rng(edge, 0.078, 0.082)), col, band)
    zig = K.mth('ABSOLUTE', K.mth('SUBTRACT', K.mth('FRACT', K.mth('MULTIPLY', K.mth('ADD', u, v), 26.0)), 0.5)); col = K.mix(K.mth('MULTIPLY', inb(0.022, 0.058), K.rng(zig, 0.22, 0.27)), col, (0.045, 0.030, 0.070)); col = K.mix(inb(0.078, 0.088), col, thread); col = K.mix(inb(0.0, 0.010), col, (0.045, 0.030, 0.070))
    col = K.mix(K.mth('MULTIPLY', K.rng(K.noise(3.0, 4), 0.45, 0.75), 0.35), col, (0.20, 0.14, 0.09))
    K.L.new(col, K.pr.inputs['Base Color']); K.pr.inputs['Roughness'].default_value = 0.82
    wv = K.noise((220.0, 220.0, 220.0), 2); fo = K.noise((3.0, 7.0, 1.0), 3); bp = K.n('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.6; bp.inputs['Distance'].default_value = 0.02; K.L.new(K.mth('ADD', K.mth('MULTIPLY', wv, 0.06), fo), bp.inputs['Height']); K.L.new(bp.outputs[0], K.pr.inputs['Normal'])
    return m

def pad_material(name, col, stripe):
    m = bpy.data.materials.new(name); m.use_nodes = True; K = NodeKit(m); uv = K.n('ShaderNodeUVMap'); uv.uv_map = 'proc'; sp = K.n('ShaderNodeSeparateXYZ'); K.L.new(uv.outputs[0], sp.inputs[0]); u, v = sp.outputs[0], sp.outputs[1]
    c = K.mix(K.rng(K.noise(14.0, 4), 0.3, 0.7), tuple(x * 0.72 for x in col), tuple(x * 1.15 for x in col)); st = K.rng(K.mth('SINE', K.mth('MULTIPLY', v, 2 * math.pi * 6.0)), 0.80, 0.92); c = K.mix(K.mth('MULTIPLY', st, 0.8), c, stripe)
    q = K.mth('MAXIMUM', K.rng(K.mth('ABSOLUTE', K.mth('SINE', K.mth('MULTIPLY', u, math.pi * 8.0))), 0.0, 0.12), 0.0); c = K.mix(K.mth('MULTIPLY', K.mth('SUBTRACT', 1.0, q), 0.5), c, (0.05, 0.035, 0.022))
    K.L.new(c, K.pr.inputs['Base Color']); K.pr.inputs['Roughness'].default_value = 0.9; bp = K.n('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.7; bp.inputs['Distance'].default_value = 0.012; K.L.new(K.mth('ADD', q, K.mth('MULTIPLY', K.noise(190.0, 2), 0.15)), bp.inputs['Height']); K.L.new(bp.outputs[0], K.pr.inputs['Normal']); return m

def bronze_material():
    m = flat_material('bronze', (0.42, 0.235, 0.085), 0.34, 0.25, 60.0); m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 0.0; return m

def ivory_material(D):
    hn = D['horns']; m = bpy.data.materials.new('ivory'); m.use_nodes = True; K = NodeKit(m); s = D['scale']; rt = Bv(hn['root']); d = K.dist_to((abs(rt[0]), rt[1], rt[2])); st = K.noise((60.0 / s, 9.0 / s, 60.0 / s), 4)
    c = K.mix(K.rng(st, 0.35, 0.7), hn['cols'][0], hn['cols'][1]); c = K.mix(K.mth('SUBTRACT', 1.0, K.rng(d, 0.05 * s, 0.32 * s)), c, (0.23, 0.15, 0.085)); K.L.new(c, K.pr.inputs['Base Color']); K.pr.inputs['Roughness'].default_value = 0.36
    bp = K.n('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.25; bp.inputs['Distance'].default_value = 0.003; K.L.new(st, bp.inputs['Height']); K.L.new(bp.outputs[0], K.pr.inputs['Normal']); return m

WILD_MATS = {
    'nail': lambda D: flat_material('nail', (0.34, 0.26, 0.19), 0.5, 0.3, 90.0), 'rope': lambda D: flat_material('rope', (0.30, 0.205, 0.105), 0.92, 0.9, 130.0), 'bronze': lambda D: bronze_material(),
    'cloth': lambda D: cloth_material('cloth', (0.33, 0.035, 0.022), (0.50, 0.27, 0.055), (0.62, 0.42, 0.14), 25.0, 9.0), 'cloth2': lambda D: cloth_material('cloth2', (0.33, 0.035, 0.022), (0.50, 0.27, 0.055), (0.62, 0.42, 0.14), 3.0, 3.0),
    'tassel': lambda D: flat_material('tassel', (0.50, 0.27, 0.055), 0.85, 0.6, 150.0), 'pad': lambda D: pad_material('pad', (0.36, 0.27, 0.165), (0.16, 0.035, 0.022) if D.get('gear') == 'war' else (0.12, 0.085, 0.05)),
    'pad2': lambda D: flat_material('pad2', (0.33, 0.045, 0.025) if D.get('gear') == 'war' else (0.30, 0.22, 0.13), 0.9, 0.5, 70.0), 'horn': ivory_material,
}

# ---- movement: a gait is the feet's times and the body's sway; every foot stands still on the ground while it bears
def smooth01(x): x = min(1.0, max(0.0, x)); return x * x * (3 - 2 * x)

def limb(sk, Q, W, rest, names, p, g, S, front, LC, shift=0.0, lift=0.0, down=0.0):
    """One leg of a gait g: p its time in the stride (None: standing), S the ground covered while the foot bears."""
    sc_, up, lo_, can, foot = names; side_ = 'f' if front else 'h'
    G = lambda n, d: g.get(n + side_, g.get(n, d))
    toe0, fet0, top = sk.tail(rest, foot), sk.head(rest, foot), sk.head(rest, up); L1, L2, L3 = sk.len[up], sk.len[lo_], sk.len[can]; leg = top[2]; duty = G('duty', 0.65)
    dy = dz = flex = 0.0; roll = 0.0
    if p is None: dy, dz = -shift, lift
    elif p < duty:
        s = p / duty; dy = -S / 2 + S * s; roll = smooth01((s - G('rollat', 0.72)) / (1 - G('rollat', 0.72)))
    else:
        s = (p - duty) / (1 - duty); e = s - math.sin(2 * math.pi * s) / (2 * math.pi) * G('ease', 0.75); dy = S / 2 - S * e
        dz = G('lift', 0.08) * leg * math.sin(math.pi * s) ** G('liftp', 0.9); flex = math.sin(math.pi * min(1.0, s * G('fl', 1.22))) ** 1.2; roll = (1 - min(1.0, s * 1.8)) ** 2
    toe = toe0 + np.array([0.0, dy - G('reach', 0.0) * (S if p is not None else 0.0), dz])
    if sc_: Q[sc_] = pitch(-G('scap', 0.12) * (dy / S if p is not None and S else -shift / leg)); W.update(sk.world(Q, LC))
    Hj = sk.head(W, up); lean = math.atan2(toe[0] - Hj[0], Hj[2] - toe[2]); cl, sl = math.cos(lean), math.sin(lean)      # the leg's plane leans so that the foot keeps its place sideways too
    x_ = np.array([cl, 0.0, sl]); out3 = lambda d: np.array([-d[2] * sl, d[1], d[2] * cl])                             # a direction in the leg's plane -> the world
    toe = np.array([0.0, toe[1], Hj[2] - (Hj[2] - toe[2]) / cl]); Hj = np.array([0.0, Hj[1], Hj[2]]); X0 = np.array([0.0, 1, 1])
    phi = math.atan2(toe[1] - Hj[1], Hj[2] - toe[2]) - math.atan2(toe0[1] - top[1], top[2] - toe0[2])
    fd = toe0 - fet0; Lf = np.linalg.norm(fd); fa = math.atan2(fd[1], -fd[2]) + G('heel', 0.5) * roll + G('footflex', 0.6) * flex + G('footfollow', 0.0) * phi
    fet = toe - Lf * np.array([0.0, math.sin(fa), -math.cos(fa)])
    cd = fet0 - sk.head(rest, can); ca = math.atan2(cd[1], -cd[2]) + G('follow', 0.5) * phi + G('canflex', 0.8) * flex + G('canroll', 0.0) * roll + down
    K_ = fet - L3 * np.array([0.0, math.sin(ca), -math.cos(ca)])
    reach = (L1 + L2) * 0.9995; far = np.linalg.norm(K_ - Hj)
    if far > reach:                                                             # too far: the shank stands steeper about the ankle rather than the foot leaving its place
        for q in np.linspace(0, 1.2, 49):
            for sg in (1, -1):
                Kt = fet - L3 * np.array([0.0, math.sin(ca + sg * q), -math.cos(ca + sg * q)])
                if np.linalg.norm(Kt - Hj) <= reach: break
            else: continue
            K_ = Kt; break
    mid0, k0 = sk.head(rest, lo_) * X0, sk.head(rest, can) * X0; u = unit(k0 - top * X0); bend = 1 if np.cross(u, mid0 - top * X0)[0] > 0 else -1
    J = ik2(Hj, K_, L1, L2, 1)
    if np.sign(np.cross(unit(K_ - Hj), J - Hj)[0]) != bend: J = ik2(Hj, K_, L1, L2, -1)
    for n, d in ((up, J - Hj), (lo_, K_ - J), (can, fet - K_), (foot, toe - fet)):
        y = unit(out3(d)); par = sk.parent[n]; R = np.stack([x_, y, np.cross(x_, y)], 1); W0 = W[par] @ np.linalg.inv(sk.rest[par]) @ sk.rest[n]
        q = mathutils.Matrix((W0[:3, :3].T @ R).tolist()).to_quaternion(); Q[n] = np.array([q.w, q.x, q.y, q.z]); W.update(sk.world(Q, LC))

def chain_to(sk, W0, bones, target, lean=0.0, prev=None, wrap=0.0):
    """Pitches of a chain of bones (a trunk, a neck) that bring its tip to target, bent as evenly as it can be; W0 the pose
    of the parent; lean: how much each following bone wants to add; prev: start from these."""
    rel = {n: np.linalg.inv(sk.rest[sk.parent[n]]) @ sk.rest[n] for n in bones}; n = len(bones); a = np.array(prev if prev is not None else [lean] * n, float)
    def tip(a):
        M = W0
        for b, x in zip(bones, a): R = np.eye(4); R[:3, :3] = qmat(pitch(x)); M = M @ rel[b] @ R
        return (M @ np.array([0, sk.len[bones[-1]], 0, 1]))[:3]
    want = np.linspace(lean - wrap, lean + wrap, n)
    for _ in range(60):
        r = np.asarray(target, float) - tip(a); J = np.stack([(tip(a + np.eye(n)[i] * 1e-3) - tip(a)) / 1e-3 for i in range(n)], 1)[1:]; r = r[1:]; lam = 0.02 if _ < 25 else 0.004
        A = np.vstack([J, lam * np.eye(n), lam * 1.2 * (np.eye(n)[1:] - np.eye(n)[:-1])]); y = np.concatenate([r, lam * (want - a), lam * 1.2 * ((want[1:] - want[:-1]) - (a[1:] - a[:-1]))])
        a = a + np.clip(np.linalg.lstsq(A, y, rcond=None)[0], -0.4, 0.4)
    return a

ELE_GAIT = {   # duty: share of the stride a foot bears (fore, hind); off: when each foot comes down (a lateral, four-beat walk at every speed)
    'walk':   dict(off={'hind.L': 0.0, 'front.L': 0.23, 'hind.R': 0.5, 'front.R': 0.73}, dutyf=0.70, dutyh=0.68, liftf=0.050, lifth=0.040, bob=0.014, sway=0.030, roll=0.030, yaw=0.022),
    'trot':   dict(off={'hind.L': 0.0, 'front.L': 0.25, 'hind.R': 0.5, 'front.R': 0.75}, dutyf=0.50, dutyh=0.46, liftf=0.085, lifth=0.075, bob=0.026, sway=0.028, roll=0.034, yaw=0.030),
    'charge': dict(off={'hind.L': 0.0, 'front.L': 0.26, 'hind.R': 0.5, 'front.R': 0.76}, dutyf=0.42, dutyh=0.38, liftf=0.11, lifth=0.10, bob=0.034, sway=0.022, roll=0.036, yaw=0.036)}
ELE_LEG = dict(followf=0.55, followh=0.75, canflexf=0.72, canflexh=0.30, footflexf=0.55, footflexh=0.25, heelf=0.42, heelh=0.35, canrollf=0.16, canrollh=0.05, scap=0.13, footfollow=0.0, reachh=-0.08)

def elephant_frames(aid, name, sk, D):
    sp = SPEC[aid]; k = D['scale']; rest = sk.world({}); out = []; TR = ['trunk%d' % i for i in range(1, 7)]
    v, T = sp.get(name, (0.0, {'idle': 10.0, 'graze': 7.0, 'trumpet': 4.0}.get(name))); n = int(round(T * FPS)); T = n / FPS; g = dict(ELE_LEG, **ELE_GAIT[name]) if name in ELE_GAIT else dict(ELE_LEG)
    mouth = Bv((0, 1.64 * k, 1.66 * k))
    if name == 'graze':
        W0 = sk.world({'neck1': pitch(0.10), 'neck2': pitch(0.05), 'head': pitch(0.02)}); H = W0['head']; fwd = lambda f, z: Bv((0, f * k, z * k))
        key = [(0.0, chain_to(sk, H, TR, fwd(2.05, 0.10), 0.0)), (0.16, chain_to(sk, H, TR, fwd(2.30, 0.09), 0.0)), (0.26, chain_to(sk, H, TR, fwd(2.12, 0.11), 0.05, wrap=0.45)), (0.36, chain_to(sk, H, TR, fwd(1.95, 0.30), 0.10, wrap=0.55)),
               (0.56, chain_to(sk, H, TR, (W0['head'] @ np.linalg.inv(sk.rest['head']) @ np.append(mouth, 1))[:3], 0.5, prev=[0.0, 0.15, 0.4, 0.7, 0.9, 0.9], wrap=0.35)), (0.70, None), (0.86, chain_to(sk, H, TR, fwd(1.95, 0.35), 0.04)), (1.0, None)]
        key[5] = (0.70, key[4][1]); key[7] = (1.0, key[0][1]); kt = np.array([x[0] for x in key]); ka = np.array([x[1] for x in key])
    def lerp_key(t):
        i = min(int(np.searchsorted(kt, t, 'right')) - 1, len(kt) - 2); u = smooth01((t - kt[i]) / (kt[i + 1] - kt[i])); return ka[i] * (1 - u) + ka[i + 1] * u
    for i in range(n):
        t = i / (n if name not in ONCE else n - 1); ph = 2 * math.pi * t; Q, Lc = {}, {}; loc = np.zeros(3); S = 0.0; fast = {'walk': 0.0, 'trot': 0.6, 'charge': 1.0}.get(name, 0.0)
        trk = np.zeros(6); trs = np.zeros(6); earp = [0.0, 0.0]; eart = [0.0, 0.0]; jaw = 0.0; tl = []
        if name in ELE_GAIT:
            loc = np.array([g['sway'] * k * math.sin(ph - 0.4), 0.0, g['bob'] * 1.4 * k * math.cos(2 * ph + 0.9) - (0.016 + 0.03 * fast) * k * 2])
            Q['hips'] = qmul(qmul(pitch(0.008 * math.sin(2 * ph)), roll_(g['roll'] * math.sin(ph - 0.3))), side(g['yaw'] * math.sin(ph))); Q['spine'] = qmul(side(-g['yaw'] * 0.8 * math.sin(ph)), roll_(-0.3 * g['roll'] * math.sin(ph)))
            Q['chest'] = qmul(qmul(pitch(0.010 * math.sin(2 * ph + 1.0)), side(-g['yaw'] * 0.9 * math.sin(ph))), roll_(-g['roll'] * 0.75 * math.sin(ph + 0.5)))
            nod = (0.030 + 0.02 * fast) * math.sin(2 * ph - 0.8); up = {'walk': 0.0, 'trot': -0.10, 'charge': 0.10}[name]
            Q['neck1'] = qmul(pitch(nod + up * 0.5), side(-0.02 * math.sin(ph))); Q['neck2'] = pitch(nod * 0.4 + up * 0.25); Q['head'] = qmul(pitch(-nod * 0.8 + up * 0.2), roll_(0.02 * math.sin(ph)))
            if name == 'charge':                                                 # the trunk tucked under, ears spread
                trk = np.array([-0.20, 0.08, 0.50, 0.85, 0.90, 0.75]) + 0.05 * np.sin(2 * ph - 0.5 * np.arange(6)); earp = [0.80 + 0.07 * math.sin(2 * ph), 0.80 + 0.07 * math.sin(2 * ph + 0.4)]; eart = [0.20 * math.sin(2 * ph - 0.9)] * 2; jaw = 0.10
            else:
                amp = 0.055 + 0.05 * fast; trk = np.array([0.0, 0.02, 0.03, 0.02, 0.0, -0.05]) - up * 0.8 + amp * np.sin(2 * ph - 0.75 * np.arange(6)) * np.linspace(0.4, 1.3, 6); trs = 0.075 * np.sin(ph - 0.6 * np.arange(6)) * np.linspace(0.4, 1.4, 6)
                earp = [0.10 + 0.13 * math.sin(2 * ph - 0.3 + 0.35 * q) + 0.15 * fast for q in (0, 1)]; eart = [0.16 * math.sin(2 * ph - 1.4 + 0.35 * q) for q in (0, 1)]
            tl = [(0.11 * math.sin(ph - 0.55 * j) * (0.5 + 0.3 * j), 0.05 * math.sin(2 * ph - 0.5 * j) - 0.25 * fast * (j < 2)) for j in range(1, 5)]
        elif name == 'idle':
            sh = math.sin(ph); loc = np.array([0.045 * k * sh, 0, 0.004 * k * math.sin(3 * ph)]); Q['hips'] = qmul(roll_(0.018 * sh), pitch(0.004 * math.sin(3 * ph))); Q['spine'] = pitch(0.006 * math.sin(3 * ph)); Q['chest'] = qmul(roll_(-0.012 * sh), pitch(0.006 * math.sin(3 * ph + 0.6)))
            look = 0.16 * math.sin(ph + 0.6) + 0.06 * math.sin(2 * ph); Q['neck1'] = qmul(side(look * 0.45), pitch(0.03 * math.sin(2 * ph))); Q['neck2'] = side(look * 0.3); Q['head'] = qmul(side(look * 0.25), qmul(pitch(0.025 * math.sin(3 * ph + 1)), roll_(0.03 * sh)))
            trs = 0.17 * np.sin(ph * 2 - 0.55 * np.arange(6)) * np.linspace(0.35, 1.35, 6); probe = smooth01((math.sin(ph * 1 - 1.0) - 0.2) / 0.6); trk = 0.05 * np.sin(ph * 3 - 0.6 * np.arange(6)) * np.linspace(0.3, 1.2, 6) + probe * np.array([-0.04, -0.03, 0.02, 0.10, 0.22, 0.30])
            fl = [sum(math.sin(math.pi * max(0.0, min(1.0, ((t - a) % 1.0) / 0.075))) ** 1.3 * w for a, w in ((0.06, 1.0), (0.145, 0.8), (0.23, 0.55), (0.60, 0.9), (0.69, 0.6)))] * 2
            earp = [0.05 + 0.62 * fl[0], 0.05 + 0.58 * fl[1]]; eart = [0.35 * sum(math.sin(2 * math.pi * max(0.0, min(1.0, ((t - a) % 1.0) / 0.075))) * w for a, w in ((0.06, 1.0), (0.145, 0.8), (0.23, 0.55), (0.60, 0.9), (0.69, 0.6)))] * 2
            tl = [((0.10 * math.sin(2 * ph - 0.6 * j) + 0.45 * pulse(t, 0.40, 0.05) * math.sin(12 * ph - 0.8 * j)) * (0.5 + 0.35 * j), 0.0) for j in range(1, 5)]
        elif name == 'graze':
            Q['hips'] = roll_(0.010 * math.sin(ph)); loc = np.array([0.02 * k * math.sin(ph), 0, 0]); Q['chest'] = pitch(0.02 + 0.006 * math.sin(3 * ph)); pull = pulse(t, 0.34, 0.035)
            Q['neck1'] = pitch(0.10 - 0.05 * pull - 0.02); Q['neck2'] = pitch(0.05); Q['head'] = qmul(pitch(0.02 - 0.05 * pull), side(0.02 * math.sin(ph))); trk = lerp_key(t) + 0.012 * np.sin(4 * ph - np.arange(6)); trs = 0.05 * np.sin(ph - 0.4 * np.arange(6)) * np.linspace(0.2, 1, 6) * (1 if t < 0.4 or t > 0.8 else 0)
            opened = smooth01((t - 0.46) / 0.08) * (1 - smooth01((t - 0.66) / 0.06)); jaw = 0.26 * opened + 0.07 * max(0.0, math.sin(10 * ph)) * (1 - opened)
            fl = math.sin(math.pi * max(0.0, min(1.0, (t - 0.05) / 0.12))) + 0.8 * math.sin(math.pi * max(0.0, min(1.0, (t - 0.74) / 0.12))); earp = [0.08 + 0.42 * fl] * 2; eart = [-0.2 * fl] * 2
            tl = [((0.12 * math.sin(2 * ph - 0.6 * j)) * (0.5 + 0.35 * j), 0.0) for j in range(1, 5)]
        elif name == 'trumpet':
            u = smooth01(t / 0.24) * (1 - smooth01((t - 0.74) / 0.26)); dip = pulse(t, 0.10, 0.05) * 0.4; shk = u * math.sin(2 * math.pi * 7 * t) * 0.02; loc = np.array([0, 0, 0.02 * k * u]); Q['hips'] = pitch(-0.03 * u); Q['chest'] = pitch(-0.05 * u + 0.05 * dip)
            Q['neck1'] = pitch(-0.24 * u + 0.12 * dip + shk); Q['neck2'] = pitch(-0.14 * u + shk); Q['head'] = qmul(pitch(-0.10 * u), roll_(shk * 1.5))
            trk = u * np.array([-0.52, -0.62, -0.50, -0.22, 0.24, 0.42]) + 0.05 * u * np.sin(2 * math.pi * 5 * t - 0.7 * np.arange(6)) + dip * np.array([0.2, 0.3, 0.3, 0.3, 0.2, 0.2]); jaw = 0.34 * u; earp = [0.05 + 0.92 * u + shk * 2] * 2; eart = [0.25 * u * math.sin(2 * math.pi * 4 * t)] * 2
            tl = [(0.1 * u * math.sin(2 * math.pi * 3 * t - 0.5 * j), -0.30 * u if j < 3 else 0.1 * u) for j in range(1, 5)]
        for q, tb in enumerate(TR): Q[tb] = qmul(side(trs[q]), pitch(trk[q]))
        for q, s in enumerate('LR'): sg = 1 if s == 'L' else -1; Q['ear.' + s] = about(sk, 'ear.' + s, (0, -0.12, 1), -sg * earp[q]); Q['ear_tip.' + s] = about(sk, 'ear_tip.' + s, (0, -0.12, 1), -sg * eart[q])
        Q['jaw'] = pitch(jaw)
        for j, (a, b) in enumerate(tl, 1): Q['tail%d' % j] = qmul(side(a), pitch(b))
        Lc['hips'] = tuple(sk.rest['hips'][:3, :3].T @ loc); W = sk.world(Q, Lc)
        for leg in ('front', 'hind'):
            for s in 'LR':
                names = tuple((b + '.' + s) if b else None for b in LEGS[leg]); p = (t - g['off'][leg + '.' + s]) % 1.0 if 'off' in g else None; duty = g.get('dutyf' if leg == 'front' else 'dutyh', 1)
                limb(sk, Q, W, rest, names, p, g, v * T * duty, leg == 'front', Lc)
        out.append((Q, Lc))
    return out, name not in ONCE, v

WILD = {a: elephant_tab for a in ELE_KEYS}

# ---------------------------------------------------------------- deer, jackal, donkey
def chital_tab(aid):
    """The chital: a slender spotted deer, the stag 0.90 m at the shoulder (the doe a seventh smaller and hornless), the
    croup as high as the withers, thin legs under a deep chest, a long neck held up; rufous with rows of white spots, a
    dark line down the back, white throat, belly and inner legs; three-tined antlers swept back, out and up."""
    doe = aid == 'chital_doe'; t = Tab(0.86 if doe else 1.0); D = t.D; k = t.s; nk = 0.86 if doe else 1.0
    D['torso'] = t.rows([(-0.490, 0.800, 0.670, 0.035, 0.9, 0.9, 0.5), (-0.455, 0.842, 0.590, 0.080, 0.9, 0.8, 0.56), (-0.380, 0.890, 0.572, 0.112, 0.92, 0.78, 0.58), (-0.280, 0.906, 0.562, 0.124, 0.95, 0.8, 0.56),
                         (-0.150, 0.888, 0.530, 0.136, 0.92, 0.82, 0.50), (0.000, 0.868, 0.500, 0.148, 0.88, 0.82, 0.47), (0.130, 0.868, 0.470, 0.143, 0.78, 0.8, 0.48), (0.240, 0.893, 0.452, 0.120, 0.62, 0.75, 0.5),
                         (0.330, 0.872, 0.492, 0.102, 0.58, 0.72, 0.52), (0.395, 0.795, 0.535, 0.072, 0.6, 0.7, 0.54), (0.430, 0.710, 0.590, 0.033, 0.6, 0.7, 0.55)], 4)
    D['neck'] = t.rows([(0.27, 0.750, 0.085 * nk, 0.125, 0.135, 0.6, 0.8), (0.360, 0.870, 0.066 * nk, 0.095, 0.112 * nk, 0.62, 0.8), (0.435, 0.990, 0.056 * nk, 0.070, 0.080 * nk, 0.7, 0.8), (0.488, 1.085, 0.046 * nk, 0.054, 0.052 * nk, 0.8, 0.8), (0.512, 1.125, 0.041, 0.046, 0.043, 0.85, 0.85)], 5)
    t.head((0.500, 1.130), 36, 0.272, [(0.0, 0.034, 0.036, 0.036, 0.85, 0.85), (0.036, 0.050, 0.062, 0.054, 0.85, 0.8), (0.082, 0.053, 0.066, 0.058, 0.85, 0.75), (0.130, 0.047, 0.052, 0.045, 0.8, 0.7), (0.180, 0.038, 0.038, 0.033, 0.8, 0.7),
                                       (0.225, 0.031, 0.031, 0.027, 0.85, 0.72), (0.252, 0.025, 0.025, 0.024, 0.9, 0.75), (0.267, 0.012, 0.013, 0.014, 0.9, 0.8)]); m = 0.255
    D['front'] = dict(x=0.068 * k, pts=t.rows([(0.235, 0.800), (0.345, 0.620), (0.262, 0.510), (0.284, 0.300), (0.289, 0.085), (0.301, 0.043), (0.330, 0.0)], 2),
                      flesh=t.rows([(0.320, 0.620, 0.040, 0.058, 0.060), (0.283, 0.540, 0.045, 0.053, 0.055), (0.268, 0.460, 0.039, 0.050, 0.045), (0.276, 0.380, 0.0285, 0.0330, 0.0270), (0.283, 0.305, 0.0230, 0.0220, 0.0210), (0.286, 0.240, 0.0180, 0.0172, 0.0205),
                                    (0.288, 0.140, 0.0172, 0.0165, 0.0200), (0.291, 0.090, 0.0185, 0.0165, 0.0205), (0.298, 0.055, 0.0155, 0.0145, 0.0155), (0.301, 0.043, 0.0155, 0.0145, 0.0145)], 5))
    D['hind'] = dict(x=0.066 * k, pts=t.rows([(-0.340, 0.720), (-0.222, 0.530), (-0.415, 0.335), (-0.375, 0.085), (-0.357, 0.043), (-0.328, 0.0)], 2),
                     flesh=t.rows([(-0.330, 0.700, 0.055, 0.080, 0.082), (-0.275, 0.600, 0.059, 0.062, 0.088), (-0.262, 0.510, 0.053, 0.054, 0.092), (-0.325, 0.425, 0.036, 0.036, 0.058), (-0.398, 0.345, 0.0235, 0.0205, 0.031), (-0.398, 0.250, 0.0185, 0.0180, 0.0225),
                                   (-0.386, 0.140, 0.0172, 0.0165, 0.0205), (-0.376, 0.090, 0.0185, 0.0165, 0.0205), (-0.362, 0.055, 0.0155, 0.0145, 0.0155), (-0.357, 0.043, 0.0155, 0.0145, 0.0145)], 5))
    D['hoof'] = dict(hoof_spec('cloven', 0.040 * k, 0.056 * k, 0.0125 * k, 0.003 * k, 0.8))
    D['tail'] = t.rows([(-0.470, 0.815, 0.027, 0.022, 0.022), (-0.520, 0.765, 0.027, 0.020, 0.020), (-0.548, 0.680, 0.025, 0.018, 0.018), (-0.558, 0.600, 0.014, 0.011, 0.011)], 5)
    t.mus((0.085, 0.29, 0.66), (0.045, 0.08, 0.13), 0.019); t.mus((0.085, -0.345, 0.68), (0.055, 0.12, 0.15), 0.022); t.mus((0.0, 0.385, 0.60), (0.05, 0.05, 0.06), 0.008)
    t.ell((0.066, -0.315, 0.64), (0.058, 0.115, 0.13), 8); t.ell((0.060, 0.285, 0.62), (0.050, 0.085, 0.12), 14); t.ell((0.0, -0.455, 0.775), (0.05, 0.05, 0.07), mirror=False)
    t.hell(0.085, -0.040, 0.038, (0.020, 0.045, 0.032)); t.hell(m * 0.97, 0.0, 0.0, (0.026, 0.022, 0.025)); t.hell(0.030, 0.0, 0.040, (0.018, 0.018, 0.018))
    t.bump((0.11, -0.29, 0.87), 0.04, 0.012); t.bump((0.04, -0.465, 0.815), 0.03, 0.009); t.line([(0.0, 0.24, 0.895), (0.0, -0.45, 0.86)], 0.02, 0.005); t.bump((0.12, -0.185, 0.72), (0.05, 0.06, 0.10), -0.019)
    t.bump((0.12, 0.155, 0.66), (0.05, 0.035, 0.14), -0.009); t.ribs((0.15, 0.03, 0.66), (0.10, 0.15, 0.12), 0.042, 0.0006, 0.3); t.line([(0.10, 0.20, 0.84), (0.11, 0.33, 0.64)], 0.016, 0.006); t.bump((0.068, 0.245, 0.51), 0.022, 0.009); t.bump((0.066, -0.425, 0.35), 0.018, 0.007); t.bump((0.09, -0.225, 0.545), 0.03, 0.007)
    t.hbump(0.072, 0.045, 0.044, 0.016, 0.005); t.hbump(m * 1.01, 0.012, 0.014, 0.007, -0.006); t.line([t.hp(m * 0.86, -0.022, 0.025), t.hp(m * 1.03, -0.014, 0.014)], 0.0035, -0.003); t.line([t.hp(0.098, 0.024, 0.051), t.hp(0.124, 0.014, 0.043)], 0.005, -0.006)   # the gland before the eye
    D['eyes'] = dict(c=t.sc(t.hp(0.080, 0.026, 0.051)), r=0.0150 * k, out=(1.0, 0.30, 0.10), open=(48, 32), iris=(0.022, 0.010, 0.005), sink=0.66)
    D['ears'] = dict(root=t.sc(t.hp(0.012, 0.022, 0.044)), dir=(0.85, -0.22, 0.72), L=0.155 * k, W=0.043 * k, shape='leaf', plane=(0.3, 0.9, 0.0), open=(0.35, 1.0, -0.2), cup=0.55, droop=0.05, thick=0.005 * k)
    if not doe:                                                                   # antlers: a brow tine, the beam back, out and up, a fork at the top
        R = np.array(t.hp(0.022, 0.050, 0.026)); O = lambda *p: t.sc(tuple(R + np.array(p) * 0.86))
        beam = [(0, 0, 0), (0.030, -0.040, 0.055), (0.085, -0.120, 0.150), (0.150, -0.175, 0.290), (0.172, -0.165, 0.440), (0.150, -0.110, 0.570), (0.118, -0.050, 0.660)]
        D['antlers'] = [dict(pts=[O(*p) for p in beam], r=t.sc((0.0185, 0.0055))), dict(pts=[O(*p) for p in ((0.010, -0.010, 0.018), (0.030, 0.045, 0.055), (0.040, 0.085, 0.120), (0.036, 0.095, 0.180))], r=t.sc((0.0110, 0.0030))),
                        dict(pts=[O(*p) for p in ((0.168, -0.150, 0.460), (0.150, -0.190, 0.540), (0.115, -0.205, 0.620))], r=t.sc((0.0075, 0.0030)))]
    D['poll'] = t.sc(t.hp(0.0, 0.040)[1:]); D['muzzle'] = t.sc(t.hp(m, 0.0)[1:])
    D['coat'] = dict(base=(0.275, 0.128, 0.052), rough=0.62, hair=0.5, bump=0.35, dust=(0.02, 0.12), belly_z=0.46 * k, fur=dict(across=150.0, along=16.0, clump=30.0, tips=(0.10, 0.045, 0.020)))
    dark, white, cream = (0.075, 0.034, 0.016), (0.72, 0.64, 0.52), (0.52, 0.40, 0.27)
    t.paint(('mul', t.m_above(0.80, 0.89), ('inv', t.m_ahead(0.40, 0.55))), (0.200, 0.080, 0.030), 0.6)
    t.paint(t.m_below(0.42, 0.52), (0.36, 0.195, 0.095), 0.6)
    t.paint(('mul', t.m_below(0.52, 0.585), t.m_above(0.42, 0.45), ('inv', t.m_side(0.075, 0.125))), white, 0.95)                             # belly
    for f_ in (0.275, -0.275): t.paint(('mul', t.m_ell((0.115, f_, 0.50), (0.075, 0.12, 0.16), 0.5), t.m_side(0.058, 0.082)), (0.300, 0.150, 0.066), 0.95)   # outer legs
    t.paint(('mul', t.m_below(0.60, 0.68), ('inv', t.m_side(0.040, 0.066))), cream, 0.75)                                                   # inner legs
    t.paint(('mul', ('max', t.m_ell((0.0, 0.505, 0.985), (0.050, 0.055, 0.10), 0.6), t.m_ell(t.hp(0.10, -0.060, 0.0), (0.045, 0.075, 0.035), 0.6)), ('inv', t.m_side(0.030, 0.055))), white, 0.95)   # throat and chin
    t.paint(t.m_ell((0.0, -0.545, 0.665), (0.045, 0.030, 0.12), 0.5), dark, 0.4); t.paint(('mul', t.m_ell((0.0, -0.485, 0.66), (0.060, 0.055, 0.13), 0.6)), white, 0.8)                         # behind the tail
    body = ('mul', t.m_above(0.555, 0.60), ('inv', t.m_ahead(0.30, 0.40)), ('inv', t.m_ell((0.0, 0.42, 0.66), (0.09, 0.09, 0.2), 0.6)))
    t.paint(('mul', body, ('spots', 0.690 * k, 0.200 * k, 21.0 / k, 0.180, 0.05)), white, 0.92)
    t.paint(('mul', t.m_ell((0.0, 0.0, 0.875), (0.028, 0.52, 0.09), 0.5), t.m_above(0.80, 0.84)), dark, 0.75)                                    # the line down the back
    t.paint(t.m_ell(t.hp(0.13, 0.05, 0.0), (0.045, 0.10, 0.03), 0.9), dark, 0.35); t.paint(t.m_ell(t.hp(m * 0.90, 0.012, 0.0), (0.045, 0.022, 0.035), 0.6), (0.060, 0.032, 0.020), 0.85)
    t.paint(t.m_ell(t.hp(m * 1.03, 0.004, 0.0), (0.026, 0.017, 0.022), 0.4), (0.010, 0.008, 0.008), 1.0); t.paint(t.m_ell(t.hp(0.08, 0.026, 0.055), 0.026, 0.6), (0.10, 0.045, 0.022), 0.8)
    er = np.array(t.hp(0.012, 0.022, 0.044)) + unit((0.85, -0.22, 0.72)) * 0.08; t.paint(t.m_ell(tuple(er + np.array([0, 0.03, 0.0])), (0.075, 0.030, 0.055), 0.6), cream, 0.65)
    t.paint(('below', 0.040 * k, 0.047 * k), (0.022, 0.019, 0.018), 1.0); t.rough(t.m_ell(t.hp(m * 1.03, 0.004, 0.0), (0.022, 0.016, 0.018), 0.4), 0.25); t.rough(('below', 0.040 * k, 0.047 * k), 0.4)
    D['damp'] = {'hind_upper': t.sc((-0.21, -0.08, 0.50, 0.62)), 'hind_lower': t.sc((-0.25, -0.12, 0.50, 0.60)), 'front_upper': t.sc((0.24, 0.08, 0.50, 0.60))}
    D['wild'] = dict(bones=quad_bones, pieces=beast_pieces, frames=beast_frames, smooth=12, even=6, gates=skull_gates(D))
    D['moves'] = dict(tail='deer', nod=0.035, size=0.90 * k, alert=0.0, ears=0.35, bob=1.0, graze='goat')
    return t

def jackal_tab(aid):
    """The golden jackal of India: 0.42 m at the shoulder, slighter and longer in the leg than the village dog, a narrow
    pointed face, upright ears, a brush of a tail to the hocks; sandy, grizzled black along the back, tawny legs and ears."""
    t = Tab(0.80); D = t.D; k = t.s
    D['torso'] = t.rows([(-0.330, 0.500, 0.420, 0.036, 0.9, 0.9, 0.5), (-0.300, 0.530, 0.388, 0.070, 0.9, 0.8, 0.55), (-0.240, 0.543, 0.380, 0.082, 0.95, 0.8, 0.55), (-0.160, 0.545, 0.378, 0.080, 0.95, 0.8, 0.5), (-0.070, 0.545, 0.352, 0.088, 0.9, 0.8, 0.5),
                         (0.030, 0.548, 0.322, 0.097, 0.85, 0.75, 0.52), (0.120, 0.556, 0.306, 0.101, 0.75, 0.7, 0.55), (0.200, 0.560, 0.310, 0.096, 0.65, 0.68, 0.56), (0.270, 0.538, 0.335, 0.083, 0.6, 0.65, 0.56), (0.320, 0.495, 0.366, 0.060, 0.62, 0.62, 0.55), (0.350, 0.450, 0.390, 0.030, 0.6, 0.6, 0.55)], 4)
    D['neck'] = t.rows([(0.170, 0.468, 0.086, 0.106, 0.112, 0.85, 0.8), (0.225, 0.516, 0.079, 0.089, 0.096, 0.85, 0.8), (0.275, 0.560, 0.069, 0.073, 0.077, 0.85, 0.8), (0.312, 0.604, 0.058, 0.052, 0.062, 0.85, 0.8), (0.342, 0.640, 0.048, 0.030, 0.048, 0.85, 0.8)], 5)
    t.head((0.350, 0.655), 17, 0.205, [(-0.024, 0.036, 0.038, 0.041, 0.8, 0.85), (0.012, 0.048, 0.043, 0.050, 0.8, 0.8), (0.050, 0.050, 0.046, 0.052, 0.8, 0.78), (0.080, 0.044, 0.040, 0.044, 0.85, 0.75), (0.103, 0.032, 0.034, 0.032, 0.85, 0.72), (0.130, 0.026, 0.028, 0.025, 0.85, 0.72),
                                       (0.158, 0.0225, 0.0235, 0.0205, 0.85, 0.75), (0.182, 0.0195, 0.0195, 0.0175, 0.9, 0.78), (0.197, 0.0145, 0.0145, 0.0140, 0.9, 0.8), (0.205, 0.006, 0.006, 0.008, 0.9, 0.8)], k=1.10); m = 0.195
    D['front'] = dict(x=0.052 * k, pts=t.rows([(0.165, 0.535), (0.290, 0.420), (0.195, 0.305), (0.212, 0.097), (0.229, 0.036), (0.242, 0.014), (0.272, 0.0)], 2),
                      flesh=t.rows([(0.275, 0.405, 0.033, 0.045, 0.045), (0.235, 0.345, 0.034, 0.042, 0.046), (0.198, 0.292, 0.0275, 0.030, 0.035), (0.197, 0.240, 0.0215, 0.0240, 0.0225), (0.201, 0.180, 0.0185, 0.0195, 0.0180), (0.206, 0.130, 0.0168, 0.0162, 0.0155),
                                    (0.212, 0.097, 0.0172, 0.0155, 0.0165), (0.221, 0.060, 0.0162, 0.0148, 0.0150), (0.229, 0.036, 0.0170, 0.0155, 0.0150), (0.237, 0.022, 0.0180, 0.0175, 0.0160)], 5))
    D['hind'] = dict(x=0.050 * k, pts=t.rows([(-0.225, 0.440), (-0.130, 0.305), (-0.262, 0.135), (-0.245, 0.034), (-0.232, 0.013), (-0.205, 0.0)], 2),
                     flesh=t.rows([(-0.220, 0.430, 0.036, 0.057, 0.060), (-0.170, 0.365, 0.037, 0.052, 0.064), (-0.142, 0.305, 0.031, 0.034, 0.054), (-0.180, 0.245, 0.0235, 0.0225, 0.0370), (-0.225, 0.182, 0.0180, 0.0160, 0.0260), (-0.259, 0.133, 0.0162, 0.0142, 0.0185),
                                   (-0.254, 0.085, 0.0152, 0.0140, 0.0148), (-0.248, 0.046, 0.0160, 0.0148, 0.0150), (-0.240, 0.025, 0.0172, 0.0160, 0.0150)], 5))
    D['hoof'] = dict(hoof_spec('paw', 0.026 * k, 0.053 * k, 0.0215 * k))
    D['tail'] = t.rows([(-0.312, 0.508, 0.024, 0.024, 0.024), (-0.365, 0.480, 0.034, 0.036, 0.034), (-0.408, 0.400, 0.045, 0.050, 0.044), (-0.428, 0.300, 0.047, 0.051, 0.046), (-0.434, 0.215, 0.036, 0.038, 0.035), (-0.434, 0.155, 0.012, 0.013, 0.012)], 5)
    t.mus((0.066, 0.22, 0.45), (0.035, 0.07, 0.08), 0.007); t.mus((0.066, -0.22, 0.42), (0.045, 0.075, 0.075), 0.008); t.ell((0.050, -0.205, 0.415), (0.037, 0.090, 0.095), 8); t.ell((0.0, 0.300, 0.385), (0.050, 0.048, 0.050), mirror=False)
    t.ell((0.0, 0.238, 0.478), (0.083, 0.100, 0.105), -30, mirror=False); t.hell(0.045, -0.020, 0.030, (0.018, 0.036, 0.026)); t.hell(0.068, 0.004, 0.036, (0.010, 0.028, 0.014))      # the ruff, cheeks
    t.bump((0.065, -0.25, 0.525), 0.025, 0.003); t.line([(0.075, 0.17, 0.53), (0.085, 0.27, 0.42)], 0.014, 0.003); t.bump((0.05, 0.20, 0.305), 0.015, 0.005); t.bump((0.05, -0.27, 0.142), 0.013, 0.005)
    t.hbump(0.078, 0.043, 0.026, 0.014, 0.003); t.hbump(m * 1.035, 0.004, 0.010, 0.005, -0.004); t.line([t.hp(m * 0.58, -0.024, 0.024), t.hp(m * 1.02, -0.013, 0.011)], 0.0035, -0.003)
    D['eyes'] = dict(c=t.sc(t.hp(0.082, 0.024, 0.033)), r=0.0103 * k * 1.05, out=(0.80, 0.66, 0.12), open=(40, 21), iris=(0.20, 0.095, 0.020), sink=0.66)
    D['ears'] = dict(root=t.sc(t.hp(0.026, 0.034, 0.032)), dir=(0.32, -0.08, 1.0), L=0.112 * k, W=0.044 * k, shape='fox', plane=(1, -0.55, 0), open=(0.6, 1.0, 0.0), cup=0.50, droop=0.0, tipin=0.0, thick=0.005 * k)
    D['poll'] = t.sc(t.hp(0.0, 0.05)[1:]); D['muzzle'] = t.sc(t.hp(m, 0.0)[1:])
    D['coat'] = dict(base=(0.330, 0.200, 0.095), rough=0.88, hair=0.85, bump=0.9, dust=(0.03, 0.10), belly_z=0.30 * k, fur=dict(across=150.0, along=17.0, clump=36.0, tips=(0.045, 0.032, 0.022)))
    black, cream, tawny = (0.030, 0.024, 0.020), (0.56, 0.44, 0.29), (0.33, 0.150, 0.050)
    t.paint(('mul', t.m_above(0.43, 0.545), t.m_ahead(-0.42, -0.30), ('inv', t.m_ahead(0.30, 0.38)), t.m_noise(48.0, 0.25, 0.62)), black, 0.66); t.paint(('mul', t.m_above(0.38, 0.47), ('inv', t.m_ahead(0.28, 0.36)), t.m_noise(60.0, 0.40, 0.64)), (0.09, 0.066, 0.045), 0.5)
    t.paint(('mul', t.m_below(0.27, 0.36), t.m_above(0.02, 0.05)), tawny, 0.65); t.paint(t.m_ell(t.hp(0.0, 0.10, 0.0), (0.12, 0.05, 0.07), 0.6), tawny, 0.6); t.paint(t.m_ell(t.hp(0.115, 0.030, 0.0), (0.028, 0.055, 0.022), 0.7), tawny, 0.6)
    pale = ('max', ('mul', t.m_below(0.335, 0.385), t.m_above(0.26, 0.30), t.m_ahead(-0.33, -0.30), ('inv', t.m_side(0.035, 0.07))), t.m_ell((0.0, 0.345, 0.43), (0.045, 0.06, 0.13), 0.7), ('mul', t.m_ell((0.0, 0.335, 0.54), (0.055, 0.07, 0.07), 0.7), t.m_below(0.56, 0.61)), t.m_ell(t.hp(0.12, -0.030, 0.0), (0.030, 0.085, 0.020), 0.7), ('mul', t.m_below(0.30, 0.40), t.m_ahead(-0.33, -0.30), ('inv', t.m_side(0.030, 0.050))))
    t.paint(pale, cream, 0.9); t.paint(('mul', t.m_ell((0.0, -0.44, 0.17), (0.07, 0.07, 0.075), 0.5)), black, 0.95); t.paint(('mul', t.m_ell((0.0, -0.40, 0.40), (0.05, 0.08, 0.20), 0.8), t.m_noise(48.0, 0.3, 0.62)), black, 0.6)
    t.paint(t.m_ell(t.hp(m * 1.03, 0.003, 0.0), (0.016, 0.012, 0.014), 0.35), (0.012, 0.010, 0.010), 1.0); t.paint(t.m_ell(t.hp(0.082, 0.024, 0.036), 0.017, 0.5), (0.05, 0.03, 0.018), 0.85); t.paint(t.m_ell(t.hp(0.13, -0.012, 0.026), (0.010, 0.06, 0.004), 0.6), black, 0.6)
    t.paint(('below', 0.005, 0.010), (0.03, 0.025, 0.022), 1.0); t.rough(t.m_ell(t.hp(m * 1.03, 0.003, 0.0), (0.015, 0.012, 0.013), 0.4), 0.25)
    D['damp'] = {'hind_upper': t.sc((-0.17, -0.08, 0.32, 0.40)), 'front_upper': t.sc((0.17, 0.05, 0.32, 0.40))}
    D['wild'] = dict(bones=quad_bones, pieces=beast_pieces, frames=beast_frames, smooth=10, even=6, gates=skull_gates(D)); D['moves'] = dict(tail='brush', nod=0.03, size=0.55 * k, ears=0.4, bob=1.0, graze='dog', reachf=0.16, heel=0.9)
    return t

def mongoose_tab(aid):
    """The mongoose of Ashvamedhika Parva 90: an Indian grey mongoose, 0.14 m at the shoulder, long and low, a pointed face,
    small round ears flat at the head, a thick tail as long as the body that thins to its end; the left half of it is gold."""
    t = Tab(0.43); D = t.D; k = t.s
    D['torso'] = t.rows([(-0.500, 0.290, 0.230, 0.030, 0.9, 0.9, 0.5), (-0.465, 0.322, 0.192, 0.062, 0.9, 0.8, 0.55), (-0.380, 0.344, 0.162, 0.080, 0.95, 0.8, 0.55), (-0.260, 0.354, 0.144, 0.085, 0.95, 0.8, 0.5), (-0.110, 0.346, 0.132, 0.085, 0.9, 0.8, 0.5),
                         (0.040, 0.330, 0.126, 0.083, 0.85, 0.78, 0.5), (0.180, 0.318, 0.125, 0.080, 0.8, 0.75, 0.52), (0.290, 0.308, 0.129, 0.076, 0.75, 0.7, 0.55), (0.380, 0.292, 0.142, 0.067, 0.7, 0.68, 0.55), (0.440, 0.270, 0.162, 0.050, 0.65, 0.65, 0.55), (0.475, 0.240, 0.185, 0.026, 0.6, 0.6, 0.55)], 4)
    D['neck'] = t.rows([(0.300, 0.226, 0.0770, 0.0880, 0.0902, 0.85, 0.8), (0.370, 0.244, 0.0742, 0.0812, 0.0835, 0.85, 0.8), (0.440, 0.264, 0.0684, 0.0720, 0.0732, 0.85, 0.8), (0.490, 0.280, 0.0576, 0.0564, 0.0612, 0.85, 0.8), (0.530, 0.292, 0.0440, 0.0319, 0.0429, 0.85, 0.8)], 5)
    t.head((0.535, 0.298), 12, 0.205, [(-0.024, 0.036, 0.036, 0.040, 0.8, 0.85), (0.012, 0.047, 0.041, 0.048, 0.8, 0.8), (0.050, 0.050, 0.043, 0.049, 0.8, 0.78), (0.080, 0.045, 0.038, 0.042, 0.85, 0.75), (0.103, 0.035, 0.033, 0.032, 0.85, 0.72), (0.130, 0.028, 0.027, 0.025, 0.85, 0.72),
                                       (0.158, 0.0225, 0.0225, 0.0200, 0.85, 0.75), (0.182, 0.0185, 0.0185, 0.0165, 0.9, 0.78), (0.197, 0.0135, 0.0135, 0.0130, 0.9, 0.8), (0.205, 0.006, 0.006, 0.007, 0.9, 0.8)], k=0.98); m = 0.195
    D['front'] = dict(x=0.054 * k, pts=t.rows([(0.265, 0.260), (0.360, 0.192), (0.285, 0.123), (0.300, 0.051), (0.314, 0.030), (0.326, 0.012), (0.354, 0.0)], 2),
                      flesh=t.rows([(0.350, 0.185, 0.032, 0.040, 0.040), (0.318, 0.148, 0.032, 0.037, 0.040), (0.288, 0.119, 0.0265, 0.028, 0.032), (0.288, 0.101, 0.0215, 0.0230, 0.0225), (0.291, 0.080, 0.0190, 0.0195, 0.0185), (0.295, 0.063, 0.0178, 0.0170, 0.0165),
                                    (0.300, 0.051, 0.0180, 0.0162, 0.0170), (0.307, 0.038, 0.0172, 0.0155, 0.0158), (0.314, 0.030, 0.0178, 0.0162, 0.0158), (0.321, 0.019, 0.0186, 0.0178, 0.0165)], 5))
    D['hind'] = dict(x=0.054 * k, pts=t.rows([(-0.395, 0.240), (-0.300, 0.152), (-0.425, 0.071), (-0.410, 0.030), (-0.397, 0.012), (-0.370, 0.0)], 2),
                     flesh=t.rows([(-0.390, 0.230, 0.036, 0.052, 0.054), (-0.340, 0.190, 0.036, 0.048, 0.056), (-0.312, 0.150, 0.031, 0.034, 0.048), (-0.345, 0.117, 0.0245, 0.0240, 0.0350), (-0.388, 0.092, 0.0192, 0.0172, 0.0260), (-0.422, 0.071, 0.0172, 0.0152, 0.0190),
                                   (-0.418, 0.052, 0.0162, 0.0148, 0.0155), (-0.412, 0.037, 0.0168, 0.0155, 0.0155), (-0.404, 0.023, 0.0178, 0.0166, 0.0155)], 5))
    D['hoof'] = dict(hoof_spec('paw', 0.024 * k, 0.056 * k, 0.0215 * k))
    D['tail'] = t.rows([(-0.450, 0.270, 0.0400, 0.0400, 0.0400), (-0.520, 0.266, 0.0530, 0.0540, 0.0530), (-0.600, 0.256, 0.0620, 0.0645, 0.0620), (-0.720, 0.215, 0.0573, 0.0610, 0.0573), (-0.880, 0.155, 0.0464, 0.0499, 0.0464), (-1.040, 0.112, 0.0341, 0.0363, 0.0341), (-1.180, 0.092, 0.0210, 0.0221, 0.0210), (-1.270, 0.083, 0.0080, 0.0080, 0.0080)], 5)
    t.ell((0.050, -0.380, 0.210), (0.038, 0.080, 0.070), 8); t.ell((0.0, 0.360, 0.200), (0.050, 0.050, 0.046), mirror=False); t.hell(0.045, -0.018, 0.029, (0.018, 0.034, 0.024))
    t.hbump(0.078, 0.040, 0.026, 0.014, 0.003); t.hbump(m * 1.035, 0.004, 0.010, 0.005, -0.004); t.line([t.hp(m * 0.58, -0.022, 0.023), t.hp(m * 1.02, -0.012, 0.010)], 0.0035, -0.003)
    D['eyes'] = dict(c=t.sc(t.hp(0.088, 0.022, 0.033)), r=0.0120 * k, out=(0.86, 0.48, 0.12), open=(40, 21), iris=(0.24, 0.075, 0.020), sink=0.66)
    D['ears'] = dict(root=t.sc(t.hp(0.022, 0.026, 0.040)), dir=(0.70, -0.80, 0.30), L=0.026 * k, W=0.036 * k, shape='fox', plane=(1, -0.55, 0), open=(0.6, 1.0, 0.0), cup=0.40, droop=0.0, tipin=0.0, thick=0.006 * k)
    D['poll'] = t.sc(t.hp(0.0, 0.045)[1:]); D['muzzle'] = t.sc(t.hp(m, 0.0)[1:])
    D['coat'] = dict(base=(0.200, 0.140, 0.085), rough=0.86, hair=0.9, bump=0.9, dust=(0.02, 0.06), belly_z=0.13 * k, fur=dict(across=150.0, along=17.0, clump=36.0, tips=(0.36, 0.28, 0.18)))
    t.paint(('mul', t.m_above(0.26, 0.35), t.m_noise(48.0, 0.25, 0.62)), (0.07, 0.048, 0.032), 0.5); t.paint(t.m_below(0.06, 0.13), (0.10, 0.060, 0.035), 0.6); t.paint(t.m_ell(t.hp(0.12, 0.0, 0.0), (0.05, 0.07, 0.05), 0.6), (0.20, 0.085, 0.040), 0.5)
    half = ('left', -0.0015, 0.0015); t.paint(half, (0.80, 0.41, 0.045), 1.0); t.paint(('mul', half, t.m_noise(60.0, 0.42, 0.66)), (0.95, 0.60, 0.12), 0.6); t.rough(half, 0.34)          # (the half that lay in the poor man's flour)
    t.paint(t.m_ell(t.hp(m * 1.03, 0.003, 0.0), (0.016, 0.012, 0.014), 0.35), (0.05, 0.022, 0.018), 1.0); t.rough(t.m_ell(t.hp(m * 1.03, 0.003, 0.0), (0.015, 0.012, 0.013), 0.4), 0.25)
    D['damp'] = {'hind_upper': t.sc((-0.34, -0.25, 0.15, 0.21)), 'front_upper': t.sc((0.24, 0.12, 0.15, 0.21))}
    D['wild'] = dict(bones=quad_bones, pieces=beast_pieces, frames=beast_frames, smooth=8, even=6, gates=skull_gates(D)); D['moves'] = dict(tail='brush', nod=0.03, size=0.22, ears=0.2, bob=1.0, graze='dog', reachf=0.05, heel=0.9)
    return t

def donkey_tab(aid):
    """The donkey: 1.04 m at the withers, a big head carried low on a short thick neck, very long ears, a stiff upright
    mane, a cow's tail with a tuft, narrow feet; dun grey, white round muzzle and eyes and below, a dark cross on the back."""
    t = Tab(1.0); D = t.D
    D['torso'] = t.rows([(-0.620, 0.950, 0.810, 0.045, 0.9, 0.85, 0.5), (-0.588, 1.000, 0.705, 0.098, 0.88, 0.78, 0.55), (-0.500, 1.036, 0.660, 0.142, 0.88, 0.75, 0.58), (-0.380, 1.045, 0.648, 0.166, 0.9, 0.75, 0.58), (-0.240, 1.024, 0.600, 0.180, 0.85, 0.85, 0.52),
                         (-0.080, 1.012, 0.565, 0.192, 0.82, 0.88, 0.47), (0.080, 1.018, 0.558, 0.188, 0.76, 0.86, 0.47), (0.220, 1.040, 0.570, 0.167, 0.65, 0.8, 0.5), (0.330, 1.035, 0.602, 0.140, 0.6, 0.75, 0.52), (0.430, 0.965, 0.645, 0.110, 0.6, 0.7, 0.55), (0.500, 0.870, 0.700, 0.075, 0.6, 0.7, 0.55), (0.535, 0.790, 0.742, 0.034, 0.6, 0.7, 0.55)], 4)
    D['neck'] = t.rows([(0.315, 0.890, 0.112, 0.165, 0.172, 0.6, 0.8), (0.445, 1.005, 0.086, 0.130, 0.130, 0.6, 0.8), (0.555, 1.120, 0.069, 0.103, 0.100, 0.62, 0.8), (0.640, 1.225, 0.058, 0.083, 0.076, 0.68, 0.8), (0.690, 1.290, 0.052, 0.052, 0.058, 0.75, 0.8)], 5)
    t.head((0.690, 1.300), 52, 0.470, [(0.0, 0.050, 0.058, 0.050, 0.8, 0.85), (0.045, 0.064, 0.112, 0.074, 0.85, 0.85), (0.100, 0.068, 0.126, 0.083, 0.85, 0.75), (0.170, 0.062, 0.103, 0.072, 0.8, 0.7), (0.250, 0.050, 0.073, 0.055, 0.8, 0.7), (0.330, 0.046, 0.058, 0.047, 0.8, 0.7),
                                       (0.395, 0.047, 0.055, 0.050, 0.85, 0.7), (0.440, 0.044, 0.053, 0.053, 0.9, 0.7), (0.463, 0.029, 0.038, 0.039, 0.9, 0.75), (0.473, 0.010, 0.013, 0.017, 0.9, 0.8)]); m = 0.460
    D['front'] = dict(x=0.100, pts=t.rows([(0.270, 0.980), (0.460, 0.780), (0.348, 0.610), (0.370, 0.355), (0.376, 0.115), (0.400, 0.060), (0.434, 0.0)], 2),
                      flesh=t.rows([(0.435, 0.770, 0.045, 0.066, 0.068), (0.388, 0.680, 0.052, 0.066, 0.070), (0.357, 0.600, 0.053, 0.065, 0.058), (0.361, 0.510, 0.045, 0.053, 0.039), (0.366, 0.430, 0.035, 0.037, 0.030), (0.372, 0.360, 0.035, 0.034, 0.032), (0.374, 0.310, 0.0240, 0.0218, 0.0305),
                                    (0.376, 0.210, 0.0212, 0.0190, 0.0282), (0.378, 0.150, 0.0230, 0.0220, 0.0300), (0.382, 0.115, 0.0280, 0.0260, 0.0340), (0.392, 0.080, 0.0240, 0.0218, 0.0232), (0.400, 0.060, 0.0262, 0.0235, 0.0235)], 5))
    D['hind'] = dict(x=0.098, pts=t.rows([(-0.430, 0.840), (-0.270, 0.670), (-0.500, 0.410), (-0.465, 0.115), (-0.441, 0.060), (-0.406, 0.0)], 2),
                     flesh=t.rows([(-0.415, 0.800, 0.058, 0.092, 0.092), (-0.355, 0.710, 0.065, 0.078, 0.106), (-0.320, 0.630, 0.064, 0.057, 0.100), (-0.390, 0.530, 0.043, 0.036, 0.064), (-0.465, 0.450, 0.032, 0.026, 0.037), (-0.495, 0.410, 0.033, 0.030, 0.041), (-0.490, 0.350, 0.0245, 0.0245, 0.0300),
                                   (-0.480, 0.220, 0.0216, 0.0216, 0.0282), (-0.470, 0.150, 0.0236, 0.0236, 0.0300), (-0.465, 0.115, 0.0280, 0.0260, 0.0340), (-0.452, 0.080, 0.0240, 0.0218, 0.0232), (-0.441, 0.060, 0.0262, 0.0235, 0.0235)], 5))
    D['hoof'] = dict(hoof_spec('single', 0.062, 0.086, 0.037, 0.0, 0.62)); D['tail'] = t.rows([(-0.600, 0.955, 0.034), (-0.648, 0.865, 0.022), (-0.664, 0.730, 0.016), (-0.664, 0.610, 0.013)], 3); D['switch'] = dict(L=0.24, r=0.016, n=9)
    t.mus((0.115, 0.37, 0.80), (0.06, 0.11, 0.15), 0.014); t.mus((0.115, -0.44, 0.84), (0.075, 0.14, 0.15), 0.018); t.ell((0.085, -0.415, 0.800), (0.078, 0.135, 0.150), 8); t.ell((0.080, 0.350, 0.780), (0.070, 0.105, 0.150), 14); t.ell((0.0, -0.575, 0.930), (0.055, 0.050, 0.065), mirror=False)
    t.hell(0.075, -0.060, 0.056, (0.030, 0.062, 0.058)); t.hell(m * 0.95, 0.0, 0.0, (0.050, 0.042, 0.050)); t.hell(m * 0.9, -0.042, 0.0, (0.030, 0.034, 0.026)); t.hell(0.0, 0.040, 0.034, (0.024, 0.024, 0.024))
    t.bump((0.15, -0.38, 1.00), (0.05, 0.06, 0.05), 0.016); t.line([(0.0, 0.25, 1.045), (0.0, -0.55, 1.02)], 0.028, 0.006); t.bump((0.16, -0.25, 0.86), (0.05, 0.08, 0.08), -0.014); t.ribs((0.18, 0.0, 0.76), (0.14, 0.18, 0.13), 0.052, 0.0008, 0.3)
    t.line([(0.13, 0.24, 0.99), (0.14, 0.42, 0.80)], 0.02, 0.007); t.bump((0.10, 0.31, 0.615), 0.03, 0.011); t.bump((0.098, -0.515, 0.43), 0.022, 0.009); t.bump((0.12, -0.28, 0.685), 0.035, 0.009)
    t.hbump(0.080, 0.060, 0.064, 0.024, 0.007); t.hbump(m * 0.985, 0.018, 0.025, 0.012, -0.015); t.line([t.hp(m * 0.88, -0.034, 0.040), t.hp(m * 1.02, -0.024, 0.025)], 0.006, -0.005); t.folds((0.07, 0.50, 1.02), (0.09, 0.12, 0.16), (0, 1, 1), 0.035, 0.0015)
    D['eyes'] = dict(c=t.sc(t.hp(0.118, 0.032, 0.070)), r=0.0195, out=(1.0, 0.30, 0.10), open=(42, 23), iris=(0.040, 0.020, 0.010), sink=0.78)
    D['ears'] = dict(root=t.hp(0.000, 0.052, 0.040), dir=(0.42, -0.20, 1.0), L=0.262, W=0.043, shape='lance', plane=(1, 0, 0), open=(0.45, 1.0, 0.0), cup=0.55, droop=0.0, tipin=0.16, thick=0.007)
    D['brush'] = dict(n=28, L=0.062); D['poll'] = t.hp(0.0, 0.055)[1:]; D['muzzle'] = t.hp(m, 0.0)[1:]
    D['coat'] = dict(base=(0.205, 0.180, 0.155), rough=0.82, hair=0.65, bump=0.5, dust=(0.08, 0.30), belly_z=0.56, fur=dict(across=120.0, along=12.0, clump=26.0, tips=(0.090, 0.078, 0.068)))
    white, dark = (0.60, 0.545, 0.47), (0.028, 0.023, 0.020)
    t.paint(('mul', t.m_below(0.60, 0.70), ('inv', t.m_side(0.10, 0.165))), white, 0.85); t.paint(('mul', t.m_below(0.70, 0.80), ('inv', t.m_side(0.055, 0.092))), white, 0.6); t.paint(t.m_below(0.34, 0.52), (0.260, 0.225, 0.185), 0.55)
    t.paint(('mul', t.m_ell((0.0, 0.62, 1.03), (0.06, 0.10, 0.16), 0.7), t.m_below(1.16, 1.24)), white, 0.45)
    t.paint(t.m_ell(t.hp(m * 0.93, 0.0, 0.0), (0.105, 0.090, 0.095), 0.65), (0.50, 0.45, 0.385), 0.92); t.paint(t.m_ell(t.hp(0.118, 0.032, 0.076), (0.048, 0.060, 0.055), 0.9), white, 0.42); t.paint(t.m_ell(t.hp(m * 1.02, -0.002, 0.0), (0.046, 0.034, 0.042), 0.6), (0.060, 0.052, 0.050), 0.85); t.paint(t.m_ell(t.hp(0.118, 0.032, 0.076), 0.031, 0.45), (0.02, 0.016, 0.014), 0.95)
    t.paint(('mul', ('inv', t.m_side(0.012, 0.022)), t.m_above(0.94, 0.97), ('inv', t.m_ahead(0.30, 0.44))), dark, 0.85)                                                 # the cross: down the back ...
    t.paint(('mul', t.m_ell((0.10, 0.255, 0.90), (0.16, 0.026, 0.20), 0.8), t.m_above(0.70, 0.84)), dark, 0.80)                                                                # ... and over the shoulders
    et = np.array(t.hp(0.0, 0.052, 0.040)) + unit((0.42, -0.20, 1.0)) * 0.24; t.paint(t.m_ell(tuple(et), 0.050, 0.6), dark, 0.85); eo = np.array(t.hp(0.0, 0.052, 0.040)) + unit((0.42, -0.20, 1.0)) * 0.11; t.paint(t.m_ell(tuple(eo + np.array([0.0, 0.040, 0.0])), (0.03, 0.028, 0.08), 0.6), white, 0.6)
    t.paint(t.m_ell(t.hp(m * 0.985, 0.018, 0.028), (0.016, 0.017, 0.012), 0.6), (0.015, 0.012, 0.012), 0.95); t.paint(('below', 0.060, 0.068), (0.040, 0.036, 0.034), 1.0); t.rough(('below', 0.060, 0.068), 0.42); t.rough(t.m_ell(t.hp(m, 0.0, 0.0), (0.045, 0.035, 0.045), 0.5), 0.5)
    D['damp'] = {'hind_upper': (-0.24, -0.08, 0.66, 0.78), 'hind_lower': (-0.30, -0.14, 0.62, 0.74), 'front_upper': (0.30, 0.10, 0.62, 0.74)}
    D['wild'] = dict(bones=quad_bones, pieces=beast_pieces, cards=beast_cards, frames=beast_frames, smooth=12, even=7, gates=skull_gates(D)); D['moves'] = dict(tail='cow', nod=0.05, size=1.04, ears=0.5, bob=0.9, graze='horse')
    return t

def skull_gates(D):
    """The skull is stiff: the neck bones do not pull the face, so eyes and ears keep their place when the neck bends."""
    H = D['head']; O = Bv((0, *H['O'])); d = Bv((0, math.cos(H['ang']), -math.sin(H['ang']))); u = Bv((0, math.sin(H['ang']), math.cos(H['ang'])))
    f = lambda P: ((P - O) @ d > 0.15 * H['L']) & ((P - O) @ d < 1.3 * H['L']) & ((P - O) @ u > -0.33 * H['L'])
    return {'neck1': f, 'neck2': f}

def beast_pieces(aid, D, lo):
    out = thin_parts(aid, D)
    for sx in (1, -1):
        for A in D.get('antlers', []):
            P = [Bv((sx * p[0], p[1], p[2])) for p in A['pts']]; n = len(P); rad = [A['r'][0] + (A['r'][1] - A['r'][0]) * (i / (n - 1)) ** 0.8 for i in range(n)]
            P = [P[0] - unit(P[1] - P[0]) * A['r'][0]] + P; out.append(('antler',) + tube_mesh(P, [rad[0]] + rad, 7, 3) + ('antler', 'head'))
    return out

def beast_cards(aid, D):
    """The donkey's stiff mane, standing on the crest, and the tuft of its tail."""
    out = [list(c) for g_, c in cards_spec(aid, D)]; hair = out[0] if out else []; st = [x for x in chain_stations(D['neck'], 4) if -x[0][1] > 0.33]; M = D['brush']; rng = np.random.default_rng(5)
    for lay in (-1, 1):
        for i in range(M['n'] // 2 + 1):
            q = (i + 0.25 * (lay + 1)) / (M['n'] // 2 + 0.5) * (len(st) - 1); i0 = min(int(q), len(st) - 2); f = q - i0; a, b = st[i0], st[i0 + 1]; c = a[0] * (1 - f) + b[0] * f; sz = unit(a[2] * (1 - f) + b[2] * f); ht = a[4] * (1 - f) + b[4] * f
            u = q / (len(st) - 1); L = M['L'] * (0.75 + 0.35 * math.sin(math.pi * (0.15 + 0.8 * u))) * (0.92 + 0.16 * rng.random()); d = unit(sz + unit(b[0] - a[0]) * 0.18 + X3 * lay * 0.13); r0 = c + sz * (ht - 0.012) + X3 * lay * 0.006
            hair.append(card([r0 + d * (L + 0.012) * v for v in (0, 0.5, 1)], [unit(b[0] - a[0])] * 3, [0.034, 0.034, 0.030], int(rng.integers(0, 3)), HAIR_COLS) + (r0,))
    return [('hair', hair)]

BEAST_GAIT = {
    'walk':  dict(off={'hind.L': 0.0, 'front.L': 0.24, 'hind.R': 0.5, 'front.R': 0.74}, dutyf=0.64, dutyh=0.62, liftf=0.055, lifth=0.050, bob=0.010, roll=0.028, yaw=0.030, canflexf=1.05, canflexh=0.45, footflexf=0.9, footflexh=0.55),
    'trot':  dict(off={'hind.L': 0.0, 'front.R': 0.0, 'hind.R': 0.5, 'front.L': 0.5}, dutyf=0.42, dutyh=0.42, liftf=0.11, lifth=0.10, bob=0.022, roll=0.010, yaw=0.016, canflexf=1.35, canflexh=0.60, footflexf=1.0, footflexh=0.7),
    'run':   dict(off={'hind.L': 0.0, 'hind.R': 0.11, 'front.R': 0.44, 'front.L': 0.55}, dutyf=0.235, dutyh=0.255, liftf=0.17, lifth=0.15, bob=0.040, roll=0.010, yaw=0.0, canflexf=1.6, canflexh=0.75, footflexf=1.1, footflexh=0.9, flp=1.1)}
BEAST_LEG = dict(followf=0.62, followh=0.60, heelf=0.55, heelh=0.55, canrollf=0.05, canrollh=0.05, scap=0.22)

def beast_frames(aid, name, sk, D):
    """Movement of the deer, the jackal and the donkey."""
    sp = SPEC[aid]; M = D['moves']; size = M['size']; rest = sk.world({}); out = []; v, T = sp.get(name, (0.0, {'idle': 8.0, 'graze': 6.0, 'sniff': 5.0, 'howl': 5.0}.get(name))); n = int(round(T * FPS)); T = n / FPS
    g = dict(BEAST_LEG, **BEAST_GAIT.get(name, {})); g['reachf'] = M.get('reachf', 0.0) * {'trot': 0.4}.get(name, 1.0) * (name in BEAST_GAIT);     # (a trotting jackal takes short quick steps; it lunged at every one)
    paw = 'reachf' in M; feed = name in ('graze', 'sniff')
    if paw: g.update(heelf=0.9, heelh=0.9, footflexf=0.5, footflexh=0.4)
    if feed:                                                                     # the neck's bend as for the village animals, by build
        al = M['graze']; key = (al, 'graze' if name == 'graze' else 'sniff'); _GRAZE.pop(key, None); down = graze_pose(sk, D, al, key[1]); _GRAZE.pop(key, None); chest = CHEST.get(al, 0.04)
    for i in range(n):
        t = i / (n if name not in ONCE else n - 1); ph = 2 * math.pi * t; Q, Lc = {}, {}; loc = np.zeros(3); ear = [0.0, 0.0]; swiv = [0.0, 0.0]; tail = 'rest'; S1 = lambda c, w: math.exp(-((((t - c + 0.5) % 1.0) - 0.5) / w) ** 2)
        if name in ('walk', 'trot'):
            b = g['bob'] * size * M['bob']; loc = np.array([0.006 * size * math.sin(ph - 0.4) * (name == 'walk'), 0.0, b * math.cos(2 * ph + (0.8 if name == 'walk' else -2.3)) - (0.012 if name == 'walk' else 0.030) * size])
            Q['hips'] = qmul(qmul(pitch(0.010 * math.sin(2 * ph)), roll_(g['roll'] * math.sin(ph - 0.2))), side(g['yaw'] * math.sin(ph))); Q['spine'] = qmul(side(-0.9 * g['yaw'] * math.sin(ph)), roll_(-0.4 * g['roll'] * math.sin(ph)))
            Q['chest'] = qmul(qmul(pitch(0.010 * math.sin(2 * ph + 0.9)), side(-0.8 * g['yaw'] * math.sin(ph))), roll_(-0.7 * g['roll'] * math.sin(ph + 0.4))); nod = M['nod'] * math.sin(2 * ph - 0.6) * (1.0 if name == 'walk' else 0.45)
            fw = 0.10 if name == 'walk' and not paw else 0.0; Q['neck1'] = qmul(pitch(nod + fw), side(-0.015 * math.sin(ph))); Q['neck2'] = pitch(nod * 0.3); Q['head'] = pitch(-nod * 0.8 - fw * 0.8); ear = [0.05 * math.sin(2 * ph)] * 2; tail = name
        elif name == 'run':
            A = 0.085; hp = A * math.sin(2 * math.pi * (t - 0.37)); fx = math.cos(2 * math.pi * (t - 0.88)); fl = 0.095 * fx + 0.02
            loc = np.array([0, 0.0, size * (g['bob'] * math.cos(2 * math.pi * (t - 0.90)) - 0.050)]); Q['hips'] = pitch(hp - fl * 0.9); Q['spine'] = pitch(fl * 0.9); Q['chest'] = pitch(fl * 0.8)
            nk = -(hp + fl * 0.8) * 0.75; lowr = 0.30 if not paw else 0.20; Q['neck1'] = pitch(nk * 0.6 + lowr + 0.05 * math.sin(ph)); Q['neck2'] = pitch(nk * 0.4 + 0.05); Q['head'] = pitch(-lowr * 0.85 + nk * 0.1); ear = [-0.55 + 0.05 * math.sin(ph)] * 2; tail = 'run'
        elif name == 'idle':
            sh = math.sin(ph); br = math.sin(5 * ph); loc = np.array([0.012 * size * sh, 0, 0.0015 * size * br]); Q['hips'] = roll_(0.014 * sh); Q['spine'] = pitch(0.005 * br); Q['chest'] = qmul(pitch(0.007 * math.sin(5 * ph + 0.5)), roll_(-0.010 * sh))
            lk = 0.50 * (smooth01((t - 0.10) / 0.05) - smooth01((t - 0.40) / 0.06)) - 0.42 * (smooth01((t - 0.58) / 0.05) - smooth01((t - 0.86) / 0.07))        # quick looks, held
            dn = smooth01((t - 0.44) / 0.06) - smooth01((t - 0.54) / 0.05); Q['neck1'] = qmul(side(lk * 0.45), pitch(0.10 * dn + 0.012 * br)); Q['neck2'] = qmul(side(lk * 0.35), pitch(0.05 * dn)); Q['head'] = qmul(qmul(side(lk * 0.35), pitch(-0.03 + 0.08 * dn)), roll_(0.05 * lk))
            ear = [0.5 * (S1(0.30, 0.012) + S1(0.335, 0.012) + S1(0.80, 0.015)), 0.5 * (S1(0.22, 0.014) + S1(0.70, 0.012) + S1(0.735, 0.012))]; swiv = [0.35 * math.sin(ph + 0.4) * smooth01(math.sin(2 * ph + 1) + 0.4), 0.35 * math.sin(ph + 2.2) * smooth01(math.sin(2 * ph) + 0.4)]
        elif feed:
            sw = math.sin(ph); br = math.sin(4 * ph); loc = np.array([0.006 * size * sw, 0, -0.006 * size]); Q['hips'] = roll_(0.010 * sw); Q['chest'] = pitch(chest); a1, a2, a3 = down
            tug = 0.055 * max(0.0, math.sin(ph * (9 if name == 'graze' else 13))) ** 3; up = (smooth01((t - 0.80) / 0.05) - smooth01((t - 0.94) / 0.05)) * (0.0 if name == 'sniff' else 0.55 if aid.startswith('chital') else 0.0)       # deer look up between bites
            q = 1 - up; Q['neck1'] = qmul(side(0.09 * sw * q), pitch((a1 - tug) * q)); Q['neck2'] = qmul(side((0.05 if name == 'graze' else 0.16) * math.sin(ph if name == 'graze' else 2 * ph)), pitch(a2 * q)); Q['head'] = qmul(pitch((a3 + tug * 1.5) * q + 0.02 * up * math.sin(16 * ph)), side(0.03 * math.sin(12 * ph) * (name == 'graze')))
            ear = [0.4 * (S1(0.3, 0.015) + S1(0.86, 0.015)), 0.4 * (S1(0.55, 0.015) + S1(0.88, 0.015))]
        elif name == 'howl':
            u = smooth01((t - 0.04) / 0.14) * (1 - smooth01((t - 0.80) / 0.17)); w = u * math.sin(2 * math.pi * 6 * t); Q['chest'] = pitch(-0.10 * u); loc = np.array([0, 0.010 * size * u, -0.010 * size * u]); Q['hips'] = pitch(-0.05 * u)
            Q['neck1'] = pitch(-0.42 * u + 0.015 * w); Q['neck2'] = pitch(-0.35 * u + 0.012 * w); Q['head'] = pitch(-0.38 * u + 0.03 * w); ear = [-0.45 * u] * 2; tail = 'howl'
        for q, s in enumerate('LR'): sg = 1 if s == 'L' else -1; Q['ear.' + s] = qmul(about(sk, 'ear.' + s, (0, 0, 1), sg * swiv[q]), about(sk, 'ear.' + s, (1, 0, 0), -ear[q] * M['ears'] * 1.4))
        tb = [b for b in ('tail1', 'tail2', 'tail3', 'tail4', 'tail5') if b in sk.parent]
        for j, b in enumerate(tb):
            st = M['tail']; a = s_ = 0.0
            if st == 'deer':                                                      # flicks at rest, the white flag up in flight
                a = {'run': (1.35, 0.35, 0.20), 'trot': (0.35, 0.10, 0.05)}.get(name, (0.0, 0.0, 0.0))[min(j, 2)]; s_ = (0.45 * (S1(0.2, 0.02) - S1(0.235, 0.02) + S1(0.27, 0.02) + S1(0.62, 0.02) - S1(0.655, 0.02)) if name in ('idle', 'graze') else 0.07 * math.sin(ph - 0.5 * j)) * (0.6 + 0.3 * j)
            elif st == 'brush':
                a = {'run': 0.62, 'trot': 0.22, 'walk': 0.05, 'howl': -0.05}.get(name, 0.0) * (1.0 if j == 0 else 0.35 if j < 3 else 0.05) + 0.05 * math.sin((2 if name != 'run' else 1) * ph - 0.7 * j) * (name in BEAST_GAIT); s_ = 0.10 * math.sin(ph * (1 if name in BEAST_GAIT else 2) - 0.6 * j) * (0.4 + 0.25 * j)
            else:
                sw = S1(0.32, 0.05) + 0.8 * S1(0.44, 0.04); s_ = (0.12 * math.sin(ph - 0.5 * j) if name in BEAST_GAIT else 0.06 * math.sin(2 * ph - 0.5 * j) + 0.6 * sw * math.sin(10 * ph - 0.7 * j)) * (0.5 + 0.35 * j); a = 0.12 * (name == 'trot') * (j == 0)
            Q[b] = qmul(pitch(a), side(s_))
        Lc['hips'] = tuple(sk.rest['hips'][:3, :3].T @ loc); W = sk.world(Q, Lc)
        for leg in ('front', 'hind'):
            for s in 'LR':
                names = tuple((b + '.' + s) if b else None for b in LEGS[leg]); p = (t - g['off'][leg + '.' + s]) % 1.0 if 'off' in g else None; duty = g.get('dutyf' if leg == 'front' else 'dutyh', 1)
                sh = 0.0 if not feed or name == 'sniff' else (0.10 if (leg, s) == ('front', 'L') else -0.05 if (leg, s) == ('front', 'R') else 0.03 if s == 'R' else -0.03) * size
                limb(sk, Q, W, rest, names, p, g, v * T * duty, leg == 'front', Lc, shift=sh)
        out.append((Q, Lc))
    return out, name not in ONCE, v

def antler_material(D):
    m = bpy.data.materials.new('antler'); m.use_nodes = True; K = NodeKit(m); s = D['scale']; A = D['antlers'][0]['pts']; z0, z1 = A[0][2], A[-1][2]; st = K.noise((90.0 / s, 90.0 / s, 14.0 / s), 4)
    c = K.mix(K.rng(st, 0.35, 0.65), (0.105, 0.060, 0.032), (0.265, 0.180, 0.110)); c = K.mix(K.rng(K.Z, z1 - 0.13 * s, z1), c, (0.50, 0.42, 0.31)); K.L.new(c, K.pr.inputs['Base Color']); K.pr.inputs['Roughness'].default_value = 0.6
    bp = K.n('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.8; bp.inputs['Distance'].default_value = 0.003; K.L.new(st, bp.inputs['Height']); K.L.new(bp.outputs[0], K.pr.inputs['Normal']); return m
WILD_MATS['antler'] = antler_material
WILD.update(chital=chital_tab, chital_doe=chital_tab, jackal=jackal_tab, mongoose=mongoose_tab, donkey=donkey_tab)

# ---------------------------------------------------------------- the birds: Indian vulture and house crow
# A bird has its wings twice: folded on the flanks (bones fold.L / fold.R) and open (wing1-3.L / .R).  A clip shows one
# pair by scaling the other down to nothing at the shoulder; the file's rest pose stands with folded wings.
def vulture_tab(aid):
    """The Indian vulture: 0.9 m from bill to tail, 2.4 m across the wings; a hunched pale buff body, a long bare dark
    neck out of a white ruff, a deep hooked bill, dark broad flight feathers with open 'fingers', dark feet."""
    t = Tab(1.0); D = t.D; A = math.radians(40)
    D['torso'] = t.rows([(-0.230, 0.350, 0.292, 0.036, 0.9, 0.9, 0.5), (-0.190, 0.412, 0.270, 0.076, 0.9, 0.9, 0.5), (-0.110, 0.488, 0.262, 0.112, 0.9, 0.9, 0.48), (-0.020, 0.548, 0.272, 0.134, 0.9, 0.9, 0.46),
                         (0.065, 0.590, 0.306, 0.130, 0.88, 0.9, 0.48), (0.125, 0.600, 0.358, 0.106, 0.85, 0.9, 0.5), (0.170, 0.582, 0.420, 0.074, 0.85, 0.9, 0.5), (0.195, 0.545, 0.470, 0.034, 0.85, 0.9, 0.5)], 4)
    D['neck'] = t.rows([(0.125, 0.520, 0.060, 0.062, 0.062, 0.9, 0.9), (0.188, 0.566, 0.040, 0.041, 0.043, 0.9, 0.9), (0.232, 0.622, 0.0295, 0.030, 0.032, 0.9, 0.9), (0.248, 0.680, 0.0265, 0.026, 0.028, 0.9, 0.9), (0.256, 0.728, 0.0250, 0.014, 0.025, 0.9, 0.9)], 5)
    t.head((0.254, 0.742), 14, 0.082, [(-0.008, 0.021, 0.018, 0.022, 0.9, 0.9), (0.020, 0.029, 0.0265, 0.028, 0.88, 0.85), (0.048, 0.027, 0.0235, 0.025, 0.86, 0.8), (0.070, 0.0195, 0.0205, 0.0190, 0.85, 0.8), (0.082, 0.0140, 0.0170, 0.0150, 0.85, 0.8)])
    D['leg'] = dict(x=0.066, pts=t.rows([(-0.010, 0.385), (0.062, 0.272), (-0.030, 0.128), (0.004, 0.022)], 2),
                    flesh=t.rows([(-0.010, 0.370, 0.056, 0.074, 0.074), (0.030, 0.310, 0.052, 0.060, 0.064), (0.030, 0.240, 0.036, 0.037, 0.044), (-0.004, 0.176, 0.024, 0.024, 0.026), (-0.030, 0.128, 0.0165, 0.0165, 0.0175), (-0.014, 0.076, 0.0120, 0.0125, 0.0125), (0.004, 0.026, 0.0140, 0.0140, 0.0140)], 5))
    t.ell((0.0, 0.155, 0.548), (0.082, 0.058, 0.066), 40, mirror=False); t.ell((0.0, 0.110, 0.440), (0.100, 0.085, 0.120), 15, mirror=False)
    t.hbump(0.040, 0.026, 0.022, 0.014, 0.0035); t.line([t.hp(0.060, -0.014, 0.020), t.hp(0.034, -0.012, 0.029)], 0.0030, -0.0025); t.folds((0.0, 0.235, 0.640), (0.05, 0.05, 0.12), (0.0, 0.25, 1.0), 0.013, 0.0012)
    D['eyes'] = dict(c=t.hp(0.040, 0.010, 0.026), r=0.0085, out=(1.0, 0.35, 0.0), open=(50, 36), iris=(0.060, 0.028, 0.012), q=0.6, sink=0.55); D['muzzle'] = t.hp(0.140, -0.024)[1:]
    D['bird'] = dict(tilt=A, size=0.75, hip=(0.0, 0.0, 0.415), rump=(0.0, -0.200, 0.325), chest=(0.0, 0.130, 0.530), tail=[(-0.200, 0.330), (-0.390, 0.190)], tailn=6, tailw=0.034, tailfan=0.30, toe=0.085, toer=0.0088, claw=0.022,
                     bill=dict(s=0.074, L=0.068, h=(0.0165, 0.0170), w=0.0125, hook=0.019, cere=0.32), bill_col=(0.155, 0.125, 0.085), foot_col=(0.085, 0.078, 0.072),
                     wing=dict(at=(0.086, 0.115, 0.520), L=(0.25, 0.32, 0.17), chord=0.43, prim=0.46, np=8, ns=13, finger=True, thick=0.030), fold=dict(c=(0.104, -0.036, 0.430), r=(0.034, 0.215, 0.096), prim=0.33),
                     ruff=dict(at=0.36, n=15, L=0.070, w=0.026, out=0.60))
    D['coat'] = dict(base=(0.375, 0.270, 0.170), rough=0.82, hair=0.0, bump=0.55, dust=(0.0, 0.0), belly_z=0.2, feathers=dict(scale=(52.0, 33.0, 52.0), dark=(0.170, 0.110, 0.062), edge=(0.520, 0.410, 0.280), shaft=(0.14, 0.09, 0.05), under=0.17, pencil=0.0, line=0.16, fringe=0.34))
    skin = (0.060, 0.046, 0.040); D['coat']['bare'] = ('max', t.m_ell((0.0, 0.250, 0.660), (0.055, 0.060, 0.100), 0.3), t.m_ell(t.hp(0.045, 0.0), (0.050, 0.080, 0.050), 0.3), t.m_below(0.150, 0.180))
    t.paint(t.m_ell((0.0, 0.120, 0.420), (0.13, 0.10, 0.16), 0.9), (0.300, 0.200, 0.115), 0.7); t.paint(t.m_ell((0.0, 0.0, 0.265), (0.14, 0.12, 0.10), 0.7), (0.60, 0.53, 0.43), 0.75)
    t.paint(t.m_ell((0.0, 0.158, 0.555), (0.085, 0.062, 0.062), 0.6), (0.72, 0.66, 0.56), 0.9); t.paint(t.m_ell((0.0, 0.250, 0.665), (0.055, 0.060, 0.105), 0.35), skin, 1.0); t.paint(t.m_ell(t.hp(0.040, 0.0), (0.060, 0.090, 0.055), 0.3), skin, 1.0)
    t.paint(('mul', t.m_ell(t.hp(0.0, 0.010), (0.040, 0.050, 0.060), 0.7), t.m_noise(120.0, 0.45, 0.6)), (0.42, 0.36, 0.28), 0.55); t.paint(t.m_below(0.158, 0.182), (0.085, 0.078, 0.072), 1.0); t.rough(t.m_ell((0.0, 0.250, 0.68), (0.06, 0.09, 0.12), 0.3), 0.55)
    t.paint(('mul', t.m_side(0.56, 0.72)), (0.16, 0.105, 0.065), 0.7)
    D['feather_kinds'] = [(0.86, 0.50, 0.60, (0.66, 0.60, 0.50), (0.78, 0.73, 0.64), (0.55, 0.48, 0.38), 0.0, (0, 0, 0)), (0.62, 0.62, 3.0, (0.028, 0.021, 0.017), (0.050, 0.037, 0.028), (0.055, 0.042, 0.032), 0.20, (0.018, 0.014, 0.011)),
                          (0.82, 0.70, 3.0, (0.060, 0.042, 0.029), (0.150, 0.108, 0.072), (0.085, 0.062, 0.044), 0.22, (0.034, 0.024, 0.017)), (0.80, 0.55, 2.0, (0.250, 0.170, 0.100), (0.50, 0.39, 0.265), (0.13, 0.085, 0.05), 0.20, (0.14, 0.09, 0.05))]
    D['moves'] = dict(look=0.45, looks=((0.08, 0.30, 0.9), (0.42, 0.60, -0.8), (0.70, 0.88, 0.35)), idle=9.0, peckT=4.0, peck=0.62, drop=0.055, bob=0.05, flap=0.62, up=0.16, glide=0.12, roost=0.0)
    return _bird(t)

def crow_tab(aid):
    """The house crow: 0.44 m from bill to tail, 0.85 m across the wings; slim, black with a blue gloss, the neck and
    breast ash grey, a strong arched bill, quick on long feet."""
    t = Tab(1.0); D = t.D; A = math.radians(24)
    D['torso'] = t.rows([(-0.104, 0.146, 0.122, 0.013, 0.9, 0.9, 0.5), (-0.082, 0.166, 0.108, 0.030, 0.9, 0.9, 0.5), (-0.040, 0.187, 0.099, 0.043, 0.9, 0.9, 0.48), (0.004, 0.202, 0.101, 0.0480, 0.9, 0.9, 0.46),
                         (0.042, 0.212, 0.120, 0.0430, 0.88, 0.9, 0.48), (0.072, 0.211, 0.146, 0.0330, 0.85, 0.9, 0.5), (0.090, 0.202, 0.168, 0.0180, 0.85, 0.9, 0.5)], 4)
    D['neck'] = t.rows([(0.050, 0.180, 0.0370, 0.036, 0.036, 0.9, 0.9), (0.076, 0.205, 0.0300, 0.030, 0.031, 0.9, 0.9), (0.092, 0.228, 0.0245, 0.020, 0.026, 0.9, 0.9), (0.101, 0.243, 0.0205, 0.011, 0.021, 0.9, 0.9)], 5)
    t.head((0.098, 0.245), 10, 0.050, [(-0.010, 0.0150, 0.0140, 0.0150, 0.9, 0.9), (0.006, 0.0200, 0.0185, 0.0190, 0.9, 0.85), (0.024, 0.0195, 0.0180, 0.0180, 0.88, 0.8), (0.040, 0.0135, 0.0130, 0.0130, 0.85, 0.8), (0.050, 0.0085, 0.0095, 0.0090, 0.85, 0.8)])
    D['leg'] = dict(x=0.0235, pts=t.rows([(0.004, 0.146), (0.030, 0.104), (-0.010, 0.056), (0.008, 0.0075)], 2),
                    flesh=t.rows([(0.004, 0.140, 0.0190, 0.025, 0.026), (0.018, 0.118, 0.0165, 0.0195, 0.0215), (0.018, 0.092, 0.0115, 0.0120, 0.0145), (0.002, 0.070, 0.0065, 0.0068, 0.0076), (-0.010, 0.056, 0.0042, 0.0042, 0.0046), (-0.001, 0.032, 0.0032, 0.0034, 0.0034), (0.008, 0.009, 0.0038, 0.0038, 0.0038)], 5))
    t.ell((0.0, 0.056, 0.172), (0.035, 0.034, 0.040), 20, mirror=False); t.hbump(0.034, 0.012, 0.0, 0.010, 0.0012)
    D['eyes'] = dict(c=t.hp(0.026, 0.0035, 0.0185), r=0.0044, out=(1.0, 0.30, 0.05), open=(52, 44), iris=(0.010, 0.007, 0.006), q=0.6, sink=0.55); D['muzzle'] = t.hp(0.094, -0.010)[1:]
    D['bird'] = dict(tilt=A, size=0.27, hip=(0.0, 0.0, 0.158), rump=(0.0, -0.092, 0.137), chest=(0.0, 0.062, 0.185), tail=[(-0.090, 0.140), (-0.242, 0.078)], tailn=6, tailw=0.0145, tailfan=0.26, toe=0.036, toer=0.0031, claw=0.011,
                     bill=dict(s=0.044, L=0.050, h=(0.0088, 0.0074), w=0.0062, hook=0.0050, cere=0.0), bill_col=(0.012, 0.012, 0.014), foot_col=(0.014, 0.013, 0.014),
                     wing=dict(at=(0.031, 0.052, 0.190), L=(0.070, 0.090, 0.060), chord=0.150, prim=0.182, np=7, ns=10, finger=False, thick=0.010), fold=dict(c=(0.0375, -0.016, 0.1655), r=(0.0120, 0.080, 0.033), prim=0.150))
    D['coat'] = dict(base=(0.0065, 0.0070, 0.0095), rough=0.50, hair=0.0, bump=0.35, dust=(0.0, 0.0), belly_z=0.05, feathers=dict(scale=(95.0, 58.0, 95.0), dark=(0.004, 0.004, 0.006), edge=(0.022, 0.024, 0.034), shaft=(0.006, 0.006, 0.008), under=0.22, pencil=0.0, line=0.1, fringe=0.35))
    grey = (0.270, 0.252, 0.235)
    t.paint(('mul', t.m_ell((0.0, 0.070, 0.205), (0.052, 0.055, 0.062), 0.75), ('inv', t.m_ell(t.hp(0.022, 0.004), (0.030, 0.034, 0.024), 0.45))), grey, 0.95); t.paint(t.m_ell((0.0, 0.055, 0.150), (0.050, 0.055, 0.045), 0.9), (0.130, 0.120, 0.113), 0.8)
    t.paint(t.m_ell(t.hp(0.034, -0.020), (0.022, 0.024, 0.014), 0.7), (0.012, 0.012, 0.015), 0.9); t.paint(t.m_below(0.060, 0.072), (0.014, 0.013, 0.014), 1.0)
    k1, k2, k3 = (0.0085, 0.0090, 0.0120), (0.0170, 0.0185, 0.0270), (0.004, 0.004, 0.005)
    D['feather_kinds'] = [(0.80, 0.50, 0.8, grey, grey, grey, 0.0, k3), (0.66, 0.66, 2.6, k1, k2, k3, 0.2, k3), (0.84, 0.72, 2.8, k1, k2, k3, 0.2, k3), (0.80, 0.55, 2.0, k1, k2, k3, 0.2, k3)]
    D['moves'] = dict(look=0.60, looks=((0.05, 0.16, 1.0), (0.17, 0.30, -0.5), (0.36, 0.50, 0.7), (0.52, 0.58, -0.9), (0.66, 0.84, -0.3)), idle=6.0, peckT=2.4, peck=0.75, drop=0.012, bob=0.10, flap=0.80, up=0.08, glide=0.20, roost=0.0)
    return _bird(t)

def _bird(t):
    t.D['wild'] = dict(bones=wing_bird_bones, pieces=wing_bird_pieces, cards=wing_bird_cards, frames=wing_bird_frames, atlas=lambda name, D: feather_atlas(name, kinds=[plain_feather(*k) for k in D['feather_kinds']]), cards_all=True, smooth=5, even=4,
                       gates={'tail_fan.L': lambda P: np.ones(len(P), bool), 'tail_fan.R': lambda P: np.ones(len(P), bool)}, hidden=('wing1.L', 'wing1.R'), box_without=('wing', ))
    return t

def plain_feather(wide, shoulder, sharp, base, edge, shaft, pen, pcol):
    return (lambda t: wide * np.clip(3.2 * t, 0, 1) ** 0.6 * np.sqrt(np.clip(1 - (((t - shoulder) / (1 - shoulder)).clip(0, None)) ** max(sharp, 1.2), 0, 1)), base, edge, shaft, pen, pcol)

def bird_axes(D):
    """Forward along the back, and out of the back, for the standing bird (Blender frame)."""
    a = D['bird']['tilt']; return np.array([0.0, -math.cos(a), math.sin(a)]), np.array([0.0, math.sin(a), math.cos(a)])

def wing_joints(D, sx):
    w = D['bird']['wing']; fwd, nrm = bird_axes(D); x, f, z = w['at']; L = w['L']; T = sum(L); p = Bv((sx * x, f, z)); out = [p]
    for l, q in zip(L, (-0.045, 0.085, -0.03)): p = p + X3 * sx * l + fwd * q * T; out.append(p)
    return out

def wing_weight(D, sx):
    J = [abs(p[0]) for p in wing_joints(D, sx)]; s = 'L' if sx > 0 else 'R'; w1, w2 = 0.12 * (J[3] - J[0]), 0.09 * (J[3] - J[0])
    def f(x):
        a = smooth01((abs(x) - J[1] + w1) / (2 * w1)); b = smooth01((abs(x) - J[2] + w2) / (2 * w2)); return [('wing%d.%s' % (i, s), float(v)) for i, v in ((1, 1 - a), (2, a * (1 - b)), (3, a * b)) if v > 0.001]
    return f

def wing_bird_bones(D):
    b = D['bird']; n = D['neck']; O = D['head']['O']; L = D['leg']; p = L['pts']; hip = Bv(b['hip']); ch = Bv(b['chest']); tl = b['tail']; fwd, nrm = bird_axes(D)
    N = [B(0, r[0], r[1]) for r in n]; bones = [('root', (0, 0, 0), (0, -0.25 * b['size'], 0), None, False), ('hips', tuple(hip), tuple(Bv(b['rump'])), 'root', True), ('spine', tuple(hip), tuple(ch), 'hips', True)]
    m = N[0]; seq = [m, N[1], N[-2] if len(N) > 4 else N[2], B(0, O[0], O[1])]; bones += [('neck%d' % (i + 1), seq[i], seq[i + 1], 'spine' if i == 0 else 'neck%d' % i, True) for i in range(3)]
    bones += [('head', B(0, O[0], O[1]), B(0, *D['muzzle']), 'neck3', True), ('tail1', B(0, *tl[0]), B(0, *tl[1]), 'hips', True)]
    for sx, s in ((1, 'L'), (-1, 'R')):
        x = sx * L['x']; J = wing_joints(D, sx); t0, t1 = Bv((sx * 0.012 * b['size'], *tl[0])), Bv((sx * 0.05 * b['size'], *tl[1]))
        bones += [('tail_fan.' + s, tuple(t0), tuple(t1), 'tail1', True), ('fold.' + s, tuple(J[0]), tuple(J[0] - fwd * 0.3 * b['size']), 'spine', True)] + [('wing%d.%s' % (i + 1, s), tuple(J[i]), tuple(J[i + 1]), 'spine' if i == 0 else 'wing%d.%s' % (i, s), True) for i in range(3)]
        bones += [('thigh.' + s, B(x, *p[0]), B(x, *p[1]), 'hips', True), ('shin.' + s, B(x, *p[1]), B(x, *p[2]), 'thigh.' + s, True), ('shank.' + s, B(x, *p[2]), B(x, *p[3]), 'shin.' + s, True), ('toes.' + s, B(x, *p[3]), B(x, p[3][0] + b['toe'] * 0.75, 0.0), 'shank.' + s, True)]
    return bones

def wing_line(D, sx):
    """The open wing's front edge and the depth of its covert part at u = 0 (shoulder) .. 1 (hand's end)."""
    w = D['bird']['wing']; fwd, nrm = bird_axes(D); J = wing_joints(D, sx); C = w['chord']; X = np.array([0.0, *np.cumsum(w['L'])]) / sum(w['L'])
    P = lambda u: np.array([np.interp(u, X, [j[k] for j in J]) for k in range(3)]); cv = lambda u: C * float(np.interp(u, (0, 0.25, 0.6, 0.85, 1.0), (0.62, 0.56, 0.47, 0.33, 0.13)))
    return P, cv, fwd, nrm

def wing_bird_pieces(aid, D, lo):
    b = D['bird']; w = b['wing']; out = []; O, ax, nr = head_frame(D['head']); hpB = lambda sa, ta, x=0.0: Bv((x, *(O + ax * sa + nr * ta))); bl = b['bill']; st = []
    for i in range(7):                                                           # the bill: deep, arched, the tip hooked down
        u = i / 6; sa = bl['s'] + bl['L'] * (u - 0.35 * bl['hook'] / bl['L'] * u ** 4); ta = -0.004 * D['head']['L'] / 0.05 * u - bl['hook'] * u ** 3; d = unit(Bv((0, *(ax - nr * 1.6 * bl['hook'] / bl['L'] * u * u)))); q = (1 - u ** 1.9) ** 0.85
        st.append((hpB(sa, ta), X3, unit(np.cross(d, X3)), bl['w'] * (1 - u) ** 0.75 + 0.0005, bl['h'][0] * q + 0.0006, bl['h'][1] * q * (1 - 0.35 * u) + 0.0006, 0.85, 0.85, 0.8))
    out.append(('beak',) + loft(st, 10) + ('bill', 'head'))
    for sx, sd in ((1, 'L'), (-1, 'R')):
        ball, lid = eye_meshes(D['eyes'], sx); out.append(('eye_' + sd,) + ball + ('eye', 'head')); out.append(('lid_' + sd,) + lid + ('coat', 'head'))
        f, z = D['leg']['pts'][-1]; x = sx * D['leg']['x']; base = Bv((x, f, z * 0.7)); V, F = [], []; tr = b['toer']
        for a, q in ((-0.50, 0.88), (0.0, 1.0), (0.42, 0.84), (math.pi, 0.62)):       # three toes forward, one back, each with a curved claw
            dr = np.array([math.sin(a) * sx, -math.cos(a), 0.0]); Lt = b['toe'] * q; pts = [base, base + dr * Lt * 0.35 + Z3 * (tr * 1.35 - base[2] + tr * 0.4), np.array([0, 0, tr * 0.95]) + (base + dr * Lt * 0.8) * np.array([1, 1, 0]), np.array([0, 0, tr * 0.9]) + (base + dr * Lt) * np.array([1, 1, 0]), np.array([0, 0, tr * 0.25]) + (base + dr * (Lt + b['claw'])) * np.array([1, 1, 0])]
            v_, f_ = tube_mesh(pts, [tr * 1.25, tr * 1.1, tr, tr * 0.75, tr * 0.12], 5, 1); o = len(V); V += v_; F += [tuple(i + o for i in g) for g in f_]
        out.append(('toes_' + sd, V, F, 'foot', 'toes.' + sd))
        fo = b['fold']; out.append(('fold_' + sd,) + fold_shell(D, sx) + ('coat', 'fold.' + sd))
        P, cv, fwd, nrm = wing_line(D, sx); nu, nv = 9, 4; G = np.zeros((nv + 1, nu + 1, 3)); th = []
        for i in range(nu + 1):
            u = i / nu * 1.02 - 0.10 * (1 - i / nu); base = P(max(u, 0.0)) + X3 * sx * min(u, 0.0) * sum(w['L']); c = cv(max(u, 0.0)); T = w['thick'] * (1.15 - 0.75 * max(u, 0.0)); th.append(T)
            for j in range(nv + 1): v = j / nv; G[j, i] = base - fwd * (c * v - T * 0.4) + nrm * (0.16 * c * math.sin(math.pi * v ** 0.75) - 0.02 * c)
        wt = wing_weight(D, sx); out.append(('wing_' + sd,) + wing_sheet(G, th) + ('coat', lambda Q, wt=wt: [wt(p[0]) for p in Q]))
    return out

def wing_sheet(G, th):
    """A thin wing part: round and thick at the front edge, sharp behind."""
    nv, nu = G.shape[0] - 1, G.shape[1] - 1; V = []; F = []; nr = np.zeros_like(G)
    for j in range(nv + 1):
        for i in range(nu + 1): a = G[min(j + 1, nv), i] - G[max(j - 1, 0), i]; b_ = G[j, min(i + 1, nu)] - G[j, max(i - 1, 0)]; n = np.cross(a, b_); nr[j, i] = unit(n if n[2] > 0 else -n)
    for sg in (1, -1):
        for j in range(nv + 1):
            for i in range(nu + 1): v = j / nv; V.append(G[j, i] + sg * nr[j, i] * th[i] * (0.10 + 0.40 * math.sin(math.pi * min(1.0, 0.18 + 0.82 * v)) * (1 - 0.6 * v) * 1.6))
    N = (nu + 1) * (nv + 1); at = lambda s, j, i: s * N + j * (nu + 1) + i
    for j in range(nv):
        for i in range(nu): F += [(at(0, j, i), at(0, j, i + 1), at(0, j + 1, i + 1), at(0, j + 1, i)), (at(1, j, i), at(1, j + 1, i), at(1, j + 1, i + 1), at(1, j, i + 1))]
    for i in range(nu): F += [(at(0, 0, i), at(1, 0, i), at(1, 0, i + 1), at(0, 0, i + 1)), (at(0, nv, i), at(0, nv, i + 1), at(1, nv, i + 1), at(1, nv, i))]
    for j in range(nv): F += [(at(0, j, 0), at(0, j + 1, 0), at(1, j + 1, 0), at(1, j, 0)), (at(0, j, nu), at(1, j, nu), at(1, j + 1, nu), at(0, j + 1, nu))]
    return V, F

def fold_shell(D, sx):
    """The folded wing's body: a long leaf on the flank, blunt at the shoulder, narrowing over the rump."""
    fo = D['bird']['fold']; fwd, nrm = bird_axes(D); c = Bv((sx * fo['c'][0], fo['c'][1], fo['c'][2])); rx, rl, rh = fo['r']; st = []
    for i in range(9):
        v = i / 8; s = 1 - 2 * v; q = math.sin(math.pi * (0.06 + 0.88 * v ** 0.80)) ** 0.62 * (1 - 0.45 * v * v); p = c + fwd * s * rl + nrm * (0.10 * rh - 0.35 * rh * v * v + 0.30 * rh * v) - X3 * sx * rx * (0.55 * (2 * v - 0.8) ** 2)
        st.append((p, X3, nrm, rx * q, rh * q, rh * q, 0.9, 0.9, 0.9))
    return loft(st, 12)

def wing_bird_cards(aid, D):
    b = D['bird']; w = b['wing']; rng = np.random.default_rng(9); out = []; fwd, nrm = bird_axes(D); size = b['size']
    for sx, sd in ((1, 'L'), (-1, 'R')):
        P, cv, _, _ = wing_line(D, sx); wt = wing_weight(D, sx); X = np.cumsum(w['L']) / sum(w['L']); T = sum(w['L']); C = w['chord']; ns, np_ = w['ns'], w['np']; lift = 0.0009 * size / 0.27
        for k in range(ns):                                                      # secondaries: from the body to the wrist
            u = -0.02 + (X[1] + 0.02) * (k + 0.5) / ns; r = P(max(u, 0)) - fwd * cv(max(u, 0)) * 0.66 + nrm * (0.02 * C + lift * (k % 2)); L = C * (0.60 - 0.10 * abs(2 * u - 0.7)) ; d = unit(-fwd + X3 * sx * (0.02 + 0.16 * u))
            pts = [r + d * L * v - nrm * 0.075 * L * v * v for v in np.linspace(0, 1, 3)]; out.append(card(pts, [unit(X3 * sx + fwd * 0.10 * u + nrm * 0.10)] * 3, [T * X[1] / ns * 0.88] * 3, 2, FEATHER_COLS) + (wt(P(max(u, 0))[0]),))
        for k in range(np_):                                                     # primaries: fanned out from the hand
            q = (k + 0.5) / np_; u = X[1] + (1 - X[1]) * (0.04 + 0.94 * q); a = math.radians(14 + (66 if w['finger'] else 62) * q ** 1.05); d = unit(-fwd * math.cos(a) + X3 * sx * math.sin(a)); L = w['prim'] * ((0.74 + 0.30 * math.sin(math.pi * (0.10 + 0.72 * q))) if w['finger'] else (0.72 + 0.32 * math.sin(math.pi * (0.12 + 0.56 * q))))
            r = P(u) - fwd * cv(u) * (0.62 - 0.35 * q) + nrm * (0.012 * C + lift * (k % 2)); acr = unit(np.cross(d, nrm)); acr = acr * (1 if acr @ X3 * sx > 0 else -1)
            hw = w['prim'] * (0.092 if w['finger'] else 0.110); curl = (0.10 if w['finger'] else 0.0) * q
            pts = [r + d * L * v + nrm * L * (curl * v * v - 0.03 * v) for v in np.linspace(0, 1, 4)]; out.append(card(pts, [unit(acr + nrm * 0.10)] * 4, [hw * 1.1, hw * 1.15, hw * 0.80, hw * 0.62] if w['finger'] else [hw * 0.9, hw, hw, hw * 0.85], 1, FEATHER_COLS) + ([('wing3.' + sd, 1.0)],))
        for row, (vv, ln, n_) in enumerate(((0.95, 0.25, 9),)):                   # greater coverts over the roots of the flight feathers
            for k in range(n_):
                u = 0.03 + 0.86 * (k + 0.5) / n_; r = P(u) - fwd * cv(u) * 0.70 + nrm * (0.13 * cv(u) + 0.10 * w['thick']); L = C * ln * (1.1 - 0.4 * u); d = unit(-fwd + X3 * sx * (0.05 + 0.30 * u ** 2) - nrm * 0.30)
                out.append(card([r + d * L * v for v in (0, 0.5, 1)], [unit(X3 * sx + nrm * 0.12)] * 3, [T * 0.86 / n_ * 0.78] * 3, 3, FEATHER_COLS) + (wt(r[0]),))
        fo = b['fold']; c = Bv((sx * fo['c'][0], fo['c'][1], fo['c'][2])); rx, rl, rh = fo['r']; tag = [('fold.' + sd, 1.0)]
        for k in range(5):                                                       # folded: the long primaries towards the tail, the secondaries over them
            r = c - fwd * rl * (0.30 + 0.09 * k) + nrm * rh * (-0.42 + 0.10 * k) + X3 * sx * rx * (0.50 - 0.05 * k); d = unit(-fwd * 1.0 + nrm * 0.05 - X3 * sx * 0.10); L = fo['prim'] * (1 - 0.10 * k)
            out.append(card([r + d * L * v + X3 * sx * rx * 0.25 * math.sin(math.pi * v) for v in np.linspace(0, 1, 3)], [unit(nrm + X3 * sx * 0.25)] * 3, [rh * 0.26, rh * 0.27, rh * 0.22], 1, FEATHER_COLS) + (tag,))
        for k in range(5):
            r = c - fwd * rl * (0.02 + 0.13 * k) + nrm * rh * (-0.48 + 0.24 * k) + X3 * sx * rx * (0.98 - 0.13 * abs(k - 1.2)); d = unit(-fwd + nrm * (0.10 - 0.06 * k) - X3 * sx * (0.10 + 0.02 * k)); L = rl * (1.02 - 0.03 * k)
            out.append(card([r + d * L * v + X3 * sx * rx * 0.12 * math.sin(math.pi * v) for v in np.linspace(0, 1, 3)], [unit(nrm + X3 * sx * (0.10 + 0.12 * k))] * 3, [rh * 0.32, rh * 0.34, rh * 0.30], 2, FEATHER_COLS) + (tag,))
    tl = b['tail']; r0 = Bv((0, *tl[0])); td = unit(Bv((0, *tl[1])) - r0); Lt = np.linalg.norm(Bv((0, *tl[1])) - r0) * 1.10; tn = unit(np.cross(td, X3)); tn = tn if tn[2] > 0 else -tn
    for k in range(2 * b['tailn'] - 1):                                             # tail feathers: closed at rest, spread by the two fan bones
        q = (k - (b['tailn'] - 1)) / (b['tailn'] - 1); a = 0.13 * q; d = unit(td * math.cos(a) + X3 * math.sin(a)); r = r0 + X3 * q * b['tailw'] * 0.8 - tn * (0.010 * abs(q) * size + 0.0010 * k * size) - td * 0.05 * size
        W_ = [('tail1', 1 - abs(q)), ('tail_fan.' + ('L' if q > 0 else 'R'), abs(q))] if abs(q) > 0.01 else [('tail1', 1.0)]; L = (Lt + 0.05 * size) * (1 - 0.10 * abs(q) ** 2)
        out.append(card([r + d * L * v - tn * 0.02 * L * v * v for v in np.linspace(0, 1, 3)], [unit(np.cross(tn, d)) if False else unit(X3 - tn * 0.25 * q)] * 3, [b['tailw'] * 0.7, b['tailw'], b['tailw'] * 0.95], 1, FEATHER_COLS) + (W_,))
    if b.get('ruff'):                                                            # the white ruff of loose feathers round the root of the bare neck
        R = b['ruff']; st = chain_stations(D['neck'], 3); i = int(R['at'] * (len(st) - 1)); c, _, sz, wd, ht, hb = st[i][:6]; dn = unit(st[0][0] - st[2][0])
        for lay in (0, 1):
            for k in range(R['n']):
                az = 2 * math.pi * (k + 0.5 * lay) / R['n']; rad = X3 * math.sin(az) + sz * math.cos(az); r = c + X3 * math.sin(az) * wd * 0.95 + sz * math.cos(az) * (ht if math.cos(az) > 0 else hb) * 0.95 - dn * 0.014 * lay; L = R['L'] * (0.85 + 0.3 * rng.random())
                out.append(card([r + unit(dn * (0.25 + 0.95 * v) + rad * (R['out'] + 0.35)) * L * v for v in (0, 0.5, 1)], [unit(np.cross(rad, dn))] * 3, [R['w'] * 0.6, R['w'], R['w'] * 0.8], 0, FEATHER_COLS) + ([('neck1', 0.6), ('spine', 0.4)],))
    return [('feather', out)]

def flat_of(name, key, rough):
    return lambda D: flat_material(name, D['bird'][key], rough, 0.35, 60.0 / D['bird']['size'])
WILD_MATS.update(bill=flat_of('bill', 'bill_col', 0.38), foot=flat_of('foot', 'foot_col', 0.6))

BIRD_LEG = dict(followh=0.35, canflexh=-0.95, footflexh=-0.9, heelh=0.75, canrollh=-0.35, dutyh=0.62, lifth=0.20, ease=0.6)

def wing_bird_frames(aid, name, sk, D):
    """Movement of the vulture and the crow; frames carry the bones' sizes too (which pair of wings is out)."""
    sp = SPEC[aid]; M = D['moves']; b = D['bird']; size = b['size']; k = size; rest = sk.world({}); fwd, nrm = bird_axes(D); A = b['tilt']; out = []; NK = ['neck1', 'neck2', 'neck3', 'head']
    v, T = sp.get(name, (0.0, {'idle': M['idle'], 'peck': M['peckT'], 'takeoff': 1.2 if size > 0.5 else 0.8}.get(name))); n = int(round(T * FPS)); T = n / FPS; g = dict(BIRD_LEG); fly = name in ('fly', 'glide', 'takeoff')
    if name == 'peck':
        W0 = sk.world({'hips': pitch(M['peck'])}, {'hips': tuple(sk.rest['hips'][:3, :3].T @ np.array([0, 0.03 * k, -M['drop']]))}); toe = sk.tail(rest, 'toes.L'); tgt = np.array([0.0, toe[1] - 0.24 * k, 0.010 * k]); nose = chain_to(sk, W0['spine'], NK, tgt, 0.15)
    LVL = np.array([0.30, -0.25, -0.35, -0.25]) if size > 0.5 else np.array([0.10, -0.08, -0.16, -0.16])                                    # the neck drawn in, the bill level, in flight
    def flight(ph, amp, off, bend, Q, S_, o, sweep=0.0, still=0.0):
        """One moment of flight: o 0 (standing) .. 1 (flying)."""
        th = amp * math.cos(ph) + off; dn = math.sin(ph); up = max(0.0, -dn)                 # ph 0: wings highest; the first half is the down stroke
        for s in 'LR':
            sg = 1 if s == 'L' else -1; f1 = th; f2 = amp * 0.42 * (math.cos(ph - 0.75) - math.cos(ph)) * 1.0 - bend * 0.35; f3 = amp * 0.55 * (math.cos(ph - 1.35) - math.cos(ph - 0.35)) + (0.10 if size > 0.5 else 0.0)
            back = 0.42 * up * (amp > 0.2) + bend * 0.55 + sweep
            Q['wing1.' + s] = qmul(about(sk, 'wing1.' + s, fwd, sg * f1), qmul(about(sk, 'wing1.' + s, nrm, sg * (back * 0.35 + sweep)), about(sk, 'wing1.' + s, X3, -0.12 * dn * (amp > 0.2) * 1.0)))
            Q['wing2.' + s] = qmul(about(sk, 'wing2.' + s, fwd, sg * f2), about(sk, 'wing2.' + s, nrm, -sg * back * 0.55)); Q['wing3.' + s] = qmul(about(sk, 'wing3.' + s, fwd, sg * f3), about(sk, 'wing3.' + s, nrm, sg * back * 0.95))
            Q['tail_fan.' + s] = about(sk, 'tail_fan.' + s, nrm, -sg * b['tailfan'] * o)
    for i in range(n):
        t = i / (n if name not in ONCE else n - 1); ph = 2 * math.pi * t; Q, Lc, Sc = {}, {}, {}; loc = np.zeros(3); S1 = lambda c, w: math.exp(-((((t - c + 0.5) % 1.0) - 0.5) / w) ** 2); op = 0.0; legs = 'ground'; g['off'] = None; tl = 0.0; tls = 0.0
        if name in ('walk', 'hop'):
            if name == 'walk':
                g.update(dutyh=0.62); g['off'] = {'L': 0.0, 'R': 0.5}; loc = np.array([0.045 * k * math.sin(ph), 0, 0.014 * k * math.cos(2 * ph + 0.6) - 0.02 * k]); Q['hips'] = qmul(roll_(0.07 * math.sin(ph)), side(0.07 * math.sin(ph))); Q['spine'] = side(-0.05 * math.sin(ph))
                u = (2 * t) % 1.0; e = (u / 0.7) if u < 0.7 else 1 - (u - 0.7) / 0.3; e = (smooth01(e) - 0.5) * M['bob'] * 2; Q['neck1'] = pitch(-e * 1.3); Q['neck2'] = pitch(e * 0.5); Q['neck3'] = pitch(e * 1.2); Q['head'] = pitch(-e * 0.4)
            else:
                g.update(dutyh=0.42, lifth=0.30); g['off'] = {'L': 0.0, 'R': 0.05}; air = math.sin(math.pi * max(0.0, (t - 0.42) / 0.58)); cr = math.sin(math.pi * min(1.0, t / 0.42)); loc = np.array([0, 0, k * (0.13 * air - 0.05 * cr)]); Q['hips'] = pitch(0.10 * air - 0.02 + 0.10 * cr); Q['neck1'] = pitch(-0.08 * air - 0.08 * cr); Q['head'] = pitch(-0.06 * air); tl = -0.12 * air
            tls = 0.05 * math.sin(ph)
        elif name == 'idle':
            br = math.sin(4 * ph); loc = np.array([0.010 * k * math.sin(ph), 0, 0.002 * k * br]); Q['hips'] = roll_(0.03 * math.sin(ph)); Q['spine'] = pitch(0.010 * br); lk = tlt = 0.0
            for a, c, q in M['looks']: e = smooth01((t - a) / (0.10 / T * 1.6)) * (1 - smooth01((t - c) / (0.10 / T * 1.6))); lk += q * e; tlt += abs(q) * e
            Q['neck1'] = pitch(0.03 * tlt); Q['neck2'] = side(lk * M['look'] * 0.35); Q['neck3'] = side(lk * M['look'] * 0.35); Q['head'] = qmul(side(lk * M['look'] * 0.9), roll_(0.20 * lk)); fl = S1(0.62, 0.012) + S1(0.65, 0.012); tl = 0.12 * (S1(0.34, 0.02) + S1(0.37, 0.02)) * (size < 0.5)
            for s in 'LR': Q['fold.' + s] = about(sk, 'fold.' + s, X3, 0.05 * fl)
        elif name == 'peck':
            N_ = 3 if size < 0.5 else 1; tug = 0.0
            if N_ == 3: u = (t / 0.78 * 3) % 1.0; e = (smooth01(u / 0.28) - smooth01((u - 0.40) / 0.45)) if t < 0.78 else 0.0; e = max(e, 0.42 * (1 - smooth01((t - 0.80) / 0.08) * (1 - smooth01((t - 0.93) / 0.07)))) if True else e
            else: e = smooth01(t / 0.13) * (1 - smooth01((t - 0.74) / 0.16)); tug = e * smooth01((t - 0.15) / 0.05) * max(0.0, math.sin(2 * math.pi * 7 * t)) ** 2     # the vulture tears: bill down, pulls back
            Q['hips'] = pitch(M['peck'] * (e - 0.10 * tug)); loc = np.array([0, 0.03 * k * e + 0.05 * k * tug, -M['drop'] * e]); a = nose * e + tug * np.array([-0.25, -0.12, 0.10, 0.22])
            for q, nb in enumerate(NK): Q[nb] = pitch(a[q])
            Q['head'] = qmul(Q['head'], side(0.25 * tug * math.sin(ph * 3))); tl = -0.15 * e; lk = 0.5 * (smooth01((t - 0.86) / 0.03) - smooth01((t - 0.93) / 0.04)); Q['neck3'] = qmul(Q['neck3'], side(lk))
        elif name in ('fly', 'glide'):
            op = 1.0; legs = 'tuck'
            if name == 'fly': flight(ph, M['flap'], M['up'], 0.10, Q, Sc, 0.55); loc = np.array([0, 0, 0.035 * k * -math.sin(ph) * 1.0]); body = 0.06 * math.sin(ph + 0.6)
            else: flight(0.0, 0.0, M['glide'] + 0.02 * math.sin(2 * ph), 0.06, Q, Sc, 1.0); loc = np.array([0, 0, 0.02 * k * math.sin(ph)]); body = 0.0; Q['root_roll'] = 0.05 * math.sin(ph)
            Q['hips'] = qmul(pitch(A * 0.93 + body), roll_(Q.pop('root_roll', 0.0)))
            for q, nb in enumerate(NK): Q[nb] = pitch(LVL[q] - (body if q == 0 else 0.0))
            if name == 'glide': Q['head'] = qmul(Q['head'], side(0.35 * math.sin(ph + 0.7))); tls = 0.10 * math.sin(ph + 1.0)
        elif name == 'takeoff':                                                   # crouch, spring, three beats; the last moment is the first of 'fly'
            cr = smooth01(t / 0.16) * (1 - smooth01((t - 0.20) / 0.10)); o = smooth01((t - 0.20) / 0.45); op = smooth01((t - 0.14) / 0.14); legs = 'ground' if t < 0.27 else 'tuck'; beats = 3; w0 = max(0.0, (t - 0.25) / 0.75); pp = 2 * math.pi * beats * w0
            flight(pp, M['flap'] * (1.15 - 0.15 * o) * op, M['up'] + 0.15 * (1 - o), 0.10, Q, Sc, 0.55 * op, sweep=1.0 * (1 - op)); body = 0.06 * math.sin(pp + 0.6) * o
            Q['hips'] = pitch(A * 0.93 * o + 0.18 * cr + body); loc = np.array([0, 0.02 * k * cr, -0.13 * k * cr + 0.12 * k * math.sin(math.pi * smooth01((t - 0.24) / 0.5)) + 0.035 * k * -math.sin(pp) * o])
            for q, nb in enumerate(NK): Q[nb] = pitch(LVL[q] * o - (0.18 * cr + body if q == 0 else 0.0))
        for s in 'LR': q = max(op, 0.001); Sc['wing1.' + s] = (q,) * 3; Sc['fold.' + s] = (max(1 - op, 0.001),) * 3
        Q['tail1'] = qmul(side(tls), pitch(tl)); Lc['hips'] = tuple(sk.rest['hips'][:3, :3].T @ loc); W = sk.world(Q, Lc)
        for s in 'LR':
            names = ('thigh.' + s, 'shin.' + s, 'shank.' + s, 'toes.' + s)
            if legs == 'ground': p = (t - g['off'][s]) % 1.0 if g['off'] else None; limb(sk, Q, W, rest, (None,) + names, p, g, v * T * g['dutyh'], False, Lc)
            else:
                e = smooth01((t - 0.27) / 0.30) if name == 'takeoff' else 1.0; W2 = dict(W)
                for nb, d1 in zip(names, ((0, -0.75, -0.50), (0, 1.0, -0.16), (0, 1.0, 0.05), (0, 1.0, -0.12))): sk.aim(Q, W2, nb, d1); W2.update(sk.world(Q, Lc))
                if e < 1:                                                         # from the last push on the ground into the tuck
                    for nb in names: q0, q1 = out[lastg][0][nb], Q[nb]; q = q0 * (1 - e) + q1 * e * (1 if q0 @ q1 > 0 else -1); Q[nb] = q / np.linalg.norm(q)
        if legs == 'ground': lastg = i
        out.append((Q, Lc, Sc))
    return out, name not in ONCE, v

WILD.update(vulture=vulture_tab, crow=crow_tab)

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

def remesh_body(parts, voxel, smooth=8, even=0):
    obs = [mesh_from(nm, V, F) for nm, V, F in parts]
    body = join(obs)
    m = body.modifiers.new('rm', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m.use_smooth_shade = True
    if not even: s = body.modifiers.new('sm', 'LAPLACIANSMOOTH'); s.iterations = smooth; s.lambda_factor = 0.6; s.use_volume_preserve = True
    apply_mods(body)
    if even: smooth_even(body, even)
    for p in body.data.polygons: p.use_smooth = True
    return body

def smooth_even(ob, rounds):
    """Smooth a closed skin without shrinking it (a step in, a step out), quick on a big mesh."""
    me = ob.data; n = len(me.vertices); V = np.empty(n * 3); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
    E = np.empty(len(me.edges) * 2, np.int64); me.edges.foreach_get('vertices', E); a, b = E.reshape(-1, 2).T; cnt = np.maximum(np.bincount(a, minlength=n) + np.bincount(b, minlength=n), 1)
    for _ in range(rounds):
        for f in (0.60, -0.62): V += f * (np.stack([np.bincount(a, V[b, j], n) + np.bincount(b, V[a, j], n) for j in range(3)], 1) / cnt[:, None] - V)
    me.vertices.foreach_set('co', V.ravel()); me.update()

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

def bone_weights(ob, arm, rigid=None, sides=True, smooth=6, damp=None, gates=None):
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
        if nm.startswith(('seat', 'pin', 'wing', 'fold')) and gates is not None: gate[:, i] = True   # sockets and pieces with weights of their own
        if gates and nm in gates: gate[gates[nm](P), i] = True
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
            out[vi] = 0
            for b_, w_ in ([(bn, 1.0)] if isinstance(bn, str) else bn): out[vi, names.index(b_)] += w_
    for i, b in enumerate(bones):
        vg = ob.vertex_groups.get(b.name) or ob.vertex_groups.new(name=b.name)
        for vi in np.nonzero(out[:, i] > 0.0)[0]: vg.add([int(vi)], float(out[vi, i]), 'REPLACE')

def build_animal(aid):
    sys.path.insert(0, ROOT); import props as P
    t0 = time.time(); sp = SPEC[aid]; P.reset(); sc = bpy.context.scene
    D = table(aid).D; bird = aid == 'chicken'
    wild = D.get('wild') or {}; parts = body_parts(D) + (wild['parts'](D) if 'parts' in wild else []); bones = wild['bones'](D) if wild else bird_bones(D) if bird else quad_bones(D)
    hi = remesh_body(parts, sp['voxel'], even=wild.get('even', 0)); hi.name = aid + '_hi'
    E = D['eyes']; co = np.empty(len(hi.data.vertices) * 3); hi.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    pk = co[np.argmin(((co - np.asarray(Bv(E['c']))) ** 2).sum(1))] - unit(Bv(E['out'])) * 0.12 * E['r']
    E['c'] = (float(pk[0]), float(-pk[1]), float(pk[2]))                         # the eye centre just under the skin it sits in
    D['marks'].append(dict(k='bump', c=tuple(E['c']), r=(1.6 * E['r'],) * 3, a=-0.42 * E['r'], fine=False))  # eye socket
    sculpt(hi, D['marks'], False)
    lo = hi.copy(); lo.data = hi.data.copy(); sc.collection.objects.link(lo); lo.name = aid + '_LOD0'
    sculpt(hi, D['marks'], True)
    if 'attrs' in wild: wild['attrs'](hi, D); wild['attrs'](lo, D)
    bpy.context.view_layer.update()
    thin_spec = wild['pieces'](aid, D, lo) if wild else hen_thin(D) if bird else thin_parts(aid, D)
    thin = []
    for nm, V, F, mk, bone, *uv in thin_spec:
        ob = mesh_from(nm, V, F, recalc=True)
        if uv:                                                                   # a cloth's own coordinates (only for its material)
            l_ = ob.data.uv_layers.new(name='proc'); lv = np.zeros(len(ob.data.loops), np.int64); ob.data.loops.foreach_get('vertex_index', lv); l_.data.foreach_set('uv', np.array(uv[0], np.float32)[lv].ravel())
        for p in ob.data.polygons: p.use_smooth = True
        thin.append((ob, mk, bone))
    n_thin = sum(P.tris(o) for o, _, _ in thin)
    cspec = (wild['cards'](aid, D) if 'cards' in wild else cards_spec(aid, D)); n_cards = sum(2 * len(c[1]) for _, cs in cspec for c in cs)
    n_body = decimate_to(lo, sp['tris'] - n_thin - n_cards)
    if sp.get('slivers'): print('  slivers left %d' % fix_slivers(lo), flush=True)
    C = D['coat']; pts_col = (0.012, 0.010, 0.009)
    mats = {'coat': coat_material(aid, D), 'eye': eye_material(D), 'horn': horn_material(D),
            'hair': hair_material(pts_col), 'comb': flat_material('comb', (0.55, 0.03, 0.02), 0.45, 0.3, 500.0),
            'beak': flat_material('beak', (0.24, 0.19, 0.11), 0.35), 'tail': flat_material('tail', (0.07, 0.04, 0.02), 0.5, 0.3, 120.0),
            'wingtip': flat_material('wingtip', (0.10, 0.05, 0.022), 0.6, 0.3, 120.0), 'leg': flat_material('leg', (0.10, 0.10, 0.10), 0.5, 0.3, 600.0)}
    if wild:
        for _, mk, _ in thin:
            if mk in WILD_MATS and mats.get(mk + '_done') is None: mats[mk] = WILD_MATS[mk](D); mats[mk + '_done'] = True
    for o in (hi, lo): o.data.materials.append(mats['coat'])
    rigid = {}; off = len(lo.data.vertices); nbody = off
    if any(b == '@skin' for _, _, b in thin):                                     # pieces that lie on the skin move as the skin under them
        arm0 = make_armature('for_weights', bones); wo = lo.copy(); wo.data = lo.data.copy(); sc.collection.objects.link(wo); bone_weights(wo, arm0, None, damp=D.get('damp'), gates=wild.get('gates'), smooth=wild.get('smooth', 6) + 10)
        kd = mathutils.kdtree.KDTree(nbody); gn = {g.index: g.name for g in wo.vertex_groups}; wl = [[(gn[g.group], g.weight) for g in v.groups] for v in wo.data.vertices]
        for v in wo.data.vertices: kd.insert(v.co, v.index)
        kd.balance(); bpy.data.objects.remove(wo, do_unlink=True); bpy.data.objects.remove(arm0, do_unlink=True)
    def skin_weights(ob): return lambda P: [wl[kd.find(p)[1]] for p in P]
    off_pieces = []
    for ob, mk, bone in thin:
        ob.data.materials.append(mats[mk])
        if ob.name.startswith(('wing_', 'fold_')): off_pieces += [(i, 5.0 if ob.name.startswith('wing_') else 10.0) for i in range(off, off + len(ob.data.vertices))]
        if bone == '@skin': bone = skin_weights(ob)
        if callable(bone):
            for i, wt in enumerate(bone([v.co for v in ob.data.vertices])): rigid[off + i] = wt
        elif bone:
            for i in range(len(ob.data.vertices)): rigid[off + i] = bone
        off += len(ob.data.vertices)
    hi_thin = []
    for ob, _, _ in thin:
        c = ob.copy(); c.data = ob.data.copy(); sc.collection.objects.link(c); hi_thin.append(c)
    lo = join([lo] + [o for o, _, _ in thin]); hi = join([hi] + hi_thin)
    P.unwrap(lo, margin=0.004, angle=sp.get('uv_angle', 80))
    res = sp['tex']; away = wild.get('box_without'); maps = bake_animal(lo, hi, res, off_pieces) if away else bake_animal(lo, hi, res)
    bpy.data.objects.remove(hi, do_unlink=True)
    mat = P.game_material('M_' + aid, maps)
    me = lo.data
    for u in [u.name for u in me.uv_layers if u.name != 'UVMap']: me.uv_layers.remove(me.uv_layers[u])
    for a in ('along', 'trunk'):
        if a in me.attributes: me.attributes.remove(me.attributes[a])
    me.materials.clear(); me.materials.append(mat)
    arm = make_armature(aid + '_skeleton', bones)
    bone_weights(lo, arm, rigid, damp=D.get('damp'), **(dict(gates=wild.get('gates', {}), smooth=wild.get('smooth', 6)) if wild else {}))
    l1 = lo.copy(); l1.data = lo.data.copy(); sc.collection.objects.link(l1); l1.name = aid + '_LOD1'; l1.data.name = aid + '_LOD1'; lo.data.name = aid + '_LOD0'
    decimate_to(l1, round((0.34 if not wild.get('cards_all') else 0.27) * P.tris(lo)))
    if cspec:                                                                    # alpha-cut hair / feather cards (LOD1: every other card)
        sys.path.insert(0, ROOT); import lib_scene as LS
        for grp, cs in cspec:
            if grp == 'hair': img = LS.hair_card_texture(aid + '_hair', color=(0.014, 0.011, 0.009), seed=21, W=512, H=512)
            else: img = wild['atlas'](aid + '_feathers', D) if 'atlas' in wild else feather_atlas(aid + '_feathers')
            cm = card_material(aid + '_' + grp, img, 0.45 if grp == 'hair' else 0.6)
            for tgt, sub in ((lo, cs), (l1, cs if wild.get('cards_all') else cs[::2])):
                cob, roots = cards_object(aid + '_' + grp, sub, cm); copy_root_weights(cob, roots, lo, nbody)
                nm_, dn_ = tgt.name, tgt.data.name; join([tgt, cob]); tgt.name = nm_; tgt.data.name = dn_
    for o in (lo, l1):
        o.parent = arm; md = o.modifiers.new('skin', 'ARMATURE'); md.object = arm
    clips = make_clips(aid, arm, D)
    n0, n1 = P.tris(lo), P.tris(l1)
    os.makedirs(OUT, exist_ok=True); path = os.path.join(OUT, aid + '.glb')
    pts = np.array([v.co for v in lo.data.vertices]); span = float(np.ptp(pts[:, 0]))
    if wild.get('box_without'):                                                  # a bird's place on the ground is that of its folded wings
        gi = {g.index for g in lo.vertex_groups if g.name.startswith(wild['box_without'])}; pts = pts[[not any(g.group in gi and g.weight > 0.01 for g in v.groups) for v in lo.data.vertices]]
    lo_, hi_ = pts.min(0), pts.max(0)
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
    if wild.get('box_without'): entry['span_m'] = round(span, 2)
    entry['bytes'] = os.path.getsize(path)
    set_extras(path, entry, wild.get('hidden', ()))
    print('animal %-8s LOD0 %5d LOD1 %5d tris (body %d, thin %d)  %d bones  clips %s  %.0f KB  %.0f s' % (aid, n0, n1, n_body, n_thin, len(entry['bones']), ','.join(clips), entry['bytes'] / 1024, time.time() - t0), flush=True)
    return entry

def set_extras(path, entry, hidden=()):
    import struct
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); rest = b[20 + n:]
    sc = J.setdefault('scenes', [{}])[J.get('scene', 0)]; sc.setdefault('extras', {})['rathayuga_animal'] = entry
    for nd in J.get('nodes', []):
        if nd.get('name') in hidden: nd['scale'] = [0.001] * 3                    # the rest pose shows a bird with folded wings
    for a in J.get('animations', []):
        m = entry['clips'].get(a.get('name'))
        if m: a.setdefault('extras', {}).update(m)
    js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + len(rest)) + struct.pack('<II', len(js), 0x4E4F534A) + js + rest)

def bake_animal(lo, hi, res, away=()):
    """away: (vertex, metres to lift it) of parts that do not shade the rest (a bird's open and folded wings)."""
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
        if btype == 'AO':
            for i, d in away: lo.data.vertices[i].co.z += d
        bpy.ops.object.bake(**kw)
        if btype == 'AO':
            for i, d in away: lo.data.vertices[i].co.z -= d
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
        frames, loop, speed = (D['wild']['frames'] if 'wild' in D else clip_frames)(aid, name, sk, D)
        act = bpy.data.actions.new(name); act.use_fake_user = True
        n = len(frames)
        if 'wild' in D:
            meta.setdefault('_slip', {})[name] = foot_slip(sk, frames, speed)
            if loop: frames = frames + frames[:1]; n += 1                          # the loop closes on its first pose, so it lasts exactly one stride
        for b in sk.names:
            if b == 'root': continue
            for path, cnt, getter in (('rotation_quaternion', 4, lambda fr, b=b: fr[0].get(b, I4)), ('location', 3, lambda fr, b=b: np.asarray(fr[1].get(b, (0, 0, 0)), float)), ('scale', 3, lambda fr, b=b: np.asarray(fr[2][b], float))):
                if path == 'location' and b != 'hips': continue
                if path == 'scale' and not (len(frames[0]) > 2 and b in frames[0][2]): continue
                arr = np.array([getter(fr) for fr in frames], dtype=np.float32)
                for k in range(cnt):
                    fc = act.fcurves.new('pose.bones["%s"].%s' % (b, path), index=k, action_group=b); fc.keyframe_points.add(n)
                    co = np.empty(2 * n, np.float32); co[0::2] = np.arange(n); co[1::2] = arr[:, k]; fc.keyframe_points.foreach_set('co', co)
                    fc.keyframe_points.foreach_set('interpolation', [1] * n); fc.update()
        act.frame_range = (0, n - 1)
        tr = arm.animation_data.nla_tracks.new(); tr.name = name; st = tr.strips.new(name, 0, act); tr.mute = True
        meta[name] = dict(frames=n, seconds=round((n - ('wild' in D)) / FPS, 3), loop=loop, speed=round(speed, 3), fps=FPS)
    arm.animation_data.action = None
    slip = meta.pop('_slip', {})
    for name, mm in slip.items():
        if meta[name]['speed'] > 0 and mm is not None: meta[name]['slip_mm'] = mm
    if slip: print('    slip mm: %s' % ', '.join('%s %s' % x for x in slip.items() if x[1] is not None), flush=True)
    return meta

def foot_slip(sk, frames, speed):
    """How far (mm) a foot on the ground strays from the place it came down on when the body moves at the clip's speed; the
    worst foot of the clip.  Standing clips: from its place at rest."""
    feet = [n for n in sk.names if n.startswith(('front_foot', 'hind_foot', 'toes'))]; rest = sk.world({}); worst = 0.0; n = len(frames); W = [sk.world(Q, Lc) for Q, Lc, *_ in frames]
    if not feet: return None
    touched = False
    for f in feet:
        z0 = sk.tail(rest, f)[2]; P = np.array([sk.tail(w, f) for w in W]); size = sk.head(rest, 'hips')[2]; on = P[:, 2] < z0 + 0.002 * size
        ground = P[:, 1] - speed * np.arange(n) / FPS; worst = max(worst, float(np.ptp(P[on, 0])) if on.any() else 0.0)
        touched = touched or bool(on.any())
        if on.all(): worst = max(worst, float(np.ptp(ground))); continue
        if not on.any(): continue
        st = int(np.argmax(~on)); run = []                                          # start in the air, then each time on the ground
        for i in range(st, st + n + 1):
            j = i % n
            if on[j]: run.append(P[j, 1] - speed * i / FPS)
            else:
                if len(run) > 2: worst = max(worst, max(run) - min(run))
                run = []
    return round(float(worst) * 1000, 1) if touched else None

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
    for aid in ids:
        try: cat[aid] = build_animal(aid)
        except Exception as e:
            if aid not in SPARE: raise
            print('::warning::%s was not built (%s): the game draws it by itself' % (aid, e), flush=True); cat.pop(aid, None)
    json.dump(dict(about='Animals made by pipeline/animals.py: procedural, skinned, with in-place clips. Head towards local -Y (glTF +Z); origin on the ground under the body.',
                   animals=[cat[k] for k in SPEC if k in cat]), open(cat_path, 'w'), indent=1)
    print('catalogue: %d animals -> %s' % (len(cat), cat_path))

if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('-')]
    bad = [a for a in args if a not in SPEC]
    if bad: raise SystemExit('unknown animals: %s' % ', '.join(bad))
    main(args or list(SPEC))
