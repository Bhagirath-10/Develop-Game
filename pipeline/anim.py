"""Procedural animation set for the characters (doc 15 step 6, doc 14 lane A6).  Everything here is our own: no motion
capture, no downloaded clip.  The clips are made from a small model of human movement and keyed in Blender.

    char_build.export_glb() calls: sk, _ = skeleton_from_rig(rig, body); game = add_game_bones(sk, props);
                                    skel = build_skeleton(rig, sk=sk, game=game); meta = make_clips(skel, sk, female, scale, game=game)
    sample_clip(sk, name, female, scale) gives the poses of a clip without Blender (numpy only; used by the tests).

Clips (all at 30 frames per second, in place: the hips stay over the origin and the game moves the character; every clip
has a speed in metres per second, 0 for the ones that stand):
    idle          8 s loop: breathing (4 s per breath), slow weight shift from one leg to the other, small head drift
    walk          loop, 1.40 m/s (men) / 1.30 m/s (women), ~112 / ~120 steps a minute
    run           loop, 4.5 / 4.0 m/s
    sprint        loop, 7.5 / 6.5 m/s
    carry         loop, 1.1 / 1.05 m/s, a load held in front with both hands, trunk leaning back a little
    crouch_walk   loop, 0.9 / 0.85 m/s, hips low, trunk bent forward
    bow_draw      1.0 s once: bow raised from the ready position, string pulled to the anchor at the jaw
    bow_hold      2.0 s loop at full draw (breath, tiny tremble)
    bow_release   0.7 s once: the string hand springs back past the ear, the bow arm follows through
    talk          4 s loop: beat gestures of the right hand, an open-hands gesture, nods
    sit_cross     4 s loop: sitting cross-legged on the ground, hands on the knees, breathing

Gait model (walk, run, sprint, carry, crouch_walk): each foot has a stance part (duty factor: walk 0.62, run 0.28,
sprint 0.21) in which its contact point (heel while the toe is up, ball once the heel lifts, toe tip at push-off) moves
backwards at exactly the clip speed, so it stands still on the ground when the character moves at that speed; and a swing part, a smooth curve
from toe-off to the next heel strike with matching speeds at both ends and a lift (and a heel kick when running).  The
legs reach the feet by two-bone IK; the hip height is the highest that lets the stance leg reach (knee ~7 degrees bent at
heel strike when walking, ~20 when running).  The pelvis drops on the
swing side, turns with the swinging leg and sways over the stance foot, the hips are highest at mid-stance when walking
and lowest when running; the chest turns against the pelvis, the arms swing opposite to the legs (a little late), the
elbows bend more when running, and the head is held level and looking ahead.  Women walk with a shorter, quicker step,
narrower track, more pelvis turn and drop and less arm swing; men with a wider track and more shoulder turn.

Skeleton: the clips drive only the deform bones (DEF-*) of the MPFB / Rigify rig, as a clean hierarchy without
constraints (build_skeleton()), which is what the .glb exports.  All maths is done here in numpy on the rest matrices,
so the pose of a frame is exact and needs no Blender evaluation.  Helper bones (elbow, knee, shoulder, pelvis helpers)
turn half as far as the joint they sit on, like the rig's corrective constraints.

Game skeleton (add_game_bones(), what the .glb exports): 58 deform bones of the rig (no face rig: the jaw and the eyes stay;
the little finger rides on the ring finger), 8 skirt bones for long lower garments (skirt_front/back/L/R and their .001
hem bones), the prop sockets socket_hand_L, socket_hand_R, socket_back and, for an archer, prop_bow, prop_bow_string and
prop_arrow (the bow is on the back in every clip but bow_draw / bow_hold / bow_release, where it is in the left hand)."""
import json, math
import numpy as np

FPS = 30
CLIP_ORDER = ('idle', 'walk', 'run', 'sprint', 'carry', 'crouch_walk', 'bow_draw', 'bow_hold', 'bow_release', 'talk', 'sit_cross')
LOCO = ('walk', 'run', 'sprint', 'carry', 'crouch_walk')

# ---------------------------------------------------------------- small maths
def rot(axis, deg):
    a = np.asarray(axis, float); a = a / np.linalg.norm(a); t = math.radians(deg)
    c, s = math.cos(t), math.sin(t); x, y, z = a
    return np.array([[c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s],
                     [y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s],
                     [z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)]])
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
def rx(d): return rot(X, d)
def ry(d): return rot(Y, d)
def rz(d): return rot(Z, d)

def quat(R):
    """3x3 rotation -> (w, x, y, z)."""
    m = R; t = m[0, 0] + m[1, 1] + m[2, 2]
    if t > 0:
        s = math.sqrt(t + 1.0) * 2; return np.array([0.25 * s, (m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s])
    if m[0, 0] > m[1, 1] and m[0, 0] > m[2, 2]:
        s = math.sqrt(1.0 + m[0, 0] - m[1, 1] - m[2, 2]) * 2; return np.array([(m[2, 1] - m[1, 2]) / s, 0.25 * s, (m[0, 1] + m[1, 0]) / s, (m[0, 2] + m[2, 0]) / s])
    if m[1, 1] > m[2, 2]:
        s = math.sqrt(1.0 + m[1, 1] - m[0, 0] - m[2, 2]) * 2; return np.array([(m[0, 2] - m[2, 0]) / s, (m[0, 1] + m[1, 0]) / s, 0.25 * s, (m[1, 2] + m[2, 1]) / s])
    s = math.sqrt(1.0 + m[2, 2] - m[0, 0] - m[1, 1]) * 2; return np.array([(m[1, 0] - m[0, 1]) / s, (m[0, 2] + m[2, 0]) / s, (m[1, 2] + m[2, 1]) / s, 0.25 * s])

def qmat(q):
    w, x, y, z = q / np.linalg.norm(q)
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])

def rpow(R, k):
    """R to the power k (same axis, k times the angle)."""
    q = quat(R)
    if q[0] < 0: q = -q
    ang = 2 * math.acos(min(1.0, q[0])); s = math.sqrt(max(0.0, 1 - q[0] * q[0]))
    if s < 1e-9: return np.eye(3)
    return rot(q[1:] / s, math.degrees(ang * k))

def _about(p, R):
    """4x4: turn R about point p."""
    M = np.eye(4); M[:3, :3] = R; M[:3, 3] = p - R @ p; return M

def unit(v): v = np.asarray(v, float); return v / max(np.linalg.norm(v), 1e-12)

def frame(d, h):
    d = unit(d); h = unit(np.asarray(h, float) - np.dot(h, d) * d)
    return np.column_stack([d, h, np.cross(d, h)])

def align(d0, h0, d1, h1):
    """Rotation that takes direction d0 to d1 and the hinge h0 to h1 (both made perpendicular)."""
    return frame(d1, h1) @ frame(d0, h0).T

def smooth(x): x = min(1.0, max(0.0, x)); return x * x * (3 - 2 * x)

def cosine_curve(pts, s):
    """Piecewise cosine interpolation through (s, value) points (zero slope at every point)."""
    if s <= pts[0][0]: return pts[0][1]
    for (s0, v0), (s1, v1) in zip(pts[:-1], pts[1:]):
        if s <= s1:
            u = (s - s0) / max(s1 - s0, 1e-9); return v0 + (v1 - v0) * (1 - math.cos(math.pi * u)) / 2
    return pts[-1][1]

def hermite(p0, p1, m0, m1, u):
    u2, u3 = u * u, u * u * u
    return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * m1

def catmull(keys, t, period=None):
    """Smooth curve through keys [(t, value-array)], periodic with the given period (loop) or clamped (once)."""
    ts = [k[0] for k in keys]; vs = [np.asarray(k[1], float) for k in keys]; n = len(keys)
    if period:
        t = t % period
        ext_t = [ts[-1] - period] + ts + [ts[0] + period, ts[1] + period]; ext_v = [vs[-1]] + vs + [vs[0], vs[1]]
    else:
        t = min(max(t, ts[0]), ts[-1])
        ext_t = [ts[0] - (ts[1] - ts[0])] + ts + [ts[-1] + (ts[-1] - ts[-2])]; ext_v = [vs[0]] + vs + [vs[-1]]
    for i in range(1, len(ext_t) - 2):
        if ext_t[i] <= t <= ext_t[i + 1]:
            t0, t1 = ext_t[i], ext_t[i + 1]; u = (t - t0) / max(t1 - t0, 1e-9); h = t1 - t0
            m0 = (ext_v[i + 1] - ext_v[i - 1]) / max(ext_t[i + 1] - ext_t[i - 1], 1e-9) * h
            m1 = (ext_v[i + 2] - ext_v[i]) / max(ext_t[i + 2] - ext_t[i], 1e-9) * h
            if not period and i == 1: m0 = m0 * 0
            if not period and i == len(ext_t) - 3: m1 = m1 * 0
            return hermite(ext_v[i], ext_v[i + 1], m0, m1, u)
    return vs[-1]

# ---------------------------------------------------------------- skeleton
HELPERS = {   # helper bone -> (parent in the clean hierarchy, bone whose local turn it follows half way)
    'DEF-elbow-helper.%s': ('DEF-upper_arm.%s.001', 'DEF-forearm.%s'),
    'DEF-knee-helper.%s': ('DEF-thigh.%s.001', 'DEF-shin.%s'),
    'DEF-shoulder-helper.%s': ('DEF-shoulder.%s', 'DEF-upper_arm.%s'),
    'DEF-pelvis-helper.%s': ('DEF-spine', 'DEF-thigh.%s'),
}
FIXED_PARENT = {'DEF-shoulder.%s': 'DEF-spine.003', 'DEF-breast.%s': 'DEF-spine.003'}   # on the chest, not the neck or hips

def clean_parents(bones):
    """bones: {name: (parent name or None)} of the whole rig.  Parent of every DEF bone in a DEF-only hierarchy:
    the nearest DEF ancestor, where ORG-x / MCH-x stand for DEF-x; helper bones on the limb they sit on."""
    out = {}
    defs = [n for n in bones if n.startswith('DEF-')]
    for n in defs:
        fixed = None
        for pat, (par, _) in HELPERS.items():
            for s in ('L', 'R'):
                if n == pat % s: fixed = par.replace('%s', s)
        for pat, par in FIXED_PARENT.items():
            for s in ('L', 'R'):
                if n == pat % s and par in bones: fixed = par
        if fixed: out[n] = fixed; continue
        p = bones[n]; seen = 0
        while p is not None and seen < 60:
            seen += 1
            cand = 'DEF-' + p.split('-', 1)[1] if p.startswith(('ORG-', 'MCH-')) else p
            if cand.startswith('DEF-') and cand in bones and cand != n: break
            p = bones.get(p)
        out[n] = cand if p is not None and cand != n else None
    roots = [n for n in defs if out[n] is None]
    for n in roots:                               # everything hangs from one root: the pelvis bone DEF-spine
        if n != 'DEF-spine': out[n] = 'DEF-spine'
    return out

class Skeleton:
    """Rest data of the clean DEF hierarchy (armature space, Blender axes: x = character's left, -y = forward, z = up)."""
    def __init__(self, rest, parent, sole=None, heel=None, lengths=None):
        self.lengths = dict(lengths or {})
        self.rest = {n: np.asarray(m, float) for n, m in rest.items()}; self.parent = dict(parent)
        order, done = [], set()
        def visit(n):
            if n in done: return
            if self.parent.get(n): visit(self.parent[n])
            done.add(n); order.append(n)
        for n in self.rest: visit(n)
        self.order = order
        self.children = {}
        for n, p in self.parent.items():
            if p: self.children.setdefault(p, []).append(n)
        H = lambda n: self.rest[n][:3, 3].copy()
        self.head = H; self.tail = {}
        self.hip = {s: H('DEF-thigh.' + s) for s in 'LR'}; self.knee = {s: H('DEF-shin.' + s) for s in 'LR'}
        self.ankle = {s: H('DEF-foot.' + s) for s in 'LR'}; self.ballj = {s: H('DEF-toe.' + s) for s in 'LR'}
        self.shoulder = {s: H('DEF-upper_arm.' + s) for s in 'LR'}; self.elbow = {s: H('DEF-forearm.' + s) for s in 'LR'}
        self.wrist = {s: H('DEF-hand.' + s) for s in 'LR'}
        self.pelvis_c = (self.hip['L'] + self.hip['R']) / 2
        self.L1 = {s: np.linalg.norm(self.knee[s] - self.hip[s]) for s in 'LR'}; self.L2 = {s: np.linalg.norm(self.ankle[s] - self.knee[s]) for s in 'LR'}
        self.A1 = {s: np.linalg.norm(self.elbow[s] - self.shoulder[s]) for s in 'LR'}; self.A2 = {s: np.linalg.norm(self.wrist[s] - self.elbow[s]) for s in 'LR'}
        self.sole = float(sole) if sole is not None else float(min(self.ballj['L'][2], self.ankle['L'][2] - 0.07))
        self.heel = {}; self.ball = {}; self.tip = {}
        for s in 'LR':
            a, b = self.ankle[s], self.ballj[s]
            hy = heel[s] if heel and s in heel else a[1] + 0.4 * abs(a[1] - b[1])
            self.heel[s] = np.array([a[0], hy, self.sole]); self.ball[s] = np.array([b[0], b[1], self.sole])
            tl = float(self.lengths.get('DEF-toe.' + s, 0.08))
            self.tip[s] = self.ball[s] + np.array([0.0, -tl, 0.0])
        self.height = float(H('DEF-spine.006')[2] + 0.17)

    def add(self, name, parent, rest, length=0.1):
        """One more bone (game bones: sockets, skirt helpers, props) below parent."""
        self.rest[name] = np.asarray(rest, float); self.parent[name] = parent; self.lengths[name] = float(length)
        if name not in self.order: self.order.append(name)
        self.children.setdefault(parent, []).append(name)


class Pose:
    """Local turns of the bones: R (3x3, armature rest axes, about the bone's head), t (translation) and s (uniform scale,
    props only), relative to the parent.  D(b) is the bone's full rest -> posed transform; basis(b) the Blender pose-bone matrix."""
    def __init__(self, sk):
        self.sk = sk; self.R = {}; self.t = {}; self.s = {}; self._D = {}
    def set(self, b, R, t=None):
        if b not in self.sk.rest: return
        self.R[b] = np.asarray(R, float)
        if t is not None: self.t[b] = np.asarray(t, float)
        self._D = {}
    def set_D(self, b, M):
        """Give bone b the full rest -> posed transform M (4x4, rotation times uniform scale plus translation)."""
        if b not in self.sk.rest: return
        K = np.linalg.inv(self.D(self.sk.parent.get(b))) @ M; sc = float(np.cbrt(np.linalg.det(K[:3, :3])))
        R = K[:3, :3] / sc; h = self.sk.head(b)
        self.R[b] = R; self.t[b] = K[:3, 3] - (h - sc * (R @ h))
        if abs(sc - 1.0) > 1e-9: self.s[b] = sc
        else: self.s.pop(b, None)
        self._D = {}
    def K(self, b):
        h = self.sk.head(b); R = self.R.get(b, np.eye(3)) * self.s.get(b, 1.0); t = self.t.get(b, np.zeros(3))
        M = np.eye(4); M[:3, :3] = R; M[:3, 3] = h - R @ h + t
        return M
    def D(self, b):
        if b is None: return np.eye(4)
        if b not in self._D: self._D[b] = self.D(self.sk.parent.get(b)) @ self.K(b)
        return self._D[b]
    def Rw(self, b): return self.D(b)[:3, :3]
    def pt(self, b, p): return (self.D(b) @ np.r_[p, 1.0])[:3]
    def set_world(self, b, Rw):
        """Turn bone b so its world (armature) rotation is Rw."""
        self.set(b, self.Rw(self.sk.parent.get(b)).T @ Rw)
    def basis(self, b, parent=False):
        """Blender pose-bone matrix of b; parent: the bone's parent in the exported skeleton when that differs from the
        full hierarchy (the game skeleton leaves bones out)."""
        rest = self.sk.rest[b]
        if parent is False: return np.linalg.inv(rest) @ self.K(b) @ rest
        return np.linalg.inv(rest) @ np.linalg.inv(self.D(parent)) @ self.D(b) @ rest

def two_bone(root, target, L1, L2, pole):
    """Joint position and the two bone directions of a 2-bone chain from root toward target, bending toward pole."""
    d = target - root; dist = np.linalg.norm(d); u = d / max(dist, 1e-9)
    dist = min(max(dist, abs(L1 - L2) + 1e-4), (L1 + L2) * 0.99995)
    ca = (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist); a = math.acos(max(-1.0, min(1.0, ca)))
    b = unit(np.asarray(pole, float) - np.dot(pole, u) * u)
    J = root + L1 * (math.cos(a) * u + math.sin(a) * b)
    E = root + u * dist
    return J, unit(J - root), unit(E - J), unit(np.cross(b, u))

# ---------------------------------------------------------------- body parts
def leg_ik(P, s, G, pole, max_ext=None):
    """Place the foot of side s with the rigid transform G (4x4 applied to the rest foot) by IK; knee toward pole.
    max_ext (swing only): pull the foot toward the hip so the knee never locks straight."""
    sk = P.sk
    H = P.pt(sk.parent['DEF-thigh.' + s], sk.hip[s])
    A = (G @ np.r_[sk.ankle[s], 1.0])[:3]
    if max_ext:
        lim = max_ext * (sk.L1[s] + sk.L2[s]); d = np.linalg.norm(A - H)
        if d > lim: A = H + (A - H) * (lim / d); G = G.copy(); G[:3, 3] += A - (G @ np.r_[sk.ankle[s], 1.0])[:3]
    J, d1, d2, hinge = two_bone(H, A, sk.L1[s], sk.L2[s], pole)
    hr = np.array([1.0, 0, 0])
    R1 = align(unit(sk.knee[s] - sk.hip[s]), hr, d1, hinge)
    R2 = align(unit(sk.ankle[s] - sk.knee[s]), hr, d2, hinge)
    P.set_world('DEF-thigh.' + s, R1); P.set('DEF-thigh.%s.001' % s, np.eye(3))
    P.set_world('DEF-shin.' + s, R2); P.set('DEF-shin.%s.001' % s, np.eye(3))
    P.set_world('DEF-foot.' + s, G[:3, :3])
    return J, A

def arm_fk(P, s, hang, swing, flex, abduct=0.0, twist=0.0, sx=None):
    """Arm by angles: hang (deg, from the A pose down to the side), swing (deg, negative = forward), abduct (deg, out),
    flex (elbow bend in deg from straight), twist (forearm turn, deg)."""
    sk = P.sk; sx = 1 if s == 'L' else -1
    R = rx(swing) @ ry(sx * (hang - abduct))
    P.set('DEF-upper_arm.' + s, R); P.set('DEF-upper_arm.%s.001' % s, np.eye(3))
    u0 = unit(sk.elbow[s] - sk.shoulder[s]); f0 = unit(sk.wrist[s] - sk.elbow[s])
    hinge = unit(np.cross(u0, f0)); rest_flex = math.degrees(math.acos(np.clip(np.dot(u0, f0), -1, 1)))
    P.set('DEF-forearm.' + s, rot(hinge, flex - rest_flex))
    P.set('DEF-forearm.%s.001' % s, rot(f0, sx * twist))

def arm_ik(P, s, target, pole, twist=0.0):
    sk = P.sk; sx = 1 if s == 'L' else -1
    S = P.pt(sk.parent['DEF-upper_arm.' + s], sk.shoulder[s])
    J, d1, d2, hinge = two_bone(S, target, sk.A1[s], sk.A2[s], pole)
    u0 = unit(sk.elbow[s] - sk.shoulder[s]); f0 = unit(sk.wrist[s] - sk.elbow[s]); h0 = unit(np.cross(u0, f0))
    P.set_world('DEF-upper_arm.' + s, align(u0, h0, d1, hinge)); P.set('DEF-upper_arm.%s.001' % s, np.eye(3))
    P.set_world('DEF-forearm.' + s, align(f0, h0, d2, hinge))
    P.set('DEF-forearm.%s.001' % s, rot(f0, sx * twist))
    return J

FINGERS = {'index': (8, 14, 9), 'middle': (11, 17, 11), 'ring': (14, 20, 13), 'pinky': (17, 23, 15)}
def hand(P, s, curl=0.35, thumb=0.3, wrist=(0.0, 0.0)):
    """curl 0 (open) .. 1 (fist); wrist (flex, deviation) degrees."""
    sk = P.sk
    for f, angs in FINGERS.items():
        k = curl * (2.6 if curl > 0.5 else 2.2)
        for i, a in enumerate(angs):
            b = 'DEF-f_%s.%02d.%s' % (f, i + 1, s)
            if b in sk.rest: P.set(b, rot(sk.rest[b][:3, 0], a * k))
    for i, a in enumerate((0, 14, 16)):
        b = 'DEF-thumb.%02d.%s' % (i + 1, s)
        if b in sk.rest and a: P.set(b, rot(sk.rest[b][:3, 0], a * thumb * 2.2))
    hb = 'DEF-hand.' + s
    if hb in sk.rest:
        Rh = sk.rest[hb][:3, :3]
        P.set(hb, rot(Rh[:, 0], wrist[0]) @ rot(Rh[:, 2], wrist[1]))

def helpers(P):
    for pat, (_, follow) in HELPERS.items():
        for s in 'LR':
            h, f = pat % s, follow.replace('%s', s)
            if h in P.sk.rest and f in P.R: P.set(h, rpow(P.R[f], 0.5))
    skirt_helpers(P)
    bow_off_ground(P)

def upper_body(P, q):
    """Spine, neck and head from world targets: q['chest'] = (yaw, roll, pitch) of the chest, q['head'] = (yaw, roll,
    pitch) of the head (degrees, world); pitch > 0 bends forward."""
    sk = P.sk
    cy, cr, cp = q.get('chest', (0, 0, 0))
    Rc = rz(cy) @ ry(cr) @ rx(cp)
    Rp = P.Rw('DEF-spine')
    tot = Rp.T @ Rc
    for b, k in (('DEF-spine.001', 0.3), ('DEF-spine.002', 0.3), ('DEF-spine.003', 0.4)):
        P.set(b, rpow(tot, k))
    if q.get('breath'):
        P.set('DEF-spine.003', P.R['DEF-spine.003'] @ rx(-q['breath']))
    hy, hr, hp = q.get('head', (0, 0, 0))
    Rh = rz(hy) @ ry(hr) @ rx(hp)
    tot = P.Rw('DEF-spine.003').T @ Rh
    for b, k in (('DEF-spine.004', 0.3), ('DEF-spine.005', 0.35), ('DEF-spine.006', 0.35)):
        P.set(b, rpow(tot, k))
    for s, sx in (('L', 1), ('R', -1)):
        el, pr = q.get('shrug_' + s, 0.0), q.get('protract_' + s, 0.0)
        P.set('DEF-shoulder.' + s, rz(-sx * pr) @ ry(-sx * el))

def pelvis(P, t, yaw=0.0, roll=0.0, pitch=0.0):
    sk = P.sk; c = sk.pelvis_c
    R = rz(yaw) @ ry(roll) @ rx(pitch)
    # DEF-spine turns about its own head; move it so the turn is about the hip centre, then by t
    h = sk.head('DEF-spine')
    P.set('DEF-spine', R, t=np.asarray(t, float) + (c - R @ c) - (h - R @ h))

# ---------------------------------------------------------------- gaits
GAITS = {
    # speed m/s, stride/height, duty, stance pitch curve (s, deg toe up), track half width, swing lift, heel kick,
    # pelvis: bob (+ = high at mid-stance), sway, yaw, drop; chest yaw, lean; arms: swing, flex, flex extra, hang
    'walk_m': dict(v=1.40, stride=0.85, duty=0.62, pitch=[(0, 17), (0.14, 0), (0.5, 0), (1.0, -55)], track=0.085, lift=0.05, kick=0.0,
                   ext=0.998, bob=0.03, sway=0.018, yaw=4.5, drop=4.0, chest_yaw=6.0, lean=3.0, arm=17.0, flex=16.0, flex_x=14.0, hang=33.0, toe=8.0, curl=0.35),
    'walk_f': dict(v=1.30, stride=0.78, duty=0.62, pitch=[(0, 15), (0.14, 0), (0.5, 0), (1.0, -52)], track=0.045, lift=0.045, kick=0.0,
                   ext=0.998, bob=0.028, sway=0.026, yaw=7.0, drop=6.5, chest_yaw=3.5, lean=2.0, arm=12.0, flex=22.0, flex_x=14.0, hang=37.0, toe=5.0, curl=0.3),
    'run_m': dict(v=4.5, stride=1.80, duty=0.28, pitch=[(0, 6), (0.1, 0), (0.35, 0), (1.0, -55)], track=0.06, lift=0.26, kick=0.08,
                  tan=0.45, y_bias=0.03, ext=0.985, bob=-0.025, sway=0.008, yaw=9.0, drop=5.0, chest_yaw=11.0, lean=8.0, arm=34.0, flex=78.0, flex_x=18.0, hang=30.0, toe=6.0, curl=0.55),
    'run_f': dict(v=4.0, stride=1.66, duty=0.29, pitch=[(0, 6), (0.1, 0), (0.35, 0), (1.0, -52)], track=0.045, lift=0.24, kick=0.08,
                  tan=0.45, y_bias=0.03, ext=0.985, bob=-0.024, sway=0.01, yaw=11.0, drop=6.0, chest_yaw=8.0, lean=7.0, arm=28.0, flex=82.0, flex_x=16.0, hang=33.0, toe=5.0, curl=0.5),
    'sprint_m': dict(v=7.5, stride=2.55, duty=0.21, pitch=[(0, -12), (0.3, -5), (1.0, -62)], track=0.05, lift=0.36, kick=0.1,
                     tan=0.3, y_bias=-0.01, ext=0.98, bob=-0.022, sway=0.006, yaw=12.0, drop=5.0, chest_yaw=12.0, lean=14.0, arm=52.0, flex=88.0, flex_x=24.0, hang=29.0, toe=4.0, curl=0.65),
    'sprint_f': dict(v=6.5, stride=2.45, duty=0.22, pitch=[(0, -12), (0.3, -5), (1.0, -60)], track=0.04, lift=0.34, kick=0.1,
                     tan=0.3, y_bias=-0.01, ext=0.98, bob=-0.02, sway=0.008, yaw=13.0, drop=6.0, chest_yaw=10.0, lean=13.0, arm=46.0, flex=88.0, flex_x=22.0, hang=31.0, toe=4.0, curl=0.6),
    'carry_m': dict(v=1.10, stride=0.75, duty=0.64, pitch=[(0, 12), (0.14, 0), (0.6, 0), (1.0, -34)], track=0.10, lift=0.045, kick=0.0,
                    ext=0.995, bob=0.024, sway=0.024, yaw=3.0, drop=3.5, chest_yaw=2.0, lean=-4.0, arm=0, flex=0, flex_x=0, hang=0, toe=9.0, curl=0.8),
    'carry_f': dict(v=1.05, stride=0.72, duty=0.64, pitch=[(0, 11), (0.14, 0), (0.6, 0), (1.0, -32)], track=0.07, lift=0.04, kick=0.0,
                    ext=0.995, bob=0.022, sway=0.03, yaw=5.0, drop=5.0, chest_yaw=1.5, lean=-4.0, arm=0, flex=0, flex_x=0, hang=0, toe=6.0, curl=0.8),
    'crouch_m': dict(v=0.9, stride=0.60, duty=0.68, pitch=[(0, 8), (0.15, 0), (0.6, 0), (1.0, -32)], track=0.12, lift=0.07, kick=0.0,
                     ext=0.78, bob=0.01, sway=0.03, yaw=4.0, drop=3.0, chest_yaw=4.0, lean=32.0, arm=10.0, flex=55.0, flex_x=10.0, hang=24.0, toe=10.0, curl=0.45),
    'crouch_f': dict(v=0.85, stride=0.58, duty=0.68, pitch=[(0, 8), (0.15, 0), (0.6, 0), (1.0, -30)], track=0.10, lift=0.065, kick=0.0,
                     ext=0.78, bob=0.01, sway=0.034, yaw=5.0, drop=3.5, chest_yaw=3.0, lean=30.0, arm=9.0, flex=58.0, flex_x=10.0, hang=27.0, toe=8.0, curl=0.45),
}
CLIP_GAIT = {'walk': 'walk', 'run': 'run', 'sprint': 'sprint', 'carry': 'carry', 'crouch_walk': 'crouch'}

class Gait:
    def __init__(self, sk, g, scale=1.0):
        self.sk, self.g = sk, dict(g)
        stride_w = g['stride'] * sk.height * scale               # metres in the world
        self.n = max(12, int(round(FPS * stride_w / g['v'])))   # frames per cycle
        self.T = self.n / FPS
        self.v = g['v'] / scale                                  # armature units per second
        self.stride = self.v * self.T
        self.zbase = 0.0
        self.zbase = self._fit_height()

    def pitch(self, s): return cosine_curve(self.g['pitch'], s)

    def stance_G(self, side, s):
        """Rigid transform of the stance foot: it rolls over the heel (toe up), then the ball (heel up, toes flat), then
        the tip of the toes (past ball_max), and the point it rolls over moves back at exactly the clip speed."""
        sk, g = self.sk, self.g; sx = 1 if side == 'L' else -1
        d_st = self.v * g['duty'] * self.T
        # centred so the heel at heel strike is as far ahead of the hip as the toe tip is behind it at toe-off
        y = d_st * (s - 0.5) + (sk.pelvis_c[1] - (sk.heel[side][1] + sk.tip[side][1]) / 2) + g.get('y_bias', 0.0)
        p = self.pitch(s); pb = g.get('ball_max', -30.0); a = sk.ankle[side]
        roll = lambda piv, ang: _about(piv, rx(-ang))
        if p > 0: Mr = roll(sk.heel[side], p)
        elif p >= pb: Mr = roll(sk.ball[side], p)
        else: Mr = roll(sk.tip[side], p - pb) @ roll(sk.ball[side], pb)
        M = _about(a, rz(sx * g['toe'])) @ Mr
        M[:3, 3] += np.array([sx * g['track'] - a[0], y, 0.0])
        return M

    def foot_G(self, side, ph):
        g = self.g; beta = g['duty']; sx = 1 if side == 'L' else -1
        if ph < beta: return self.stance_G(side, ph / beta)
        u = (ph - beta) / (1 - beta); a = self.sk.ankle[side]
        e = 1e-4; k = (1 - beta) / beta
        G0, G0b = self.stance_G(side, 1.0), self.stance_G(side, 1.0 - e)
        G1, G1b = self.stance_G(side, 0.0), self.stance_G(side, e)
        A = lambda G: (G @ np.r_[a, 1.0])[:3]
        # running: the foot leaves the ground slower than the ground moves (else it swings far back) and meets it
        # almost at ground speed (else it lands with a skid)
        tk = g.get('tan', 1.0); tk1 = min(1.0, 0.5 + tk)
        p0, p1 = A(G0), A(G1); m0 = (A(G0) - A(G0b)) / e * k * tk; m1 = (A(G1b) - A(G1)) / e * k * tk1
        pos = hermite(p0, p1, m0, m1, u)
        q0, q1 = self.pitch(1.0), self.pitch(0.0)
        qm0 = (self.pitch(1.0) - self.pitch(1.0 - e)) / e * k; qm1 = (self.pitch(e) - self.pitch(0.0)) / e * k
        pit = hermite(q0, q1, qm0, qm1, u)
        if g['lift'] < 0.1: pit += 8.0 * math.sin(math.pi * u) ** 2          # toe kept up through the swing
        pos = pos + np.array([sx * 0.012 * math.sin(math.pi * u) ** 2, g['kick'] * math.sin(math.pi * u ** 0.6) ** 2 * (1 - u),
                              g['lift'] * math.sin(math.pi * u ** 0.8) ** 2])
        M = np.eye(4); M[:3, :3] = rz(sx * g['toe']) @ rx(-pit); M[:3, 3] = pos - M[:3, :3] @ a
        return M

    def pelvis_params(self, ph):
        g, beta = self.g, self.g['duty']
        bob = g['bob'] * math.cos(4 * math.pi * (ph - beta / 2))
        sway = g['sway'] * math.cos(2 * math.pi * (ph - beta / 2))
        yaw = -g['yaw'] * math.cos(2 * math.pi * ph)
        roll = -g['drop'] * math.cos(2 * math.pi * (ph - 0.14))
        pitch = 0.4 * g['lean'] + 1.0 * math.cos(4 * math.pi * ph)
        fwd = -0.012 * g['lean'] / 10.0
        return np.array([sway, fwd, self.zbase + bob]), yaw, roll, pitch

    def _hips(self, ph):
        P = Pose(self.sk); t, yaw, roll, pitch = self.pelvis_params(ph); pelvis(P, t, yaw, roll, pitch)
        return {s: P.pt('DEF-spine', self.sk.hip[s]) for s in 'LR'}

    def _fit_height(self):
        sk, g = self.sk, self.g
        lo, hi = -0.6, 0.15
        for _ in range(24):
            mid = (lo + hi) / 2; self.zbase = mid; ok = True
            for i in range(self.n):
                ph = i / self.n; H = self._hips(ph)
                for s, off in (('L', 0.0), ('R', 0.5)):
                    pp = (ph - off) % 1.0
                    if pp >= g['duty'] and g['ext'] > 0.9: continue
                    A = (self.foot_G(s, pp) @ np.r_[sk.ankle[s], 1.0])[:3]
                    if np.linalg.norm(A - H[s]) > g['ext'] * (sk.L1[s] + sk.L2[s]): ok = False; break
                if not ok: break
            if ok: lo = mid
            else: hi = mid
        return lo

    def pose(self, ph, arms='swing'):
        sk, g = self.sk, self.g; P = Pose(sk)
        t, yaw, roll, pitch = self.pelvis_params(ph); pelvis(P, t, yaw, roll, pitch)
        for s, off in (('L', 0.0), ('R', 0.5)):
            pp = (ph - off) % 1.0
            leg_ik(P, s, self.foot_G(s, pp), pole=np.array([0.08 * (1 if s == 'L' else -1), -1.0, 0.0]),
                   max_ext=0.99 if pp >= g['duty'] else None)
            # the toes stay flat on the ground while the heel is up, and straighten again early in the swing
            pb = g.get('ball_max', -30.0)
            if pp < g['duty']: p = max(pb, min(0.0, self.pitch(pp / g['duty'])))
            else:
                u = (pp - g['duty']) / (1 - g['duty'])
                p = max(pb, min(0.0, self.pitch(1.0))) * (1 - smooth(u / 0.35)) + max(pb, min(0.0, self.pitch(0.0))) * smooth((u - 0.65) / 0.35)
            P.set('DEF-toe.' + s, rx(p))
        lean = g['lean'] + 1.2 * math.cos(4 * math.pi * ph) * (1 if g['v'] > 3 else 0.3)
        q = dict(chest=(g['chest_yaw'] * math.cos(2 * math.pi * ph), -0.5 * roll, lean),
                 head=(0.0, 0.0, 0.2 * lean))
        q['protract_L'] = 3.0 * math.cos(2 * math.pi * (ph - 0.5)); q['protract_R'] = 3.0 * math.cos(2 * math.pi * ph)
        upper_body(P, q)
        if arms == 'swing':
            lag = 0.04
            for s, off in (('L', 0.5), ('R', 0.0)):
                c = math.cos(2 * math.pi * (ph - off - lag))
                swing = -g['arm'] * c + 0.15 * g['arm']
                fwd = max(0.0, c)
                abd = 4.0 - (6.0 if g["v"] > 3 else 0.0) * fwd       # running: the hands come in toward the midline
                arm_fk(P, s, g['hang'], swing, g['flex'] + g['flex_x'] * fwd, abduct=abd, twist=0.0)
                hand(P, s, curl=g['curl'], thumb=0.4)
        return P

# ---------------------------------------------------------------- standing clips (key poses)
def stand_feet(sk, female, spread=1.0, turn=0.0, back=(0.0, 0.0)):
    out = {}
    for s, sx in (('L', 1), ('R', -1)):
        a = sk.ankle[s]; w = (0.085 if female else 0.115) * spread
        yaw = turn + sx * (6 if female else 9)
        p = rz(turn) @ np.array([sx * w, back[0 if s == 'L' else 1], 0.0])
        M = np.eye(4); M[:3, :3] = rz(yaw); M[:3, 3] = np.array([p[0], p[1], a[2]]) - rz(yaw) @ a
        out[s] = M
    return out

def stand_height(sk, feet, ext=0.99, t_xy=(0, 0), yaw=0.0, roll=0.0):
    lo, hi = -0.4, 0.1
    for _ in range(24):
        mid = (lo + hi) / 2; P = Pose(sk); pelvis(P, (t_xy[0], t_xy[1], mid), yaw, roll, 0.0); ok = True
        for s in 'LR':
            A = (feet[s] @ np.r_[sk.ankle[s], 1.0])[:3]
            if np.linalg.norm(A - P.pt('DEF-spine', sk.hip[s])) > ext * (sk.L1[s] + sk.L2[s]): ok = False
        if ok: lo = mid
        else: hi = mid
    return lo

def idle_pose(sk, t, female, period=8.0):
    feet = stand_feet(sk, female)
    w = math.sin(2 * math.pi * t / period)                      # weight shift: + = on the left leg
    br = math.sin(2 * math.pi * t / 4.0)                        # breath: + = in
    sway = (0.022 if female else 0.016) * w
    roll = -(3.2 if female else 2.2) * w
    z = stand_height(sk, feet, 0.992, (sway, 0), 0, roll) - 0.004 * abs(w)
    P = Pose(sk); pelvis(P, (sway, 0.0, z), yaw=1.2 * w, roll=roll, pitch=1.0)
    for s in 'LR': leg_ik(P, s, feet[s], pole=np.array([0.1 if s == 'L' else -0.1, -1, 0]))
    upper_body(P, dict(chest=(-0.8 * w, -0.45 * roll, 1.0), head=(2.5 * math.sin(2 * math.pi * t / period + 1.0), 0.6 * w, -1.5),
                       breath=1.0 * br, shrug_L=0.8 * br + 0.5, shrug_R=0.8 * br + 0.5))
    for s, sx in (('L', 1), ('R', -1)):
        arm_fk(P, s, 37 if female else 33, 2.0 + 1.2 * math.sin(2 * math.pi * t / period + sx), 20 if female else 14, abduct=3.0)
        hand(P, s, curl=0.35, thumb=0.35)
    return P

def talk_pose(sk, t, female):
    """4 s loop of a man or woman speaking: beat gestures of the right hand, an open gesture of both hands, nods."""
    K = [  # t, (R swing, R abduct, R flex, R twist, L swing, L abduct, L flex, L twist, nod, head yaw, R curl, L curl)
        (0.0, (-10, 2, 95, 60, 0, 0, 18, 0, 0, 2, 0.3, 0.35)),
        (0.55, (-16, 6, 108, 70, 0, 0, 20, 0, -3, 4, 0.2, 0.35)),
        (0.85, (-11, 4, 90, 65, 0, 0, 20, 0, 4, 4, 0.25, 0.35)),
        (1.25, (-17, 7, 106, 72, -2, 1, 22, 0, -2, 1, 0.2, 0.35)),
        (1.55, (-11, 4, 90, 65, -2, 1, 22, 0, 4, 0, 0.25, 0.35)),
        (2.1, (-14, 14, 88, 85, -12, 12, 86, 75, -1, -4, 0.1, 0.15)),
        (2.7, (-12, 16, 84, 88, -12, 14, 82, 80, 3, -5, 0.1, 0.12)),
        (3.3, (-6, 3, 70, 40, -4, 3, 40, 20, 0, -1, 0.3, 0.3)),
    ]
    v = catmull(K, t, period=4.0); k = 0.75 if female else 1.0
    br = math.sin(2 * math.pi * t / 4.0)
    feet = stand_feet(sk, female)
    z = stand_height(sk, feet, 0.992, (0.012, 0), 0, -1.5)
    P = Pose(sk); pelvis(P, (0.012, 0, z), yaw=2.0, roll=-1.5, pitch=1.0)
    for s in 'LR': leg_ik(P, s, feet[s], pole=np.array([0.1 if s == 'L' else -0.1, -1, 0]))
    upper_body(P, dict(chest=(-3.0 + 2 * math.sin(2 * math.pi * t / 4.0), 0.6, 2.0), head=(v[9], 0.0, v[8] - 1.0), breath=0.8 * br,
                       shrug_L=0.6 * br, shrug_R=0.6 * br + 1.0))
    arm_fk(P, 'R', 33 if not female else 36, v[0] * k, v[2], abduct=v[1] * k, twist=v[3])
    arm_fk(P, 'L', 33 if not female else 36, v[4] * k, v[6], abduct=v[5] * k, twist=v[7])
    hand(P, 'R', curl=v[10], thumb=0.2, wrist=(-15 * k, 0)); hand(P, 'L', curl=v[11], thumb=0.25, wrist=(-10 * k, 0))
    return P

def sit_pose(sk, t, female):
    br = math.sin(2 * math.pi * t / 4.0)
    hipz = sk.sole + 0.12
    P = Pose(sk); pelvis(P, (0.0, 0.02, hipz - sk.pelvis_c[2]), pitch=-12.0)
    for s, sx in (('L', 1), ('R', -1)):
        a = sk.ankle[s]
        # the foot lies under the other knee on its outer edge, toes pointing across
        target = np.array([-sx * 0.06, -0.34 + (0.05 if s == 'L' else 0.0), sk.sole + 0.055 + (0.03 if s == 'L' else 0.0)])
        R = rz(-sx * 72) @ ry(sx * 55)
        M = np.eye(4); M[:3, :3] = R; M[:3, 3] = target - R @ a
        leg_ik(P, s, M, pole=np.array([sx * 1.0, -0.25, 0.55]))
    upper_body(P, dict(chest=(0, 0, 4.0), head=(0, 0, 3.0), breath=1.2 * br, shrug_L=1 * br, shrug_R=1 * br))
    for s, sx in (('L', 1), ('R', -1)):
        knee = P.pt('DEF-shin.' + s, sk.knee[s])
        tgt = knee + np.array([-sx * 0.05, 0.06, 0.07])
        arm_ik(P, s, tgt, pole=np.array([sx * 1.0, 0.6, -0.3]), twist=-10)
        hand(P, s, curl=0.3, thumb=0.3, wrist=(10, 0))
    return P

# bow: key poses (archer turned so the left side faces the target; the target is ahead of the character, -y)
BOW_KEYS = {
    #           bow hand (rel. left shoulder), string hand (rel. bow hand or anchor), curls, nod
    'ready': dict(bow=(0.08, -0.40, -0.42), string=('bow', (-0.12, 0.04, 0.05)), curlR=0.55, lift=0.0),
    'set': dict(bow=(0.0, -0.66, -0.02), string=('bow', (-0.06, 0.30, 0.02)), curlR=0.6, lift=0.6),
    'full': dict(bow=(0.0, -0.70, 0.02), string=('anchor', (-0.015, 0.11, -0.02)), curlR=0.6, lift=1.0),
    'loose': dict(bow=(0.0, -0.70, 0.0), string=('anchor', (-0.06, 0.22, 0.02)), curlR=0.08, lift=1.0),
    'follow': dict(bow=(0.01, -0.69, -0.03), string=('anchor', (-0.08, 0.25, 0.0)), curlR=0.1, lift=0.95),
}

def bow_pose(sk, key_a, key_b, u, female, tremble=0.0, breath=0.0, string=1.0, arrow=True):
    """Blend of two bow key poses (u 0..1)."""
    A, B = BOW_KEYS[key_a], BOW_KEYS[key_b]
    lerp = lambda a, b: np.asarray(a, float) * (1 - u) + np.asarray(b, float) * u
    lift = float(lerp(A['lift'], B['lift']))
    turn = -62.0
    feet = stand_feet(sk, female, spread=1.5, turn=turn)
    z = stand_height(sk, feet, 0.985, (0, 0), turn, 0.0)
    P = Pose(sk); pelvis(P, (0.0, 0.0, z), yaw=turn, roll=0.0, pitch=2.0)
    for s in 'LR': leg_ik(P, s, feet[s], pole=rz(turn) @ np.array([0.15 if s == 'L' else -0.15, -1, 0]))
    upper_body(P, dict(chest=(turn - 16.0 * (0.4 + 0.6 * lift), 0.0, 1.0 - 2.0 * lift), head=(-4.0, 6.0 * lift, 2.0 * lift - 1.0),
                       breath=breath, shrug_L=-2.0 * lift, shrug_R=1.0 * lift))
    SL = P.pt('DEF-shoulder.L', sk.shoulder['L'])
    bowp = SL + lerp(A['bow'], B['bow']) * (sk.A1['L'] + sk.A2['L']) / 0.62 * np.array([1, 0.97, 1]) + np.array([0, 0, tremble])
    arm_ik(P, 'L', bowp, pole=np.array([0.5, 0.2, -1.0]), twist=-30)
    hand(P, 'L', curl=0.85, thumb=0.6, wrist=(0, 8))
    headb = 'DEF-spine.006'
    anchor = P.pt(headb, np.array([-0.075, -0.07, sk.head(headb)[2] - 0.055]))      # side of the jaw, under the right cheek
    def string_pos(K):
        ref, off = K['string']
        base = bowp if ref == 'bow' else anchor
        return base + np.asarray(off, float)
    sp = string_pos(A) * (1 - u) + string_pos(B) * u
    arm_ik(P, 'R', sp, pole=np.array([-0.35, 1.0, 0.25 + 0.3 * lift]), twist=20)
    hand(P, 'R', curl=float(lerp(A['curlR'], B['curlR'])), thumb=0.5, wrist=(10 * lift, 0))
    bow_props(P, anchor, string, arrow)
    return P

def bow_clip(name, sk, t, female):
    if name == 'bow_draw':
        if t < 0.35: return bow_pose(sk, 'ready', 'set', smooth(t / 0.35), female)
        u = (t - 0.35) / 0.65; u = 1 - (1 - u) ** 2                     # the pull slows toward the anchor
        return bow_pose(sk, 'set', 'full', u, female)
    if name == 'bow_hold':
        return bow_pose(sk, 'full', 'full', 0.0, female, tremble=0.0015 * math.sin(2 * math.pi * t * 3.0) * math.sin(math.pi * t / 2.0),
                        breath=0.3 * math.sin(2 * math.pi * t / 2.0))
    if name == 'bow_release':
        if t < 0.07: return bow_pose(sk, 'full', 'loose', smooth(t / 0.07) ** 0.5, female, string=float(t < 0.03), arrow=t < 0.03)
        return bow_pose(sk, 'loose', 'follow', smooth((t - 0.07) / 0.63), female, string=0.0, arrow=False)
    raise KeyError(name)

def carry_arms(P, sk, female):
    ch = 'DEF-spine.003'
    for s, sx in (('L', 1), ('R', -1)):
        rest_t = np.array([sx * (0.16 if female else 0.18), -0.33, sk.shoulder[s][2] - 0.30])
        tgt = P.pt(ch, rest_t)
        arm_ik(P, s, tgt, pole=np.array([sx * 0.7, 0.5, -1.0]), twist=-40)
        hand(P, s, curl=0.65, thumb=0.6, wrist=(-15, 0))
        P.set('DEF-shoulder.' + s, P.R.get('DEF-shoulder.' + s, np.eye(3)) @ ry(-sx * 2.0))

# ---------------------------------------------------------------- game skeleton (doc 14 A4), sockets, skirt helpers, props
# The rig has 181 deform bones, most of them the face rig.  The .glb gets a game skeleton: body, arms, legs and fingers
# (the little finger rides on the ring finger), the jaw and the eyes for talking; every other bone's skin weight goes to
# the bone that carries it (face -> head, lower lip / chin / tongue -> jaw, palm -> hand, corrective helpers half to the
# bone above and half to the bone below, as they turn half way).  To that come 8 skirt bones that keep long lower
# garments in one piece, 3 prop sockets and, for an archer, the bow / string / arrow bones.
GAME_KEEP = tuple(['DEF-spine'] + ['DEF-spine.%03d' % i for i in range(1, 7)] + ['DEF-jaw_master', 'DEF-eye.L', 'DEF-eye.R'] +
                  [b % s for s in 'LR' for b in ('DEF-shoulder.%s', 'DEF-upper_arm.%s', 'DEF-upper_arm.%s.001', 'DEF-forearm.%s',
                                                  'DEF-forearm.%s.001', 'DEF-hand.%s')] +
                  ['DEF-%s.%02d.%s' % (f, i, s) for s in 'LR' for f in ('thumb', 'f_index', 'f_middle', 'f_ring') for i in (1, 2, 3)] +
                  [b % s for s in 'LR' for b in ('DEF-thigh.%s', 'DEF-thigh.%s.001', 'DEF-shin.%s', 'DEF-shin.%s.001', 'DEF-foot.%s', 'DEF-toe.%s')])
MERGE_TO = (('DEF-lip.B', 'DEF-jaw_master'), ('DEF-f_pinky.', 'DEF-f_ring.'))     # name prefix -> bone (or prefix) it joins
SKIRT = ('skirt_front', 'skirt_back', 'skirt_L', 'skirt_R')
SOCKETS = ('socket_hand_L', 'socket_hand_R', 'socket_back')
PROPS = ('prop_bow', 'prop_bow_string', 'prop_arrow')
SKIRT_K = dict(front=1.15, back=0.85, side=0.9, own=0.75, hang=0.9, shin=0.8, follow=1.0, reach=90.0, extra=45.0, lap=35.0, wide_ease=0.3)

def game_skeleton(par, keep=GAME_KEEP):
    """par: {DEF bone: parent} (clean hierarchy).  -> (kept bones in order, their parents among the kept bones,
    merge {every DEF bone: [(kept bone, share)]})."""
    kept = [n for n in par if n in keep]
    def up(n):
        p = par.get(n)
        while p is not None and p not in keep: p = par.get(p)
        return p
    gpar = {n: up(n) for n in kept}
    merge = {}
    for n in par:
        if n in keep: merge[n] = [(n, 1.0)]; continue
        to = None
        for pre, dst in MERGE_TO:
            if n.startswith(pre):
                cand = dst + n[len(pre):] if dst.endswith('.') else dst
                if cand in keep: to = [(cand, 1.0)]
        if to is None:
            for pat, (hp, follow) in HELPERS.items():
                for s in 'LR':
                    if n in (pat % s, pat.replace('-helper.', '-helper.front.') % s):
                        a, b = hp.replace('%s', s), follow.replace('%s', s)
                        a = a if a in keep else up(a); b = b if b in keep else up(b)
                        if a and b: to = [(a, 0.5), (b, 0.5)]
        if to is None:
            a = up(n); to = [(a, 1.0)] if a else [('DEF-spine', 1.0)]
        merge[n] = to
    return kept, gpar, merge

def _frame(o, y, z):
    """4x4 bone frame at o: +Y along y, +Z toward z (made perpendicular), X = Y x Z."""
    y = unit(y); z = unit(np.asarray(z, float) - np.dot(z, y) * y)
    M = np.eye(4); M[:3, 0] = np.cross(y, z); M[:3, 1] = y; M[:3, 2] = z; M[:3, 3] = o; return M

def palm_point(sk, s):
    """Middle of the palm of hand s (rest), the palm normal and the hand's long axis."""
    hb = sk.rest['DEF-hand.' + s]; y = hb[:3, 1]; L = float(sk.lengths.get('DEF-hand.' + s, 0.09))
    fm = 'DEF-f_middle.01.' + s; n = sk.rest[fm][:3, 2] if fm in sk.rest else hb[:3, 2]     # fingers curl toward +Z
    n = unit(n - np.dot(n, y) * y)
    return hb[:3, 3] + y * (0.55 * L) + n * 0.022, n, y

def add_game_bones(sk, props=None):
    """Add the sockets, the skirt helpers and (props = {'bow': ..., 'arrow': ...} from char_build) the prop bones to sk.
    Returns the game skeleton: dict(keep, parent, merge, extras, sockets) for build_skeleton / make_clips / the export."""
    kept, gpar, merge = game_skeleton(sk.parent)
    extras = []
    def add(n, par, M, L):
        sk.add(n, par, M, L); extras.append(n); gpar[n] = par
    doc = {}
    for s in 'LR':
        p, nrm, y = palm_point(sk, s)
        add('socket_hand_' + s, 'DEF-hand.' + s, _frame(p, y, nrm), 0.06)
        doc['socket_hand_' + s] = 'middle of the %s palm; +Y along the fingers, +Z out of the palm, a grip runs along X' % ('left' if s == 'L' else 'right')
    c3 = sk.rest['DEF-spine.003']; up = c3[:3, 1]; back = unit(np.array([0, 1.0, 0]) - np.dot([0, 1.0, 0], up) * up)
    add('socket_back', 'DEF-spine.003', _frame(c3[:3, 3] + up * 0.09 + back * 0.13, up, back), 0.1)
    doc['socket_back'] = 'between the shoulder blades, 13 cm behind the spine; +Y up the back, +Z backward (quiver, sheathed sword, bow)'
    # skirt helpers: from the hip joints (sides) / the hip centre (front, back) down to the knee, a second bone to the hem
    c = sk.pelvis_c; kz = (sk.knee['L'][2] + sk.knee['R'][2]) / 2; Lu = float(c[2] - kz)
    down = np.array([0, 0, -1.0])
    for n, o, z in (('skirt_front', c + np.array([0, -0.06, 0]), np.array([0, -1.0, 0])), ('skirt_back', c + np.array([0, 0.06, 0]), np.array([0, 1.0, 0])),
                    ('skirt_L', sk.hip['L'], np.array([1.0, 0, 0])), ('skirt_R', sk.hip['R'], np.array([-1.0, 0, 0]))):
        add(n, 'DEF-spine', _frame(o, down, z), Lu)
        add(n + '.001', n, _frame(o + down * Lu, down, z), Lu)
    props = props or {}
    if props.get('skirt'): sk.skirt_prof = props['skirt']; sk._skirt_tol = None
    if props.get('bow'):
        b = props['bow']; par = 'socket_back'
        add('prop_bow', par, _frame(b['grip'], b['up'], b['fwd']), 0.3)
        sk.bow_len = float(b.get('length', 1.25)); sk.bow_brace = float(b.get('brace', 0.21))
        add('prop_bow_string', 'prop_bow', _frame(np.asarray(b['grip']) - unit(b['fwd']) * b['brace'], b['up'], b['fwd']), 0.2)
        if props.get('arrow'):
            a = props['arrow']; add('prop_arrow', par, _frame(a['nock'], a['dir'], a['up']), a['length'])
        doc['prop_bow'] = 'the bow (grip at the bone head, +Y up the bow, +Z toward the target): on the back, in the left hand in bow_draw / bow_hold / bow_release'
    return dict(keep=kept, parent=gpar, merge=merge, extras=extras, sockets=doc, props={k: v for k, v in props.items() if k != 'skirt'})

def skirt_weights(sk, X):
    """Skin weights of a long lower garment (dhoti, skirt) on the skirt bones, for rest points X (n,3), and how much of
    them to use (0 at the waist, where the body's own weights stay, 1 from just below the hip joints down).  Around the
    body: front panel, back panel and the two sides blend as cos^2 / sin^2 of the angle; down the leg the upper bones give
    way to the lower (hem) bones around the knee.  -> (bone names, W (n,8), blend (n,))"""
    X = np.asarray(X, float); c = sk.pelvis_c
    zh = (sk.hip['L'][2] + sk.hip['R'][2]) / 2; zk = (sk.knee['L'][2] + sk.knee['R'][2]) / 2
    u = (zh - X[:, 2]) / max(zh - zk, 1e-3)
    sm = lambda x: (lambda y: y * y * (3 - 2 * y))(np.clip(x, 0, 1))
    blend = sm((u + 0.1) / 0.4); low = np.clip((u - 0.45) / 1.1, 0, 1)
    ph = np.degrees(np.arctan2(X[:, 0] - c[0], -(X[:, 1] - c[1])))       # 0 front, 90 left side, +-180 back
    tri = lambda a: np.clip(1 - np.abs((ph - a + 180) % 360 - 180) / 90.0, 0, 1)   # straight blend: even stretch round the body
    pan = {'front': tri(0), 'back': tri(180), 'L': tri(90), 'R': tri(-90)}
    names, cols = [], []
    for k in ('front', 'back', 'L', 'R'):
        names += ['skirt_' + k, 'skirt_%s.001' % k]; cols += [pan[k] * (1 - low), pan[k] * low]
    W = np.stack(cols, 1); W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    return names, W, blend

def pose_from_D(sk, D):
    """Pose whose bones have the rest -> posed transforms D {bone: 4x4} (a rig's pose); skirt bones follow the legs."""
    P = Pose(sk)
    for b in sk.order:
        if b in D: P.set_D(b, np.asarray(D[b], float))
    skirt_helpers(P)
    return P

def rot_between(a, b):
    a, b = unit(a), unit(b); ax = np.cross(a, b); sn = np.linalg.norm(ax); cs = float(np.dot(a, b))
    if sn < 1e-9: return np.eye(3)
    return rot(ax / sn, math.degrees(math.atan2(sn, cs)))

def _sag(d):
    """Forward swing (deg) of a direction in pelvis axes: 0 straight down, + forward (-y)."""
    return math.degrees(math.atan2(-d[1], -d[2]))

# leg sample points for the skirt clearance: (bone, fraction from head to tail, leg radius in m)
LEG_SAMPLES = (('thigh', 0.35, 0.075), ('thigh', 0.7, 0.062), ('thigh', 1.0, 0.052), ('shin', 0.35, 0.05), ('shin', 0.7, 0.042),
               ('shin', 1.0, 0.036))
PANEL_AZ = {'front': 0.0, 'L': 90.0, 'back': 180.0, 'R': -90.0}

def _tri(az, a, width=90.0):
    return np.clip(1 - np.abs((az - a + 180) % 360 - 180) / width, 0, 1)

def skirt_profile_default(sk):
    """Cloth radius round the pelvis axis when the garment was not measured (anim tests): a dhoti close round the legs."""
    zh = float(sk.pelvis_c[2]); z = np.array([sk.sole, zh])
    return dict(z=z, r={'front': np.array([0.13, 0.13]), 'back': np.array([0.13, 0.13]), 'L': np.array([0.17, 0.17]), 'R': np.array([0.17, 0.17])},
                hem=float(sk.sole + 0.35))

def _prof_r(prof, az, z):
    """Cloth radius at azimuths az (deg, 0 front, 90 left) and heights z (rest frame) from the measured profile."""
    out = np.zeros(len(az)); wsum = np.zeros(len(az))
    for k, a in PANEL_AZ.items():
        w = _tri(az, a); out += w * np.interp(z, prof['z'], prof['r'][k]); wsum += w
    return out / np.maximum(wsum, 1e-9)

def _leg_points(P):
    """Leg sample points in the pelvis frame (rest axes, as if the pelvis had not moved) and their radii."""
    sk = P.sk; Di = np.linalg.inv(P.D('DEF-spine')); Q, rho = [], []
    for s in 'LR':
        for bone, u, r in LEG_SAMPLES:
            a, b = (sk.hip[s], sk.knee[s]) if bone == 'thigh' else (sk.knee[s], sk.ankle[s])
            bn = 'DEF-%s.%s' % (bone, s)
            if bone == 'thigh' and u > 0.5 and 'DEF-thigh.%s.001' % s in sk.rest: bn = 'DEF-thigh.%s.001' % s
            if bone == 'shin' and u > 0.5 and 'DEF-shin.%s.001' % s in sk.rest: bn = 'DEF-shin.%s.001' % s
            w = P.pt(bn, a + (b - a) * u); Q.append((Di @ np.r_[w, 1.0])[:3]); rho.append(r)
    return np.array(Q), np.array(rho)

def _unrot(Q, h, Ru, Lu, Rl):
    """Points Q (pelvis frame) taken back through a two-bone panel (upper turn Ru about h, lower world turn Rl about the
    turned knee joint) to where the cloth that covers them was made.  -> (rest points, on the lower bone?)"""
    Jr = h + np.array([0.0, 0.0, -Lu]); Jp = h + Ru @ (Jr - h)
    q1 = h + (Q - h) @ Ru; low = q1[:, 2] < Jr[2]
    q2 = Jr + (Q - Jp) @ Rl
    return np.where(low[:, None], q2, q1), low

def _outside(Q, rho, prof, c, w, tol=0.0, margin=0.012):
    """How far each point (rest frame, with its radius) sticks out of the cloth (m, > 0: outside), less tol (how far
    it already sticks out standing: the leg radii are rough), for the points that the panel covers (w > 0); points below
    the hem or above the hips do not count."""
    az = np.degrees(np.arctan2(Q[:, 0] - c[0], -(Q[:, 1] - c[1])))
    r = np.hypot(Q[:, 0] - c[0], Q[:, 1] - c[1]) + rho + margin
    v = r - _prof_r(prof, az, Q[:, 2]) - tol
    ok = (w > 0.05) & (Q[:, 2] > prof['hem'] + 0.02) & (Q[:, 2] < prof['z'][-1])
    return np.where(ok, v * np.maximum(w, 0.05), -1.0)

def _solve(cands, cost, base, per_deg=0.0004):
    """The candidate turn with the least leg left outside the cloth (sum of how far the points stick out, m), plus a
    small price for every degree away from base (the turn the legs' swing alone asks for)."""
    m = np.array([float(cost(a)) + per_deg * abs(a - base) for a in cands])
    return float(cands[int(np.argmin(m))])

def skirt_helpers(P):
    """Skirt bones from the legs: the front panel swings with the leg that is furthest forward, the back panel with the
    one furthest back, each side half way between its own thigh and the middle of the two panels, and out with its
    thigh; the lower (hem) bones hang back toward the vertical (so the hem stays about as wide as the cloth at the knees)
    and follow a shin that is ahead of them.  So the cloth between the legs moves as one piece instead of being torn
    apart, and the turn is shared round the body instead of piling up between two panels.
    On top of that every panel turns just as far as it must to keep the legs inside the cloth: the knees and shins are
    taken back through the panel's turn to where the cloth was made and must lie inside the garment's measured radius
    (sk.skirt_prof, from char_build; a wide skirt needs to swing less than a close dhoti).  Seated, the front panel lies
    over the crossed shins and its hem falls to the ground in front of them, the sides over the knees."""
    sk = P.sk
    if 'skirt_front' not in sk.rest: return
    K = SKIRT_K; Rp = P.Rw('DEF-spine'); sw, shin, dl = {}, {}, {}
    prof = getattr(sk, 'skirt_prof', None) or skirt_profile_default(sk)
    for s in 'LR':
        d0 = unit(sk.knee[s] - sk.hip[s]); d = Rp.T @ (P.Rw('DEF-thigh.' + s) @ d0); dl[s] = (d0, d)
        sw[s] = _sag(d) - _sag(d0)
        e0 = unit(sk.ankle[s] - sk.knee[s]); e = Rp.T @ (P.Rw('DEF-shin.' + s) @ e0)
        shin[s] = (_sag(e) - _sag(e0)) if -e[2] > 0.5 else None          # only a shin that hangs down pushes the cloth
    Q, rho = _leg_points(P); c = sk.pelvis_c
    if getattr(sk, '_skirt_tol', None) is None:          # how far the rough leg samples stick out of the cloth standing
        Q0, _ = _leg_points(Pose(sk)); sk._skirt_tol = np.maximum(_outside(Q0, rho, prof, c, np.ones(len(Q0))), 0.0)  # w = 1: plain metres
    tol = sk._skirt_tol
    azq = np.degrees(np.arctan2(Q[:, 0] - c[0], -(Q[:, 1] - c[1])))
    Lu = float(sk.lengths.get('skirt_front', 0.4))
    # seated (hips near the ground): the thighs go out to the sides, the front panel lies over the lap instead of
    # following them up to the horizontal; the clearance below lifts it just over the crossed shins
    hz = float(np.mean([P.pt('DEF-thigh.' + s, sk.hip[s])[2] for s in 'LR'])) - sk.sole
    seat = smooth((0.45 - hz / (sk.L1['L'] + sk.L2['L'])) / 0.2)
    # how far the panels may turn past the swing to keep the legs in: a wide skirt (hem radius well past the legs) all
    # the way, a dhoti close round the legs only seated (walking, it would tear the narrow cloth apart for little gain);
    # a wide skirt also need not swing as far as the legs do
    wide = smooth((float(np.mean([prof['r'][k][0] for k in PANEL_AZ])) - 0.18) / 0.08)
    extra = K['extra'] * max(wide, seat) + 30.0 * seat
    follow = K['follow'] * (1 - K['wide_ease'] * wide)
    f = min(max(sw['L'], sw['R'], 0.0) * K['front'], 95.0) * follow
    f = f * (1 - seat) + K['lap'] * seat
    b = min(sw['L'], sw['R'], 0.0) * K['back'] * follow
    ang = {}
    out = lambda Q2, ww: np.maximum(_outside(Q2, rho, prof, c, ww, tol), 0.0).sum()
    for n, a0, sgn in (('skirt_front', f, 1.0), ('skirt_back', b, -1.0)):
        h = sk.head(n); w = _tri(azq, 0.0 if sgn > 0 else 180.0, K['reach'])
        pick = max if sgn > 0 else min
        sh = [v * K['shin'] for v in (shin['L'], shin['R']) if v is not None]
        def low_of(a):                     # the hem bone: back toward the vertical, pushed on by a shin ahead of it
            low = a * (1 - K['hang'])
            if sh: low = pick(low, pick(sh)) if sgn > 0 else max(-30.0, pick(low, 0.5 * pick(sh)))
            return min(low, a + 10.0) if sgn > 0 else low
        # upper bone: the turn that leaves the least of the legs outside (the hem bone as the swing alone would put it)
        top = min(a0 + extra, 105.0) if sgn > 0 else max(a0 - extra, -80.0)
        cands = np.arange(a0, top, sgn) if (top - a0) * sgn > 1 else np.array([a0])
        a = _solve(cands, lambda x: out(_unrot(Q, h, rx(-x), Lu, rx(-low_of(x)))[0], w), a0)
        l0 = low_of(a)
        a_l = np.arange(l0, l0 + extra * sgn, sgn) if extra > 1 else np.array([l0])
        low = _solve(a_l, lambda x: out(*(lambda q, lw: (q, w * lw))(*_unrot(Q, h, rx(-a), Lu, rx(-x)))), l0)
        P.set(n, rx(-a)); P.set(n + '.001', rx(-(low - a))); ang[n] = a
    # sides: half their own thigh, half the middle of the front and back panels (the leg slides along under a side
    # panel), and out to the side with the thigh, and further out if a knee would come through
    mid = (ang['skirt_front'] + ang['skirt_back']) / 2
    for s, sx in (('L', 1.0), ('R', -1.0)):
        n = 'skirt_' + s; h = sk.head(n); w = _tri(azq, 90.0 * sx, K['reach'])
        d0, d = dl[s]; lat0 = math.asin(max(-1.0, min(1.0, d0[0])))
        lat_t = lat0 + K['side'] * (math.asin(max(-1.0, min(1.0, d[0]))) - lat0)
        sg = math.radians(_sag(d0) + K['own'] * sw[s] + (1 - K['own']) * mid)
        def R_of(lam):
            lat = lat_t + sx * math.radians(lam)
            tgt = np.array([math.sin(lat), -math.cos(lat) * math.sin(sg), -math.cos(lat) * math.cos(sg)])
            return rot_between(d0, tgt)
        def cost_u(lam):
            R = R_of(lam); return out(_unrot(Q, h, R, Lu, R @ rpow(R, -K['hang']))[0], w)
        lam = _solve(np.arange(0.0, extra, 1.0), cost_u, 0.0) if extra > 1 else 0.0
        R = R_of(lam)
        def cost_l(t):                     # t = 0: the hem bone hangs back toward the vertical, 1: straight on
            q, lw = _unrot(Q, h, R, Lu, R @ rpow(R, -K['hang'] * (1 - t))); return out(q, w * lw)
        t = _solve(np.arange(0.0, 1.0 + 1e-9, 0.05), cost_l, 0.0, per_deg=0.01) if extra > 1 else 0.0
        P.set(n, R); P.set(n + '.001', rpow(R, -K['hang'] * (1 - t)))
    # nothing goes through the ground (sitting): a bone whose cloth would be below the soles at its end (the cloth stands
    # out from the bone by the garment's radius there) is raised outward, toward and if need be past the horizontal
    zmin = sk.sole + 0.012; c = sk.pelvis_c
    for n in SKIRT:
        k = n.split('_', 1)[1]
        for bn in (n, n + '.001'):
            Rw = P.Rw(bn); y0 = sk.rest[bn][:3, 1]; z0 = sk.rest[bn][:3, 2]; h = P.pt(bn, sk.head(bn))
            L = min(float(sk.lengths.get(bn, 0.3)), max(0.03, float(sk.head(bn)[2] - prof['hem'])))     # as far as the cloth goes
            e0 = sk.head(bn) + y0 * L
            r = float(_prof_r(prof, np.array([PANEL_AZ[k]]), np.array([e0[2]]))[0]) - abs(float(np.dot(sk.head(n)[:2] - c[:2], unit(z0[:2]))))
            r = max(r, 0.0)
            def low(R_): return float((h + R_ @ y0 * L)[2] + r * (R_ @ z0)[2]), float((h + R_ @ y0 * L)[2])
            zc = zmin + 0.3 * r                    # the folds stand out past the measured (lower quartile) radius
            if low(Rw)[1] >= zmin - (r if r > 0.05 else 0.0) and low(Rw)[0] >= zc: continue
            # out the way the cloth faces (a wide skirt spreads round the sitter), or for cloth close round the bone (a
            # dhoti's back panel) on the way the bone already leans (tucked under the seat, as the cloth is sat on)
            d = Rw @ y0; o = Rw @ z0; o[2] = 0.0; dh = np.array([d[0], d[1], 0.0])
            if r < 0.05 and np.linalg.norm(dh) > 1e-3: o = dh
            if np.linalg.norm(o) < 1e-3: o = dh
            o = unit(o); R2 = Rw
            for ph in np.linspace(math.asin(max(-1.0, min(1.0, d[2]))), math.radians(35.0), 60):
                d2 = o * math.cos(ph) + np.array([0, 0, math.sin(ph)]); R2 = rot_between(d, d2) @ Rw
                lc, lb = low(R2)
                if lc >= zc and lb >= zmin - (r if r > 0.05 else 0.0): break
            P.set_world(bn, R2)

def bow_off_ground(P, clear=0.05):
    """A bow carried on the back (prop_bow at its rest place on socket_back) whose lower tip would go into the ground
    (sitting, crouching) is turned about the axis through the back, flat against the back like a sword worn across it,
    until both tips are clear of the ground: the bow stays on the back, only more slanted (the way it already leans)."""
    sk = P.sk
    if 'prop_bow' not in sk.rest or 'prop_bow' in P.R or 'prop_bow' in P.t: return
    L = float(getattr(sk, 'bow_len', 1.25)); brace = float(getattr(sk, 'bow_brace', 0.21)); zmin = sk.sole + clear
    rest = sk.rest['prop_bow']; g0 = rest[:3, 3]; y0, z0 = rest[:3, 1], rest[:3, 2]
    tips = [g0 + y0 * (k * L / 2) - z0 * brace for k in (1, -1)]
    def low(D): return min(float((D @ np.r_[t, 1.0])[2]) for t in tips)
    D0 = P.D('prop_bow')
    if low(D0) >= zmin: return
    side = 1.0 if y0[0] * z0[1] - y0[1] * z0[0] >= 0 else -1.0      # turn the way the bow already leans
    best = None
    for k in (1.0, -1.0):
        for deg in range(2, 92, 2):
            R = rot(z0, k * side * deg); K = np.eye(4); K[:3, :3] = R; K[:3, 3] = g0 - R @ g0
            if low(D0 @ K) >= zmin:
                if best is None or deg < best[0]: best = (deg, R)
                break
    if best is None: best = (90, rot(z0, side * 90.0))
    P.set('prop_bow', best[1])

def bow_props(P, anchor, string=1.0, arrow=True):
    """Bow in the left hand (grip in the palm, arrow line from the jaw anchor through the bow hand, top canted a little to
    the archer's right), the string's middle pulled to the right hand's fingers once they are behind it, the arrow on the
    string resting on the bow hand (hidden by scale 0 once loosed: the game spawns the flying arrow)."""
    sk = P.sk
    if 'prop_bow' not in sk.rest: return
    gL, _, _ = palm_point(sk, 'L'); G = P.pt('DEF-hand.L', gL)
    fwd = unit(G - anchor); upw = unit(np.array([0, 0, 1.0]) - fwd[2] * fwd)
    upw = rot(fwd, -7.0) @ upw
    F = _frame(G, upw, fwd); P.set_D('prop_bow', F @ np.linalg.inv(sk.rest['prop_bow']))
    Db = P.D('prop_bow'); rs = sk.rest['prop_bow_string'][:3, 3]; mid = (Db @ np.r_[rs, 1.0])[:3]
    fi = 'DEF-f_index.02.R'; S = P.pt(fi, sk.head(fi)) if fi in sk.rest else P.pt('DEF-hand.R', palm_point(sk, 'R')[0])
    d = S - mid; along = -float(d @ fwd); w = smooth(along / 0.04) * string
    T = np.eye(4); T[:3, 3] = d * w
    P.set_D('prop_bow_string', T @ Db)
    if 'prop_arrow' in sk.rest:
        nock = mid + d * w; rest = sk.rest['prop_arrow']
        A = _frame(nock, unit(G + upw * 0.025 - nock), upw)
        M = A @ np.linalg.inv(rest)
        if not arrow:
            Sc = np.eye(4); Sc[:3, :3] *= 1e-3; Sc[:3, 3] = nock - nock * 1e-3; M = Sc @ M
        P.set_D('prop_arrow', M)

# ---------------------------------------------------------------- clip table and sampling
def clip_table(female):
    sfx = '_f' if female else '_m'
    out = {}
    for c in CLIP_ORDER:
        if c in CLIP_GAIT: out[c] = dict(loop=True, gait=CLIP_GAIT[c] + sfx)
        elif c == 'idle': out[c] = dict(loop=True, seconds=8.0, speed=0.0)
        elif c == 'talk': out[c] = dict(loop=True, seconds=4.0, speed=0.0)
        elif c == 'sit_cross': out[c] = dict(loop=True, seconds=4.0, speed=0.0)
        elif c == 'bow_draw': out[c] = dict(loop=False, seconds=1.0, speed=0.0)
        elif c == 'bow_hold': out[c] = dict(loop=True, seconds=2.0, speed=0.0)
        elif c == 'bow_release': out[c] = dict(loop=False, seconds=0.7, speed=0.0)
    return out

def sample_clip(sk, name, female, scale=1.0):
    """All frames of one clip: (list of Pose, meta).  Loops have frames 0..n with frame n equal to frame 0."""
    spec = clip_table(female)[name]
    if 'gait' in spec:
        G = Gait(sk, GAITS[spec['gait']], scale)
        poses = []
        for i in range(G.n + 1):
            P = G.pose((i % G.n) / G.n, arms='none' if name == 'carry' else 'swing')
            if name == 'carry': carry_arms(P, sk, female)
            helpers(P); poses.append(P)
        meta = dict(loop=True, frames=G.n, seconds=round(G.T, 4), speed=round(G.v * scale, 4), stride=round(G.stride * scale, 4),
                    duty=G.g['duty'], gait=spec['gait'])
        return poses, meta
    n = int(round(spec['seconds'] * FPS)); poses = []
    for i in range(n + 1):
        t = (i % n if spec['loop'] else i) / FPS
        if name == 'idle': P = idle_pose(sk, t, female)
        elif name == 'talk': P = talk_pose(sk, t, female)
        elif name == 'sit_cross': P = sit_pose(sk, t, female)
        else: P = bow_clip(name, sk, t, female)
        helpers(P); poses.append(P)
    return poses, dict(loop=spec['loop'], frames=n, seconds=round(n / FPS, 4), speed=0.0)

def animated_bones(sk):
    keep = []
    for b in sk.order:
        if b.startswith(('DEF-spine', 'DEF-thigh', 'DEF-shin', 'DEF-foot', 'DEF-toe', 'DEF-shoulder', 'DEF-upper_arm', 'DEF-forearm',
                         'DEF-hand', 'DEF-f_', 'DEF-thumb', 'DEF-elbow-helper', 'DEF-knee-helper', 'DEF-pelvis-helper')):
            keep.append(b)
    return keep

def clip_curves(sk, poses, bones, parent=None):
    """{bone: (quaternions (n,4) with continuous sign, locations (n,3), scales (n,))} of the Blender pose-bone basis;
    parent: the exported skeleton's hierarchy when it is not the full one (game skeleton)."""
    out = {}
    for b in bones:
        Q = np.zeros((len(poses), 4)); Lc = np.zeros((len(poses), 3)); Sc = np.ones(len(poses))
        for i, P in enumerate(poses):
            M = P.basis(b) if parent is None else P.basis(b, parent.get(b))
            sc = float(np.cbrt(np.linalg.det(M[:3, :3]))); q = quat(M[:3, :3] / sc)
            if i and np.dot(q, Q[i - 1]) < 0: q = -q
            Q[i] = q; Lc[i] = M[:3, 3]; Sc[i] = sc
        out[b] = (Q, Lc, Sc)
    return out

# ---------------------------------------------------------------- Blender
def skeleton_from_rig(rig, body=None):
    """Skeleton (rest data of the clean DEF hierarchy) from a Rigify rig object, with the heel and sole from the body mesh."""
    bones = {b.name: (b.parent.name if b.parent else None) for b in rig.data.bones}
    par = clean_parents(bones)
    rest = {n: np.array(rig.data.bones[n].matrix_local) for n in par}
    sole = None; heel = None
    if body is not None:
        try:
            heel = {}
            co = np.array([v.co[:] for v in body.data.vertices])
            for s in 'LR':
                vg = body.vertex_groups.get('DEF-foot.' + s)
                if vg is None: continue
                w = np.zeros(len(co))
                for v in body.data.vertices:
                    for g in v.groups:
                        if g.group == vg.index: w[v.index] = g.weight
                F = co[w > 0.5]
                if len(F) < 20: continue
                sole = float(F[:, 2].min()) if sole is None else min(sole, float(F[:, 2].min()))
                low = F[F[:, 2] < F[:, 2].min() + 0.03]
                heel[s] = float(low[:, 1].max()) - 0.015
        except Exception as e:
            print('anim: heel from mesh failed', e); heel = None
    return Skeleton(rest, par, sole=sole, heel=heel, lengths={n: rig.data.bones[n].length for n in par}), par

def build_skeleton(rig, name='skeleton', sk=None, game=None):
    """A new armature with only the DEF bones of rig, in the clean hierarchy, same rest matrices, no constraints.
    With game (add_game_bones()): only the game skeleton's bones, plus its sockets, skirt and prop bones (rest from sk)."""
    import bpy, mathutils
    bones = {b.name: (b.parent.name if b.parent else None) for b in rig.data.bones}
    par = clean_parents(bones)
    if game is not None: par = {n: game['parent'][n] for n in game['keep'] + game['extras']}
    arm = bpy.data.armatures.new(name); ob = bpy.data.objects.new(name, arm)
    (rig.users_collection[0] if rig.users_collection else bpy.context.scene.collection).objects.link(ob)
    ob.parent = rig.parent; ob.matrix_parent_inverse = rig.matrix_parent_inverse.copy(); ob.matrix_basis = rig.matrix_basis.copy()
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.selected_objects: o.select_set(False)
    ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.edit_bones
    for n in par:
        b = eb.new(n)
        if n in rig.data.bones:
            src = rig.data.bones[n]
            b.head = src.head_local; b.tail = src.tail_local
            b.matrix = src.matrix_local.copy(); b.length = max(src.length, 1e-3)
        else:
            b.head = (0, 0, 0); b.tail = (0, 0.1, 0)
            b.matrix = mathutils.Matrix(sk.rest[n].tolist()); b.length = max(sk.lengths.get(n, 0.1), 1e-3)
        b.use_deform = not n.startswith('socket_'); b.bbone_segments = 1
    for n, p in par.items():
        if p: eb[n].parent = eb[p]; eb[n].use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in ob.pose.bones: pb.rotation_mode = 'QUATERNION'
    return ob

def keyed_bones(sk, game=None):
    """(bones with keys, bones whose location is keyed, bones whose scale is keyed)."""
    bones = animated_bones(sk) + [b for b in sk.order if b.startswith(('skirt_', 'prop_'))]
    if game is not None: bones = [b for b in bones if b in game['parent']]
    loc = [b for b in bones if b == 'DEF-spine' or b.startswith('prop_')]
    return bones, loc, [b for b in bones if b == 'prop_arrow']

def make_clips(skel_ob, sk, female, scale=1.0, names=CLIP_ORDER, game=None):
    """Key every clip as its own action on skel_ob (in an NLA track named after the clip).  Returns the metadata.
    game: the game skeleton of add_game_bones() (keys are relative to its parents)."""
    import bpy
    sc = bpy.context.scene; sc.render.fps = FPS; sc.render.fps_base = 1.0
    if skel_ob.animation_data is None: skel_ob.animation_data_create()
    ad = skel_ob.animation_data
    bones, loc_b, scl_b = keyed_bones(sk, game)
    bones = [b for b in bones if b in skel_ob.pose.bones]
    LINEAR = bpy.types.Keyframe.bl_rna.properties['interpolation'].enum_items['LINEAR'].value
    meta = {}; import time
    for name in names:
        t0 = time.time()
        poses, m = sample_clip(sk, name, female, scale)
        cur = clip_curves(sk, poses, bones, game['parent'] if game else None)
        act = bpy.data.actions.new(name); act.use_fake_user = True
        n = len(poses); fr = np.arange(n, dtype=np.float32)
        for b in bones:
            Q, Lc, Sc = cur[b]
            for path, arr, cnt in (('rotation_quaternion', Q, 4), ('location', Lc, 3), ('scale', np.repeat(Sc[:, None], 3, 1), 3)):
                if path == 'location' and b not in loc_b: continue
                if path == 'scale' and b not in scl_b: continue
                for k in range(cnt):
                    fc = act.fcurves.new('pose.bones["%s"].%s' % (b, path), index=k, action_group=b)
                    fc.keyframe_points.add(n)
                    co = np.empty(2 * n, np.float32); co[0::2] = fr; co[1::2] = arr[:, k]
                    fc.keyframe_points.foreach_set('co', co)       # one key on every frame, straight lines between them
                    fc.keyframe_points.foreach_set('interpolation', [LINEAR] * n)
                    fc.update()
        act.use_frame_range = True; act.frame_start = 0; act.frame_end = n - 1
        act.use_cyclic = bool(m['loop'])
        tr = ad.nla_tracks.new(); tr.name = name
        st = tr.strips.new(name, 0, act); st.name = name; tr.mute = True
        meta[name] = m
        print('anim: %-12s %3d frames %5.2f s  speed %.2f m/s%s  (%.1f s)' % (name, m['frames'], m['seconds'], m['speed'], '  loop' if m['loop'] else '', time.time() - t0))
    ad.action = None
    return meta

def foot_pivots_world(sk, mw):
    """Heel and ball points of both feet in glTF world axes (x, z, -y) for the foot-slide check."""
    out = {}
    for s in 'LR':
        for k, p in (('heel', sk.heel[s]), ('ball', sk.ball[s])):
            w = np.array(mw) @ np.r_[p, 1.0]
            out['%s_%s' % (k, s)] = [round(float(w[0]), 5), round(float(w[2]), 5), round(float(-w[1]), 5)]
    return out
