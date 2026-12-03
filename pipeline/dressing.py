"""Street dressing for the play view: townspeople, oxen, a bullock cart, pots, baskets, firewood, hay, garlands (torana),
flag standards (dhvaja), a shrine tree on a brick platform, shade trees.  Everything goes into the city's mesh builder."""
import math, random
D = random.Random(77)          # own generator: the city layout (and so the city map) does not change

# ---------------------------------------------------------------- shapes
def ell(cx, cy, cz, rx, ry, rz, n=10, m=6, tilt=0.0, p=1.0):
    """Ellipsoid; tilt turns it about the y axis (nose up or down); p below 1 makes it boxy like a pillow."""
    v = [(0, 0, -1)]
    for j in range(1, m):
        t = -math.pi / 2 + math.pi * j / m
        for i in range(n): v.append((math.cos(t) * math.cos(2 * math.pi * i / n), math.cos(t) * math.sin(2 * math.pi * i / n), math.sin(t)))
    v.append((0, 0, 1)); f = []
    for i in range(n): f.append((0, 1 + (i + 1) % n, 1 + i))
    for j in range(m - 2):
        for i in range(n): a = 1 + j * n + i; b = 1 + j * n + (i + 1) % n; f.append((a, b, b + n, a + n))
    top = len(v) - 1
    for i in range(n): f.append((top, 1 + (m - 2) * n + i, 1 + (m - 2) * n + (i + 1) % n))
    c, s = math.cos(tilt), math.sin(tilt); out = []
    q = lambda t: math.copysign(abs(t) ** p, t)
    for (x, y, z) in v:
        x, y, z = q(x) * rx, q(y) * ry, q(z) * rz; out.append((cx + x * c + z * s, cy + y, cz - x * s + z * c))
    return out, f

def limb(p0, p1, r0, r1=None, n=7):
    """Tapered round bar between two points (arm, leg, pole, log, rope piece)."""
    r1 = r0 if r1 is None else r1
    ax = (p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]); L = math.sqrt(sum(a * a for a in ax)) or 1e-6; ax = tuple(a / L for a in ax)
    up = (0, 0, 1) if abs(ax[2]) < 0.9 else (1, 0, 0)
    u = (ax[1] * up[2] - ax[2] * up[1], ax[2] * up[0] - ax[0] * up[2], ax[0] * up[1] - ax[1] * up[0]); ul = math.sqrt(sum(a * a for a in u)); u = tuple(a / ul for a in u)
    w = (ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0])
    v = []
    for (p, r) in ((p0, r0), (p1, r1)):
        for i in range(n):
            a = 2 * math.pi * i / n; ca, sa = math.cos(a) * r, math.sin(a) * r
            v.append((p[0] + u[0] * ca + w[0] * sa, p[1] + u[1] * ca + w[1] * sa, p[2] + u[2] * ca + w[2] * sa))
    f = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    return v, f

def chain(pts, r0, r1=None, n=7):
    """Limbs through a list of points with the radius going from r0 to r1."""
    r1 = r0 if r1 is None else r1; V = []; F = []
    for i in range(len(pts) - 1):
        a = r0 + (r1 - r0) * i / (len(pts) - 1); b = r0 + (r1 - r0) * (i + 1) / (len(pts) - 1)
        v, f = limb(pts[i], pts[i + 1], a, b, n); k = len(V); V += v; F += [tuple(j + k for j in fc) for fc in f]
    return V, F

def lathe(profile, x=0.0, y=0.0, z=0.0, s=1.0, n=14):
    """Turned shape (pot, jar, basket) from a list of (height, radius)."""
    v = []; f = []
    for (h, r) in profile:
        for i in range(n): v.append((x + r * s * math.cos(2 * math.pi * i / n), y + r * s * math.sin(2 * math.pi * i / n), z + h * s))
    for j in range(len(profile) - 1):
        for i in range(n): a = j * n + i; b = j * n + (i + 1) % n; f.append((a, b, b + n, a + n))
    f.append(tuple(range(n - 1, -1, -1)))
    return v, f

MATKA = [(0.0, 0.07), (0.03, 0.17), (0.10, 0.25), (0.19, 0.28), (0.28, 0.26), (0.35, 0.19), (0.39, 0.12), (0.42, 0.115), (0.45, 0.16), (0.46, 0.15), (0.43, 0.10)]
JAR = [(0.0, 0.14), (0.05, 0.22), (0.25, 0.30), (0.50, 0.31), (0.68, 0.24), (0.76, 0.16), (0.80, 0.15), (0.84, 0.19), (0.85, 0.18), (0.80, 0.13)]
BOWL = [(0.0, 0.07), (0.02, 0.13), (0.07, 0.19), (0.12, 0.21), (0.125, 0.20), (0.07, 0.17), (0.03, 0.10)]
BASKET = [(0.0, 0.17), (0.02, 0.2), (0.16, 0.27), (0.2, 0.28), (0.2, 0.26), (0.16, 0.25), (0.14, 0.24)]

def materials(M, tinted):
    M['jute'] = tinted('jute', [(0.20, 0.145, 0.075), (0.25, 0.18, 0.095), (0.16, 0.115, 0.06)], rough=0.95, n2=60, bump=0.5, base_dirt=False, var=(0.8, 1.1))
    M['hay'] = tinted('hay', [(0.40, 0.29, 0.08), (0.34, 0.25, 0.07), (0.46, 0.34, 0.10)], rough=0.95, n2=50, bump=0.9, base_dirt=False, var=(0.75, 1.1))
    M['marigold'] = tinted('marigold', [(0.85, 0.36, 0.02), (0.90, 0.55, 0.03), (0.80, 0.25, 0.02)], rough=0.7, n2=30, bump=0.4, base_dirt=False, var=(0.85, 1.1))
    M['mleaf'] = tinted('mleaf', [(0.07, 0.18, 0.03), (0.10, 0.24, 0.05)], rough=0.6, n2=20, bump=0.2, base_dirt=False, var=(0.8, 1.1))
    M['hair'] = tinted('hair', [(0.015, 0.012, 0.010), (0.03, 0.025, 0.02)], rough=0.5, n2=30, bump=0.3, base_dirt=False, var=(0.8, 1.1))
    M['rope'] = tinted('rope', [(0.33, 0.26, 0.16), (0.28, 0.22, 0.14)], rough=0.95, n2=80, bump=0.5, base_dirt=False, var=(0.85, 1.1))
    M['vermilion'] = tinted('vermilion', [(0.55, 0.05, 0.02), (0.62, 0.10, 0.02)], rough=0.7, n2=20, bump=0.2, base_dirt=False, var=(0.85, 1.05))
    M['white'] = tinted('white', [(0.66, 0.62, 0.54), (0.72, 0.69, 0.62), (0.60, 0.55, 0.46)], rough=0.85, n2=40, bump=0.2, base_dirt=False, var=(0.85, 1.05))
SMOOTH = ('pot', 'cow', 'jute', 'hay', 'marigold', 'hair', 'rope', 'vermilion', 'white')

# ---------------------------------------------------------------- things
def pot(mb, x, y, kind=None, s=1.0, z=0.0):
    kind = kind or D.choice([MATKA, MATKA, JAR, BOWL]); mb.add('pot', *lathe(kind, x, y, z, s * D.uniform(0.85, 1.15)), tint=D.random())

def basket(mb, x, y, s=1.0, fill=True, z=0.0):
    mb.add('jute', *lathe(BASKET, x, y, z, s), tint=D.random())
    if fill:
        k = D.random()
        if k < 0.5:                                    # heap of grain, pulses or spice
            mb.add('goods', *ell(x, y, z + 0.17 * s, 0.245 * s, 0.245 * s, 0.11 * s, 12, 5), tint=D.random())
        else:                                          # fruit or vegetables
            t = D.random()
            for i in range(14):
                a = D.uniform(0, 6.28); r = D.uniform(0, 0.19) * s
                mb.add('goods', *ell(x + r * math.cos(a), y + r * math.sin(a), z + (0.2 + D.uniform(0, 0.05)) * s, 0.05 * s, 0.05 * s, 0.045 * s, 7, 4), tint=t)

def sack(mb, x, y, a=0.0, lying=False, z=0.0):
    if lying: mb.add('jute', *ell(0, 0, z + 0.13, 0.40, 0.25, 0.13, 12, 8, p=0.55), tint=D.random(), frame=(x, y, a))
    else:
        mb.add('jute', *ell(0, 0, z + 0.36, 0.22, 0.19, 0.37, 12, 8, p=0.6), tint=D.random(), frame=(x, y, a)); mb.add('jute', *ell(0, 0, z + 0.76, 0.07, 0.05, 0.08, 6, 4), tint=D.random(), frame=(x, y, a))

def firewood(mb, x, y, a=0.0, n=4, rows=3):
    for r in range(rows):
        for i in range(n - r):
            L = D.uniform(0.75, 1.0); yy = (i - (n - r - 1) / 2) * 0.15 + D.uniform(-0.01, 0.01); zz = 0.07 + r * 0.125
            mb.add('timber', *limb((-L / 2 + D.uniform(-0.05, 0.05), yy, zz), (L / 2, yy + D.uniform(-0.02, 0.02), zz), D.uniform(0.05, 0.07), D.uniform(0.045, 0.065), 6), tint=D.random(), frame=(x, y, a))

def hay(mb, x, y, r=0.9):
    for i in range(5):
        a = D.uniform(0, 6.28); d = D.uniform(0, r * 0.45)
        mb.add('hay', *ell(x + d * math.cos(a), y + d * math.sin(a), r * D.uniform(0.25, 0.42), r * D.uniform(0.55, 0.8), r * D.uniform(0.55, 0.8), r * D.uniform(0.3, 0.55), 12, 6), tint=D.random())

def wheel(mb, fr, y, R_=0.72):
    n = 18; pts = [(R_ * math.cos(2 * math.pi * i / n), y, R_ + R_ * math.sin(2 * math.pi * i / n)) for i in range(n + 1)]
    mb.add('timber', *chain(pts, 0.05, 0.05, 6), tint=0.3, frame=fr)
    for i in range(8):
        a = 2 * math.pi * i / 8; mb.add('timber', *limb((0.1 * math.cos(a), y, R_ + 0.1 * math.sin(a)), ((R_ - 0.03) * math.cos(a), y, R_ + (R_ - 0.03) * math.sin(a)), 0.032, 0.026, 5), tint=0.5, frame=fr)
    mb.add('timber', *limb((0, y - 0.09, R_), (0, y + 0.09, R_), 0.11, 0.09, 8), tint=0.2, frame=fr)

def bullock_cart(mb, x, y, a, box, load=True):
    """Two-wheeled ox cart with spoked wheels, standing on its pole (unyoked)."""
    fr = (x, y, a)
    mb.add('timber', *box(2.3, 1.15, 0.07, 0.82), tint=0.4, frame=fr)
    for sy in (-0.56, 0.56):
        mb.add('timber', *box(2.3, 0.05, 0.05, 1.22, y=sy), tint=0.5, frame=fr)
        for i in range(6): mb.add('timber', *limb((-1.1 + i * 0.44, sy, 0.86), (-1.1 + i * 0.44, sy, 1.24), 0.022, 0.022, 5), tint=0.5, frame=fr)
        wheel(mb, fr, sy * 1.42)
    mb.add('timber', *limb((0, -0.85, 0.72), (0, 0.85, 0.72), 0.045, 0.045, 6), tint=0.3, frame=fr)                 # axle
    mb.add('timber', *limb((-0.3, 0, 0.78), (3.1, 0, 0.12), 0.05, 0.04, 6), tint=0.4, frame=fr)                  # pole, resting on the ground
    mb.add('timber', *limb((2.95, -0.75, 0.18), (2.95, 0.75, 0.18), 0.04, 0.04, 6), tint=0.4, frame=fr)             # yoke
    if load:
        c, s = math.cos(a), math.sin(a)
        for (lx, ly, lz) in ((-0.65, -0.26, 0.86), (-0.62, 0.27, 0.86), (0.2, -0.25, 0.86), (0.22, 0.27, 0.86), (-0.6, 0.0, 1.1), (0.2, 0.02, 1.1)):
            sack(mb, x + lx * c - ly * s, y + lx * s + ly * c, a + D.uniform(-0.12, 0.12), lying=True, z=lz)
        for (lx, ly) in ((0.85, -0.3), (0.9, 0.25)): mb.add('pot', *lathe(MATKA, lx, ly, 0.86, 0.95), tint=D.random(), frame=fr)

def ox(mb, x, y, a, s=1.0, lying=False):
    """Zebu ox: hump, dewlap, horns."""
    fr = (x, y, a); t = D.choice([0.05, 0.3, 0.35, 0.55, 0.6, 0.8]); k = s; dz = -0.55 * k if lying else 0.0
    def A(mat, vf, tint=t): mb.add(mat, [(vx * k, vy * k, vz * k + dz) for vx, vy, vz in vf[0]], vf[1], tint=tint, frame=fr)
    A('cow', ell(0, 0, 1.02, 0.80, 0.33, 0.37, 12, 7)); A('cow', ell(-0.55, 0, 1.06, 0.36, 0.31, 0.36, 10, 6)); A('cow', ell(0.42, 0, 1.38, 0.24, 0.15, 0.2, 9, 5))           # barrel, rump, hump
    A('cow', chain([(0.6, 0, 1.12), (0.95, 0, 1.22), (1.12, 0, 1.24)], 0.24, 0.15, 8)); A('cow', ell(0.78, 0, 0.92, 0.2, 0.05, 0.2, 8, 5))                              # neck, dewlap
    A('cow', ell(1.25, 0, 1.2, 0.24, 0.115, 0.13, 9, 5, tilt=0.5)); A('cow', ell(1.42, 0, 1.08, 0.09, 0.085, 0.075, 8, 4))                                              # head, muzzle
    for sy in (-1, 1):
        A('timber', chain([(1.13, sy * 0.09, 1.31), (1.1, sy * 0.2, 1.45), (1.16, sy * 0.24, 1.6)], 0.035, 0.012, 5), tint=0.9)                                         # horns
        A('cow', ell(1.1, sy * 0.17, 1.25, 0.04, 0.09, 0.05, 6, 4))                                                                                                     # ears
        if lying:
            A('cow', chain([(0.55, sy * 0.2, 0.75), (0.85, sy * 0.24, 0.62), (0.6, sy * 0.26, 0.6)], 0.085, 0.05, 6)); A('cow', chain([(-0.55, sy * 0.24, 0.8), (-0.2, sy * 0.3, 0.62), (-0.5, sy * 0.32, 0.6)], 0.1, 0.05, 6))
        else:
            A('cow', chain([(0.55, sy * 0.19, 0.95), (0.57, sy * 0.19, 0.5), (0.55, sy * 0.19, 0.04)], 0.1, 0.045, 6)); A('cow', chain([(-0.68, sy * 0.2, 1.0), (-0.78, sy * 0.2, 0.52), (-0.72, sy * 0.2, 0.04)], 0.12, 0.045, 6))
    A('cow', chain([(-0.88, 0, 1.25), (-1.0, 0, 0.9), (-0.98, 0, 0.5)], 0.03, 0.015, 5)); A('hair', ell(-0.98, 0, 0.42, 0.04, 0.04, 0.1, 6, 4), tint=0.5)

def villager(mb, x, y, a, kind='man', s=None, carry=None, seated=False, stride=None):
    """A townsperson with arms, legs and clothes, good from about fifteen metres.  Faces local +x."""
    s = s or (D.uniform(0.94, 1.04) if kind == 'man' else D.uniform(0.86, 0.95) if kind == 'woman' else D.uniform(0.55, 0.72))
    fr = (x, y, a); sk = D.random(); c1 = D.random(); c2 = D.random(); dz = -0.62 if seated else 0.0
    st = D.uniform(0.1, 0.24) * D.choice([-1, 1]) if stride is None else stride
    def A(mat, vf, tint): mb.add(mat, [(vx * s, vy * s, max(0.0, (vz + dz)) * s) for vx, vy, vz in vf[0]], vf[1], tint=tint, frame=fr)
    woman = kind == 'woman'
    if seated:                                         # cross-legged on the ground
        for sy in (-1, 1): A('people' if woman else 'white', ell(0.16, sy * 0.17, 0.72, 0.27, 0.15, 0.1, 8, 5), c1 if woman else D.random())
    else:
        for sy, fx in ((-1, st), (1, -st)):
            A('skin', chain([(0, sy * 0.09, 0.92), (fx * 0.55 + 0.03, sy * 0.09, 0.5), (fx, sy * 0.09, 0.07)], 0.075, 0.042, 6), sk)
            A('skin', ell(fx + 0.06, sy * 0.09, 0.04, 0.12, 0.05, 0.04, 6, 4), sk)
    if woman:                                          # wrapped lower garment to the ankle, breast band, shawl over the head or shoulder
        A('people', ell(0, 0, 0.56 if not seated else 0.86, 0.19, 0.21, 0.5 if not seated else 0.2, 10, 6), c1)
        A('people', ell(0.01, 0, 1.24, 0.125, 0.165, 0.2, 9, 6), c1); A('skin', ell(0, 0, 1.05, 0.11, 0.15, 0.1, 8, 4), sk)
        A('people', chain([(0.1, -0.16, 1.02), (0.06, 0.02, 1.3), (-0.04, 0.17, 1.44), (-0.12, 0.16, 1.1), (-0.14, 0.1, 0.7)], 0.07, 0.05, 6), c2)
    else:                                              # dhoti to the knee or calf, bare chest, shoulder cloth
        if not seated: A('white' if D.random() < 0.7 else 'people', ell(0, 0, 0.74, 0.17, 0.2, 0.3, 10, 6), c1)
        A('skin', ell(0, 0, 1.22, 0.125, 0.18, 0.27, 9, 6), sk); A('white', ell(0, 0, 0.98, 0.15, 0.19, 0.07, 9, 4), c1)
        if D.random() < 0.6: A('people', chain([(0.1, -0.17, 0.98), (0.07, 0.0, 1.25), (-0.02, 0.17, 1.45), (-0.11, 0.15, 1.1)], 0.055, 0.045, 6), c2)
    for sy in (-1, 1):                                 # arms
        up = carry in ('pot', 'basket', 'bundle') and sy == 1
        if up: pts = [(0, sy * 0.2, 1.42), (0.06, sy * 0.3, 1.55), (0.03, sy * 0.17, 1.78)]
        elif seated: pts = [(0, sy * 0.2, 1.42), (0.1, sy * 0.24, 1.15), (0.28, sy * 0.14, 1.0)]
        else: pts = [(0, sy * 0.2, 1.42), (-sy * st * 0.25 + 0.02, sy * 0.24, 1.14), (-sy * st * 0.7 + 0.08, sy * 0.21, 0.9)]
        A('skin', chain(pts, 0.047, 0.03, 6), sk); A('skin', ell(pts[2][0], pts[2][1], pts[2][2], 0.04, 0.03, 0.05, 5, 4), sk)
    A('skin', limb((0, 0, 1.44), (0.01, 0, 1.56), 0.05, 0.045, 6), sk); A('skin', ell(0.015, 0, 1.63, 0.1, 0.082, 0.112, 9, 6), sk)                 # neck, head
    top = 1.74
    if woman:
        A('hair', ell(-0.02, 0, 1.655, 0.1, 0.09, 0.105, 8, 5), 0.5); A('hair', ell(-0.12, 0, 1.6, 0.07, 0.065, 0.07, 7, 4), 0.5)                  # hair and bun
        if D.random() < 0.5: A('people', ell(-0.03, 0, 1.67, 0.115, 0.105, 0.105, 8, 5), c2)                                                       # head cloth
    elif kind == 'man' and D.random() < 0.6:
        A('white' if D.random() < 0.5 else 'people', ell(0, 0, 1.71, 0.125, 0.12, 0.075, 9, 5), c2); A('white', ell(0.04, 0.04, 1.77, 0.06, 0.06, 0.05, 6, 4), c2); top = 1.8   # turban
    else:
        A('hair', ell(-0.015, 0, 1.665, 0.098, 0.088, 0.095, 8, 5), 0.5)
        if kind == 'man' and D.random() < 0.5: A('hair', ell(-0.07, 0, 1.75, 0.045, 0.045, 0.04, 6, 4), 0.5)                                       # top knot
    if kind == 'man' and D.random() < 0.4: A('hair', ell(0.08, 0, 1.56, 0.045, 0.06, 0.05, 6, 4), 0.5)                                             # beard
    if carry == 'pot': mb.add('pot', *lathe(MATKA, 0, 0, (top + dz + 0.0) * s, 0.8 * s), tint=D.random(), frame=fr)
    elif carry == 'basket': mb.add('jute', *lathe(BASKET, 0, 0, (top + dz) * s, 0.95 * s), tint=D.random(), frame=fr); mb.add('goods', *ell(0, 0, (top + dz + 0.17) * s, 0.22 * s, 0.22 * s, 0.1 * s, 10, 5), tint=D.random(), frame=fr)
    elif carry == 'bundle': mb.add('hay', *ell(0, 0, (top + dz + 0.2) * s, 0.5 * s, 0.26 * s, 0.22 * s, 10, 6), tint=D.random(), frame=fr)
    elif carry == 'staff': mb.add('timber', *limb((0.3 * s, -0.24 * s, 0.0), (0.2 * s, -0.22 * s, 1.75 * s), 0.016, 0.014, 5), tint=0.5, frame=fr)

def torana(mb, y, half=4.6, h=5.2, sag=0.9):
    """Garland gate across the street: two poles, a sagging rope with marigold strings and mango leaves."""
    for sx in (-1, 1):
        mb.add('timber', *limb((sx * half, y, 0), (sx * half, y, h + 0.3), 0.07, 0.05, 7), tint=0.4); mb.add('gold', *ell(sx * half, y, h + 0.42, 0.08, 0.08, 0.13, 7, 5), tint=0.5)
    n = 30; pts = [(-half + 2 * half * i / n, y, h - sag * math.sin(math.pi * i / n)) for i in range(n + 1)]
    mb.add('rope', *chain(pts, 0.014, 0.014, 4), tint=0.5)
    for i in range(1, n):
        px, _, pz = pts[i]
        if i % 3 == 0:                                 # hanging marigold string
            L = D.uniform(0.35, 0.8)
            for j in range(int(L / 0.075)): mb.add('marigold', *ell(px, y, pz - 0.04 - j * 0.075, 0.042, 0.042, 0.038, 6, 4), tint=D.random())
        else:                                          # mango leaf
            mb.add('mleaf', [(px - 0.035, y, pz), (px + 0.035, y, pz), (px + 0.02, y + 0.01, pz - 0.13), (px, y, pz - 0.2), (px - 0.02, y - 0.01, pz - 0.13)], [(0, 1, 2, 3, 4), (4, 3, 2, 1, 0)], tint=D.random())
        mb.add('marigold', *ell(px, y, pz, 0.045, 0.045, 0.04, 6, 4), tint=D.random())

def dhvaja(mb, x, y, h=7.0, tint=None):
    """Flag standard: tall pole with a long swallow-tailed pennant."""
    mb.add('timber', *limb((x, y, 0), (x, y, h), 0.07, 0.04, 7), tint=0.3); mb.add('gold', *ell(x, y, h + 0.12, 0.07, 0.07, 0.14, 7, 5), tint=0.5)
    n = 8; L = D.uniform(2.2, 3.0); w = 0.75; v = []; f = []; ph = D.uniform(0, 6.28); t = D.random() if tint is None else tint
    for i in range(n + 1):
        u = i / n; dx = u * L; wave = 0.12 * math.sin(ph + u * 7.0) * u; drop = 0.5 * u * u
        v += [(x + dx * 0.25, y + dx + 0.0, h - 0.15 - drop + wave), (x + dx * 0.25, y + dx, h - 0.15 - w * (1 - 0.55 * u) - drop + wave * 0.6)]
    for i in range(n): k = i * 2; f += [(k, k + 2, k + 3, k + 1), (k + 1, k + 3, k + 2, k)]
    mb.add('cloth', v, f, tint=t)

def shrine_tree(mb, x, y, cyl):
    """Sacred tree (chaitya-vriksha) on a round brick platform, with daubed stones, lamps and cloth strips."""
    mb.add('brick', *cyl(1.9, 0.45, 0, 20, x, y, r2=1.8)); mb.add('brick', *cyl(1.45, 0.25, 0.45, 20, x, y, r2=1.4))
    mb.trees.append((x, y, 1.45, 0.02, 0.5))
    for i in range(5):
        a = D.uniform(0, 6.28); r = D.uniform(0.75, 1.15)
        mb.add('vermilion', *ell(x + r * math.cos(a), y + r * math.sin(a), 0.78, 0.09, 0.08, 0.13, 7, 5), tint=D.random())
    for i in range(6):
        a = D.uniform(0, 6.28); mb.add('pot', *lathe(BOWL, x + 1.6 * math.cos(a), y + 1.6 * math.sin(a), 0.45, 0.45), tint=0.1)
    for i in range(9):                                 # marigolds laid at the foot
        a = D.uniform(0, 6.28); r = D.uniform(0.6, 1.3); mb.add('marigold', *ell(x + r * math.cos(a), y + r * math.sin(a), 0.73, 0.06, 0.06, 0.04, 6, 4), tint=D.random())

# ---------------------------------------------------------------- the street
def street(mb, box, cyl):
    """Dresses the royal road between the south gate and the palace (the view of the play screen)."""
    # potter's display, baskets and sacks in front of the stalls
    for (px, py, n) in ((3.3, -42.2, 9), (-3.5, -33.5, 7), (3.6, -29.5, 8), (-3.7, -21.0, 6), (3.7, -12.0, 7), (-3.9, -45.6, 5)):
        for i in range(n): pot(mb, px + D.uniform(-0.75, 0.75), py + D.uniform(-1.1, 1.1))
    for (px, py, n) in ((3.1, -44.6, 4), (-3.3, -38.4, 4), (3.5, -35.6, 3), (-3.6, -27.0, 4), (3.6, -19.5, 4), (-3.4, -9.0, 3), (3.4, -5.0, 3)):
        for i in range(n): basket(mb, px + D.uniform(-0.6, 0.6), py + D.uniform(-0.9, 0.9), D.uniform(0.9, 1.25))
    for (px, py, n) in ((3.9, -39.0, 3), (-4.1, -30.2, 4), (4.0, -24.0, 3), (-4.0, -16.5, 3)):
        for i in range(n): sack(mb, px + D.uniform(-0.4, 0.4), py + D.uniform(-0.7, 0.7), D.uniform(0, 6.28), lying=D.random() < 0.35)
    firewood(mb, -3.6, -42.6, 1.4, 5, 3); firewood(mb, 4.1, -32.3, 1.7, 4, 3); firewood(mb, -4.2, -24.4, 1.5, 5, 4)
    hay(mb, -4.1, -40.3, 0.8); hay(mb, 4.2, -15.8, 1.0)
    # cart and oxen
    bullock_cart(mb, -2.9, -35.2, 1.82, box)
    bullock_cart(mb, 3.0, -7.5, -1.45, box); ox(mb, 2.6, 9.5, -1.9, 0.95)
    ox(mb, 1.5, 17.0, 2.9); ox(mb, -2.4, 24.0, 0.4, lying=True)
    # garland gates, flag standards up to the palace steps
    torana(mb, -26.5); torana(mb, 2.5, half=5.0, h=5.6)
    for i, y in enumerate((9.0, 17.0, 25.0, 33.0)):
        for sx in (-1, 1): dhvaja(mb, sx * 6.2, y, h=7.2 + 0.3 * (i % 2), tint=(0.02 if sx < 0 else 0.3))
    shrine_tree(mb, -3.4, -2.5, cyl)
    # shade trees: behind the camera on the left (dappled shade on the road), behind the stalls, by the palace forecourt
    for (tx, ty, ts) in ((-11.5, -50.0, 1.9), (10.6, -31.0, 1.6), (-11.5, -24.0, 1.5), (12.0, -6.0, 1.8), (-11.5, 6.0, 1.8), (13.0, 22.0, 2.1), (-13.5, 30.0, 2.2), (9.0, -58.0, 1.8)):
        mb.trees.append((tx, ty, ts, D.random() * 0.6, D.random()))
    # townspeople
    for i in range(46):
        y = D.uniform(-8.0, 40.0); x = D.uniform(-4.3, 4.3)
        if abs(x + 3.4) < 2.3 and abs(y + 2.5) < 2.3: continue
        kind = D.choice(['man', 'man', 'man', 'woman', 'woman', 'child'])
        carry = D.choice([None, None, None, 'pot', 'basket', 'bundle', 'staff']) if kind != 'child' else None
        if kind == 'woman' and carry == 'staff': carry = 'pot'
        a = D.choice([1.5708, -1.5708]) + D.uniform(-0.5, 0.5) if D.random() < 0.75 else D.uniform(0, 6.28)
        villager(mb, x, y, a, kind, carry=carry)
        if D.random() < 0.25: villager(mb, x + D.uniform(0.5, 0.8) * D.choice([-1, 1]), y + D.uniform(-0.4, 0.4), a + D.uniform(-0.3, 0.3), D.choice(['man', 'woman', 'child']), stride=0.12)
    for (vx, vy, va) in ((3.9, -11.0, 3.14), (-3.8, -8.2, 0.0), (3.8, -4.2, 3.14), (-3.9, -12.5, 0.0)):
        villager(mb, vx, vy, va + D.uniform(-0.4, 0.4), D.choice(['man', 'woman']), seated=True)       # sellers sitting by their goods
