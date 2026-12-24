"""Outfit / head / prop styles for characters (uses lib_outfit + lib_scene).
The outfit plan (outfit_plan / outfit_style: who wears which colours, cuts and ornaments) is pure Python, so the tests
and the preview can read it without Blender; everything that makes geometry needs bpy."""
import math, os, json, hashlib, random
try:
    import bpy, mathutils, numpy as np
    import lib_scene as L, lib_outfit as O
    V = mathutils.Vector
except ImportError:                                       # no Blender: only the plan functions work
    bpy = mathutils = L = O = V = None
    try: import numpy as np
    except ImportError: np = None
GOLD_B = ((0.50, 0.27, 0.035), (0.72, 0.46, 0.09))
STYLES = {
    'warrior': dict(dhoti=(0.55, 0.47, 0.34), border=((0.16, 0.012, 0.012), (0.55, 0.30, 0.04)), sash=(0.22, 0.012, 0.012), utt=(0.40, 0.11, 0.012),
                    metal='gold', bracer='leather', belt=True, necklace=False, gear='bow', hem=0.36, turban=(0.46, 0.13, 0.015)),
    'royal': dict(dhoti=(0.26, 0.008, 0.016), border=GOLD_B, sash=(0.55, 0.31, 0.03), utt=(0.60, 0.54, 0.42), metal='gold', bracer='gold',
                  belt=False, necklace=True, gear=None, hem=0.27, silk=True, turban=(0.30, 0.01, 0.02), crown=True),
    'forest': dict(dhoti=(0.17, 0.085, 0.03), border=None, sash=(0.06, 0.03, 0.014), utt=None, strap=True, metal=None, bracer='leather',
                   belt=True, necklace=False, gear='bow', hem=0.50, turban=(0.20, 0.11, 0.05)),
    'night': dict(dhoti=(0.010, 0.014, 0.045), border=((0.02, 0.02, 0.03), (0.12, 0.12, 0.16)), sash=(0.03, 0.03, 0.045), utt=(0.012, 0.016, 0.04),
                  metal='steel', bracer='leather', belt=True, necklace=False, gear='bow', hem=0.36, turban=(0.02, 0.025, 0.06)),
    'guard': dict(dhoti=(0.36, 0.13, 0.03), border=((0.05, 0.02, 0.01), (0.5, 0.3, 0.05)), sash=(0.03, 0.06, 0.22), utt=None, strap=True, metal='steel',
                  bracer='leather', belt=True, necklace=False, gear='spear', hem=0.40),
    'minister': dict(dhoti=(0.56, 0.50, 0.40), border=((0.20, 0.02, 0.015), (0.55, 0.32, 0.05)), sash=(0.46, 0.13, 0.015), utt=(0.50, 0.45, 0.36), uttw=0.085,
                     metal=None, bracer=None, belt=False, necklace=True, bead=True, gear=None, hem=0.20),
    'guru': dict(dhoti=(0.60, 0.56, 0.48), border=None, sash=(0.50, 0.20, 0.03), utt=(0.50, 0.20, 0.03), uttw=0.07, metal=None, bracer=None, belt=False,
                 necklace=True, bead=True, gear='bow', hem=0.24),
    'queen': dict(dhoti=(0.012, 0.10, 0.07), border=GOLD_B, sash=(0.30, 0.012, 0.03), utt=None, blouse=(0.30, 0.012, 0.03), metal='gold', bracer=None,
                  belt=False, gold_belt=True, slim_waist=True, bangles=True, necklace=True, one_necklace=True, gear=None, hem=0.07, silk=True),
    'prince': dict(dhoti=(0.12, 0.012, 0.03), border=GOLD_B, sash=(0.02, 0.09, 0.05), utt=(0.55, 0.31, 0.03), metal='gold', bracer='gold', belt=False,
                   necklace=True, gear='mace', hem=0.27, silk=True),
}

# ---------------------------------------------------------------- outfit variety (pure Python; tests/test_characters.py)
# Unstitched cloth only (docs/research/society.txt 6): a lower wrap (antariya / dhoti), an upper wrap (uttariya), for women a
# breast band (stanapatta) or a short fitted bodice (kanchuki), a waist cloth; ornaments by station: nishka neck pieces,
# kundala ear rings, armlets, "gold above all" for the rich, copper, silver, beads, bone and wood for the rest.
# Colours are linear RGB (the renders make them lighter).  The kingdom colours follow docs/design/03-character-roster.md 4.1.
C = dict(
    white=(0.72, 0.70, 0.64), ivory=(0.62, 0.57, 0.45), cream=(0.55, 0.47, 0.34), unbleached=(0.42, 0.36, 0.25),
    crimson=(0.16, 0.005, 0.012), maroon=(0.07, 0.004, 0.008), red=(0.30, 0.012, 0.012), madder=(0.30, 0.05, 0.025),
    rose=(0.30, 0.02, 0.06), lotus=(0.42, 0.10, 0.14), saffron=(0.30, 0.055, 0.003), orange=(0.32, 0.07, 0.003),
    turmeric=(0.50, 0.27, 0.005), yellow=(0.58, 0.40, 0.012), gold=(0.46, 0.25, 0.02), ochre=(0.38, 0.20, 0.04),
    kashaya=(0.36, 0.11, 0.025), rust=(0.25, 0.07, 0.02), parrot=(0.06, 0.22, 0.01), leaf=(0.05, 0.16, 0.02),
    green=(0.012, 0.10, 0.05), teal=(0.01, 0.12, 0.10), peacock=(0.004, 0.07, 0.14), sky=(0.10, 0.22, 0.42),
    blue=(0.03, 0.06, 0.22), indigo=(0.012, 0.02, 0.09), navy=(0.008, 0.012, 0.05), purple=(0.10, 0.01, 0.14),
    violet=(0.14, 0.05, 0.28), plum=(0.12, 0.015, 0.05), brown=(0.17, 0.085, 0.03), earth=(0.28, 0.15, 0.07),
    hide=(0.22, 0.12, 0.06), bark=(0.24, 0.15, 0.07), grey=(0.22, 0.22, 0.22), slate=(0.10, 0.11, 0.13),
    black=(0.018, 0.018, 0.022), silvergrey=(0.45, 0.46, 0.48), woolbrown=(0.20, 0.11, 0.05),
    woolcream=(0.50, 0.44, 0.33), woolrust=(0.30, 0.10, 0.03), palegold=(0.60, 0.50, 0.30), palerose=(0.58, 0.40, 0.36),
    paleblue=(0.42, 0.48, 0.55))
SILVER_B = ((0.30, 0.30, 0.32), (0.70, 0.70, 0.72))
# kingdom: garment colours, accent colours (sash, borders, turban), the metal of the court.  [OURS] for kingdoms the roster
# doc does not colour (Manipura, Kosala, Avanti, Vidarbha, Pragjyotisha, Bahlika, Kamboja, Kalinga, Gandharvas, Nagas).
KINGDOMS = {
    'kuru': (('crimson', 'maroon', 'gold', 'cream'), ('crimson', 'gold', 'red'), 'gold'),
    'pandava': (('white', 'ivory', 'sky'), ('sky', 'blue', 'white'), 'gold'),
    'panchala': (('saffron', 'green', 'orange', 'leaf'), ('saffron', 'green'), 'gold'),
    'matsya': (('leaf', 'cream', 'parrot'), ('leaf', 'green', 'cream'), 'gold'),
    'vrishni': (('yellow', 'blue', 'turmeric'), ('blue', 'yellow', 'peacock'), 'gold'),
    'magadha': (('indigo', 'black', 'navy'), ('indigo', 'black', 'slate'), 'gold'),
    'gandhara': (('woolbrown', 'ochre', 'woolcream', 'woolrust'), ('ochre', 'brown', 'rust'), 'gold'),
    'madra': (('white', 'silvergrey', 'ivory'), ('silvergrey', 'white'), 'silver'),
    'sindhu': (('sky', 'white'), ('sky', 'silvergrey'), 'silver'),
    'trigarta': (('grey', 'red', 'slate'), ('red', 'grey'), 'silver'),
    'anga': (('gold', 'orange', 'turmeric'), ('orange', 'gold'), 'gold'),
    'chedi': (('purple', 'plum', 'gold'), ('purple', 'gold'), 'gold'),
    'manipura': (('madder', 'black', 'rose'), ('black', 'madder'), 'gold'),
    'kosala': (('green', 'cream'), ('green', 'gold'), 'gold'),
    'avanti': (('maroon', 'teal'), ('teal', 'maroon'), 'gold'),
    'vidarbha': (('rose', 'gold', 'cream'), ('rose', 'gold'), 'gold'),
    'pragjyotisha': (('ivory', 'red'), ('red', 'ivory'), 'gold'),
    'bahlika': (('woolrust', 'woolcream'), ('rust', 'cream'), 'silver'),
    'kamboja': (('woolbrown', 'black'), ('rust', 'black'), 'silver'),
    'kalinga': (('teal', 'red'), ('red', 'teal'), 'gold'),
    'gandharva': (('violet', 'ivory'), ('violet', 'silvergrey'), 'silver'),
    'naga': (('teal', 'green'), ('teal', 'gold'), 'gold'),
    'forest': (('brown', 'hide', 'bark', 'earth', 'leaf'), ('earth', 'brown', 'ochre'), None),
    'sages': (('kashaya', 'ochre', 'bark', 'white'), ('kashaya', 'ochre'), None),
    'city': (('cream', 'unbleached', 'ivory', 'madder', 'indigo', 'ochre'), ('madder', 'indigo', 'ochre', 'leaf', 'saffron'), 'copper'),
}
RICH_W = ('crimson', 'maroon', 'purple', 'green', 'indigo', 'saffron', 'turmeric', 'rose', 'lotus', 'teal', 'peacock', 'violet',
          'plum', 'leaf', 'orange', 'blue')
EARTH_W = ('madder', 'indigo', 'ochre', 'unbleached', 'brown', 'rust', 'leaf', 'earth', 'cream', 'blue', 'turmeric')
STATION = {'mourning': 'widow', 'ascetic': 'ascetic', 'elder_queen': 'elder_queen', 'maid': 'maid', 'village_woman': 'village',
           'forest_woman': 'forest', 'naga': 'naga'}
STATION_M = {'royal': 'king', 'prince': 'prince', 'guard': 'soldier', 'suta': 'suta', 'minister': 'minister', 'guru': 'brahmin',
             'ascetic': 'ascetic', 'forest': 'nishada', 'rakshasa': 'forest_warrior', 'naga_chief': 'naga', 'gandhara': 'gandhara',
             'artisan': 'artisan', 'wrestler': 'wrestler', 'krishna': 'krishna', 'balarama': 'balarama', 'karna': 'karna',
             'bhishma_white': 'bhishma', 'gandharva': 'gandharva'}
FIXED_COLOURS = ('widow', 'krishna', 'balarama', 'karna', 'bhishma', 'wrestler', 'naga')   # the style's own colours are the look
# kings' crowns and head dress: the tall tiered mukuta, the lower kirita (an upright band with a pointed front crest and
# a large jewel), a rounded cap-crown with ribs (the north-west: Gandhara, Bahlika, Madra; Magadha's cap of the east), a
# turban with a front knot and a crest jewel (the kings of the Bharhut and Sanchi reliefs).  Each kingdom has its usual
# shapes, the character's id picks one of them.  [OURS] which kingdom wears which.
CROWN_KINDS = ('mukuta', 'kirita', 'cap', 'turban')
CROWNS = {'kuru': ('mukuta', 'mukuta', 'kirita'), 'pandava': ('kirita', 'mukuta'), 'panchala': ('kirita', 'turban'),
          'matsya': ('turban', 'kirita'), 'vrishni': ('mukuta', 'kirita'), 'magadha': ('cap', 'cap', 'mukuta'),
          'gandhara': ('turban', 'cap'), 'madra': ('cap', 'kirita'), 'sindhu': ('turban', 'cap'), 'trigarta': ('cap', 'turban'),
          'anga': ('kirita', 'mukuta'), 'chedi': ('mukuta', 'cap'), 'manipura': ('kirita', 'turban'), 'kosala': ('mukuta', 'kirita'),
          'avanti': ('kirita', 'cap'), 'vidarbha': ('mukuta', 'kirita'), 'pragjyotisha': ('cap', 'mukuta'), 'bahlika': ('cap', 'turban'),
          'kamboja': ('turban',), 'kalinga': ('kirita', 'cap'), 'gandharva': ('kirita',), 'naga': ('kirita',)}
# a veil over the head (the end of the upper cloth drawn up, avagunthana) for married and elder women: chance by station
VEIL = dict(elder_queen=0.65, widow=0.6, queen=0.35, village=0.45)

def _rand(cid, what):
    return random.Random(int(hashlib.md5(('%s:%s' % (what, cid)).encode()).hexdigest()[:12], 16))

def col(x):
    """A colour from a name of C or an [r, g, b] list."""
    if x is None: return None
    if isinstance(x, str): return C[x]
    return tuple(float(v) for v in list(x)[:3])

def _w(r, *pairs):
    """Weighted choice: _w(r, ('a', 3), ('b', 1))."""
    t = sum(w for _, w in pairs); u = r.random() * t
    for v, w in pairs:
        u -= w
        if u <= 0: return v
    return pairs[-1][0]

def _far(a, b, d=0.22):
    """Two colours (names or rgb) that read as different: their distance in display (gamma) space, where the eye judges."""
    A = [v ** (1 / 2.2) for v in col(a)]; B = [v ** (1 / 2.2) for v in col(b)]
    return sum((x - y) ** 2 for x, y in zip(A, B)) ** 0.5 > d

def _other(r, opts, *avoid):
    ok = [o for o in opts if all(a is None or _far(o, a) for a in avoid)]
    return r.choice(ok or list(opts))

def station(c):
    """Station of a roster entry: who the character is in the world, which decides cloth, colours and ornaments."""
    s = c.get('style', ''); cid = c['id']
    if c.get('sex') == 'female':
        return STATION.get(s, 'princess' if float(c.get('age', 30)) < 25 else 'queen')
    if s in ('warrior', 'night'): return 'soldier' if cid.startswith(('p_', 'o_')) else 'noble'
    return STATION_M.get(s, 'noble')

def outfit_plan(c):
    """The outfit of one roster entry: colour names, cloth pattern, cuts and drapes, ornaments.  Seeded by the id (same id
    -> same clothes), shaped by station, kingdom, age and sex, and overridden by the roster's own "outfit" field where the
    epic or tradition is specific (Krishna's yellow cloth and peacock feather, Karna's armour and earrings ...)."""
    cid = c['id']; r = _rand(cid, 'outfit'); st = station(c); fem = c.get('sex') == 'female'; age = float(c.get('age', 30))
    fac = c.get('faction', 'city'); main, acc, kmetal = KINGDOMS.get(fac, KINGDOMS['city'])
    head = c.get('head', ''); ch = r.choice
    P = dict(station=st)
    J = dict(crown=None, necklace=None, neck_metal=None, armlet=None, armlet_style='band', bracer=None, bangles=None, bangle_n=0,
             earrings=None, ear_metal=None, thread=False, feather=None, feather_n=0, kavacha=False, anklets=None, girdle=None)
    gold = kmetal if kmetal in ('gold', 'silver') else 'gold'
    if fem:
        P.update(hem=round(0.05 + 0.03 * r.random(), 3))
        if st in ('queen', 'princess', 'elder_queen'):
            if st == 'elder_queen':
                P['dhoti'] = ch(('ivory', 'palegold', 'palerose', 'paleblue', 'cream', 'woolcream', 'silvergrey'))
                P['blouse'] = _other(r, ('palegold', 'ivory', 'palerose', 'ochre', 'paleblue', 'rust', 'maroon', 'plum', 'teal', 'indigo'), P['dhoti'])
                P['utt_style'] = _w(r, ('shawl', 2), ('L', 2)); P['uttw'] = 0.085
                P['utt'] = _other(r, ('ivory', 'cream', 'palegold', 'white'), P['dhoti'])
                P['pattern'] = _w(r, ('border', 3), ('double', 1)); P['blouse_cut'] = _w(r, ('elbow', 2), ('short', 2))
                J.update(necklace=_w(r, ('chain', 2), ('pearl', 1)), bangles=gold, bangle_n=2, earrings='stud', ear_metal=gold)
            else:
                young = st == 'princess'
                pool = (('lotus', 'parrot', 'turmeric', 'rose', 'sky', 'orange', 'peacock') if young else RICH_W)
                P['dhoti'] = ch(main) if (main[0] in RICH_W and r.random() < 0.45) else ch(pool)
                P['blouse'] = _other(r, ('crimson', 'saffron', 'turmeric', 'green', 'indigo', 'purple', 'rose', 'teal', 'maroon', 'gold',
                                         'peacock', 'parrot', 'orange', 'black', 'ivory'), P['dhoti'])
                P['pattern'] = _w(r, ('border', 3), ('wide', 3), ('double', 2), ('stripes', 1.5), ('bands', 1))
                P['blouse_cut'] = _w(r, ('short', 3), ('cap', 2), ('elbow', 1.5), ('sleeveless', 1.5), ('band', 1))
                P['neck'] = _w(r, ('scoop', 3), ('deep', 1), ('high', 1.5))
                P['blouse_trim'] = gold if r.random() < 0.6 else None
                P['utt_style'] = _w(r, ('L', 4), ('R', 1.5), ('waist', 0.5), (None, 2)); P['uttw'] = round(0.045 + 0.03 * r.random(), 3)
                P['utt'] = _other(r, ('ivory', 'palegold', 'palerose', 'paleblue', 'gold', 'saffron', 'white', 'crimson', 'peacock'),
                                  P['dhoti'], P['blouse'])
                J.update(necklace=_w(r, ('double', 2), ('heavy', 2), ('collar', 1.5), ('pearl', 1.5), ('chain', 1 + 2 * young)),
                         neck_metal=gold, bangles=gold, bangle_n=r.choice((2, 3, 4, 5)), earrings=_w(r, ('drop', 2), ('ring', 1), ('stud', 1)),
                         ear_metal=gold, armlet=gold if r.random() < 0.55 else None, armlet_style=ch(('band', 'double')),
                         girdle=gold if r.random() < 0.7 else _w(r, ('chain', 1), (None, 1)), crown='diadem' if r.random() < 0.3 else None,
                         anklets=gold if (young or r.random() < 0.3) else None)
            P['border'] = ('gold' if gold == 'gold' else 'silver') if r.random() < 0.8 or st == 'elder_queen' else ch(acc)
            P['silk'] = True
        elif st == 'maid':
            P['dhoti'] = ch(('unbleached', 'cream', 'turmeric', 'paleblue', 'palerose', 'leaf', 'ochre'))
            P['blouse'] = _other(r, ('madder', 'indigo', 'ochre', 'leaf', 'rust', 'cream', 'turmeric'), P['dhoti'])
            P['border'] = _other(r, ('madder', 'indigo', 'rust', 'leaf', 'black'), P['dhoti'])
            P['pattern'] = _w(r, ('border', 2), ('stripes', 1), ('bands', 1)); P['blouse_cut'] = _w(r, ('short', 2), ('cap', 2))
            P['utt_style'] = _w(r, ('waist', 2), ('L', 1), (None, 1)); P['utt'] = _other(r, EARTH_W, P['dhoti'], P['blouse'])
            J.update(bangles=_w(r, ('lac', 2), ('shell', 2)), bangle_n=r.choice((2, 3)), necklace=_w(r, ('seed', 1), ('clay', 1), (None, 1)),
                     earrings=_w(r, ('ring', 1), ('stud', 1)), ear_metal='copper', anklets=_w(r, ('silver', 1), (None, 2)))
        elif st == 'village':
            P['hem'] = round(0.09 + 0.05 * r.random(), 3)
            P['dhoti'] = ch(EARTH_W)
            P['blouse'] = _other(r, ('unbleached', 'indigo', 'madder', 'ochre', 'cream', 'black', 'rust', 'leaf'), P['dhoti'])
            P['border'] = _other(r, ('madder', 'indigo', 'black', 'rust', 'ochre', 'cream'), P['dhoti'])
            P['pattern'] = _w(r, ('stripes', 2), ('checks', 1), ('border', 2), ('bands', 1.5), ('plain', 1))
            P['pattern_col'] = _other(r, ('madder', 'indigo', 'black', 'cream', 'ochre', 'rust'), P['dhoti'])
            P['blouse_cut'] = _w(r, ('band', 2), ('short', 2), ('cap', 1.5)); P['utt_style'] = _w(r, ('waist', 2), ('L', 2), (None, 1))
            P['utt'] = _other(r, EARTH_W, P['dhoti'], P['blouse'])
            J.update(bangles=_w(r, ('shell', 2), ('lac', 2), ('copper', 1)), bangle_n=r.choice((1, 2, 3)),
                     necklace=_w(r, ('seed', 1), ('clay', 1), ('wood', 1), (None, 1.5)), earrings=_w(r, ('ring', 1), ('stud', 1), (None, 1)),
                     ear_metal=_w(r, ('copper', 1), ('silver', 1)))
        elif st == 'forest':
            P.update(hem=round(0.28 + 0.06 * r.random(), 3), dhoti=ch(('hide', 'brown', 'bark', 'earth', 'leaf')), silk=False)
            P['blouse'] = _other(r, ('hide', 'bark', 'brown', 'leaf', 'black'), P['dhoti']); P['blouse_cut'] = 'band'
            P['border'] = None; P['pattern'] = _w(r, ('plain', 2), ('bands', 1)); P['pattern_col'] = ch(('ochre', 'black', 'madder'))
            J.update(necklace=_w(r, ('bone', 2), ('seed', 2), ('wood', 1)), armlet=_w(r, ('cord', 2), ('bead', 1), ('bone', 1)),
                     bangles=_w(r, ('wood', 1), ('bone', 1), (None, 1)), bangle_n=2, feather='forest' if r.random() < 0.5 else None,
                     feather_n=r.choice((1, 2)), earrings=_w(r, ('bone', 1), ('wood', 1), (None, 1)), anklets=_w(r, ('cord', 1), (None, 1)))
        elif st == 'ascetic':
            P.update(dhoti=ch(('kashaya', 'ochre', 'saffron')), blouse=None, blouse_cut='band', border=None, pattern='plain',
                     utt_style='shawl', utt=ch(('kashaya', 'ochre')), uttw=0.085, silk=False)
            P['blouse'] = P['dhoti']
            J.update(necklace='mala')
        elif st == 'naga':
            P['pattern'] = _w(r, ('border', 1), ('wide', 1)); P['blouse_cut'] = _w(r, ('short', 1), ('band', 1))
            J.update(necklace='pearl', armlet='gold', armlet_style='coil', bangles='gold', bangle_n=3, earrings='drop', ear_metal='gold',
                     girdle='gold')
        elif st == 'widow':                                           # white, no ornaments (the roster's mourning style)
            P['utt_style'] = _w(r, ('L', 2), ('shawl', 1)); P['blouse_cut'] = _w(r, ('elbow', 1), ('short', 1))
            P['pattern'] = 'plain'
        P.setdefault('utt_style', None)
    else:
        P['hem'] = None
        if st in ('king', 'prince'):
            king = st == 'king'; old = age >= 70
            P['dhoti'] = ch(main) if r.random() < 0.65 else ch(('crimson', 'maroon', 'purple', 'indigo', 'saffron', 'gold', 'cream', 'ivory', 'green'))
            P['border'] = 'gold' if gold == 'gold' else 'silver'
            P['pattern'] = _w(r, ('border', 3), ('wide', 2), ('double', 2), ('stripes', 0.7))
            P['sash'] = _other(r, acc + ('gold', 'crimson', 'saffron', 'green', 'blue'), P['dhoti'])
            P['utt'] = _other(r, ('ivory', 'palegold', 'white', 'gold') + acc, P['dhoti'], P['sash'])
            P['utt_style'] = _w(r, ('L', 4), ('R', 1.5), ('shawl', 2.5 if old else 0.5), (None, 1.5)); P['uttw'] = round(0.05 + 0.035 * r.random(), 3)
            P['hem'] = round(0.18 + 0.08 * r.random(), 3); P['silk'] = True
            if king:
                J.update(crown=crown_kind(c) if head == 'crown' else None, necklace=_w(r, ('heavy', 3), ('collar', 2), ('double', 1)),
                         armlet=gold, armlet_style=_w(r, ('band', 1), ('double', 1), ('coil', 1)), bracer=_w(r, (gold, 2), (None, 2)),
                         earrings=_w(r, ('kundala', 1), ('ring', 2), ('drop', 1)), thread=r.random() < 0.4)
            else:
                J.update(crown='circlet' if head == 'crown' else None, necklace=_w(r, ('chain', 2), ('double', 2), ('pearl', 1)),
                         armlet=gold, armlet_style=ch(('band', 'double')), bracer=_w(r, (gold, 1), ('leather', 2), (None, 1)),
                         earrings=_w(r, ('ring', 2), ('stud', 1), (None, 1)))
            J.update(neck_metal=gold, ear_metal=gold)
        elif st in ('noble', 'soldier'):
            vet = age >= 40
            if st == 'noble':
                P['dhoti'] = ch(main) if r.random() < 0.4 else ch(('cream', 'ivory', 'unbleached', 'white', 'ochre', 'cream'))
                P['border'] = _other(r, acc + ('gold', 'madder', 'indigo'), P['dhoti']); P['pattern'] = _w(r, ('border', 3), ('double', 1), ('stripes', 1), ('bands', 1))
                P['sash'] = _other(r, acc + ('crimson', 'saffron', 'indigo', 'green', 'gold'), P['dhoti'])
                P['utt_style'] = _w(r, ('L', 3), ('R', 1.5), ('waist', 1), (None, 1)); P['hem'] = round(0.28 + 0.1 * r.random(), 3)
                P['utt'] = _other(r, acc + ('saffron', 'ivory', 'gold', 'crimson', 'indigo', 'leaf'), P['dhoti'], P['sash'])
                arm = _w(r, ('gold', 3), ('silver', 2), ('copper', 1.5), ('bronze', 1.5), ('bead', 0.7), (None, 0.7))
                J.update(armlet=arm, armlet_style=_w(r, ('band', 3), ('double', 1), ('coil', 1)), bracer=_w(r, ('leather', 4), (arm or 'leather', 1), (None, 1.5)),
                         necklace=_w(r, (None, 2), ('chain', 2), ('double', 1), ('wood', 0.7), ('mala', 0.5)), neck_metal=arm if arm in ('gold', 'silver', 'copper', 'bronze') else 'gold',
                         earrings=_w(r, ('ring', 2), (None, 2), ('stud', 1)), ear_metal=arm if arm in ('gold', 'silver', 'copper', 'bronze') else 'gold')
            else:                                                     # soldiers, guards, captains: little or no metal
                P['dhoti'] = ch(('unbleached', 'cream', 'earth', 'ochre', 'unbleached', 'slate', 'rust') + main[:1])
                P['border'] = _other(r, acc + ('madder', 'indigo', 'black'), P['dhoti']); P['pattern'] = _w(r, ('border', 3), ('plain', 1), ('stripes', 1), ('bands', 1))
                P['sash'] = ch(acc)                                   # the kingdom colour: who is who in a crowd
                P['utt_style'] = _w(r, (None, 3), ('waist', 1), ('L', 1 + vet)); P['utt'] = _other(r, EARTH_W + acc, P['dhoti'], P['sash'])
                P['hem'] = round(0.36 + 0.1 * r.random(), 3); P['silk'] = False
                arm = _w(r, (None, 3), ('copper', 1.5 + vet), ('cord', 1.5), ('iron', 1), ('silver', 0.5 * vet))
                J.update(armlet=arm, bracer=_w(r, ('leather', 4), (None, 1)), necklace=_w(r, (None, 4), ('wood', 1), ('seed', 0.5), ('chain', 0.6 * vet)),
                         neck_metal='copper', earrings=_w(r, (None, 3), ('ring', 1)), ear_metal='copper')
        elif st in ('suta', 'artisan', 'gandhara'):
            if st == 'gandhara':
                P['dhoti'] = ch(('woolbrown', 'ochre', 'woolcream', 'woolrust', 'slate', 'cream'))
                P['utt'] = _other(r, ('woolcream', 'woolrust', 'woolbrown', 'ochre', 'slate', 'cream'), P['dhoti'])
                P['utt_style'] = _w(r, ('shawl', 2), ('L', 2), ('R', 1)); P['uttw'] = 0.09
                P['sash'] = _other(r, ('rust', 'brown', 'ochre', 'black', 'woolcream'), P['dhoti'], P['utt'])
                P['pattern'] = _w(r, ('stripes', 1.5), ('checks', 1), ('border', 1)); P['pattern_col'] = _other(r, ('rust', 'black', 'woolcream', 'ochre'), P['dhoti'])
                m = 'gold' if age >= 45 and c.get('roles') and 'boss' in c['roles'] else _w(r, ('silver', 2), ('gold', 1))
                J.update(necklace=_w(r, ('chain', 2), ('heavy', 1), ('double', 1)), neck_metal=m, earrings=_w(r, ('ring', 2), ('drop', 1)), ear_metal=m,
                         armlet=_w(r, (m, 1), (None, 1)))
            else:
                P['dhoti'] = ch(('unbleached', 'cream', 'ochre', 'paleblue', 'earth', 'madder', 'cream') if st == 'suta' else ('unbleached', 'earth', 'ochre', 'brown', 'rust', 'slate'))
                P['sash'] = _other(r, acc + ('madder', 'indigo', 'ochre', 'leaf'), P['dhoti'])
                P['border'] = _other(r, ('madder', 'indigo', 'black', 'rust') + acc, P['dhoti'])
                P['pattern'] = _w(r, ('border', 2), ('stripes', 1), ('bands', 1), ('plain', 1))
                P['utt_style'] = _w(r, (None, 2), ('waist', 1), ('L', 1)); P['utt'] = _other(r, EARTH_W, P['dhoti'], P['sash'])
                J.update(armlet=_w(r, (None, 2), ('copper', 1.5), ('cord', 1), ('silver', 0.5)), bracer='leather' if st == 'suta' else _w(r, ('leather', 1), (None, 1)),
                         necklace=_w(r, (None, 2), ('wood', 1), ('seed', 0.5), ('chain', 0.5)), neck_metal='copper',
                         earrings=_w(r, (None, 2), ('ring', 1)), ear_metal=_w(r, ('copper', 1), ('silver', 1)))
            if not c.get('turban_col') and head == 'turban':
                P['turban'] = _other(r, ('cream', 'unbleached', 'ochre', 'madder', 'indigo', 'white', 'woolcream', 'rust') + acc, P['dhoti'])
        elif st in ('minister', 'brahmin'):
            P['dhoti'] = ch(('white', 'ivory', 'cream', 'white', 'unbleached'))
            P['border'] = _other(r, ('madder', 'gold', 'saffron', 'indigo') + acc, P['dhoti']) if r.random() < 0.7 else None
            P['pattern'] = 'border' if P['border'] else 'plain'
            if st == 'brahmin':
                P['utt'] = ch(('saffron', 'kashaya', 'ochre', 'white', 'ivory', 'palegold')); P['utt_style'] = _w(r, ('L', 3), ('shawl', 1.5))
                P['sash'] = _other(r, ('saffron', 'kashaya', 'ochre', 'cream', 'white'), P['utt']); P['hem'] = round(0.22 + 0.08 * r.random(), 3)
                J.update(thread=True, necklace=_w(r, ('mala', 3), ('wood', 1)), earrings=_w(r, (None, 2), ('ring', 1)), ear_metal='gold')
            else:
                P['utt'] = _other(r, ('ivory', 'palegold', 'saffron', 'white', 'cream') + acc, P['dhoti']); P['utt_style'] = _w(r, ('L', 2), ('shawl', 1.5), ('R', 1))
                P['sash'] = _other(r, acc + ('saffron', 'madder', 'gold', 'indigo'), P['dhoti'], P['utt']); P['hem'] = round(0.18 + 0.06 * r.random(), 3)
                m = gold if r.random() < 0.6 else 'silver'
                J.update(thread=r.random() < 0.5, necklace=_w(r, ('mala', 2), ('chain', 2), ('pearl', 1)), neck_metal=m,
                         earrings=_w(r, ('ring', 2), ('drop', 1), (None, 1)), ear_metal=m, armlet=_w(r, (None, 2), (m, 1)))
            P['uttw'] = round(0.06 + 0.03 * r.random(), 3)
            if not c.get('turban_col') and head == 'turban':
                P['turban'] = ch(('white', 'ivory', 'cream', 'saffron', 'palegold') if st == 'brahmin' else ('white', 'ivory', 'saffron', 'cream') + acc)
        elif st == 'ascetic':
            P['dhoti'] = ch(('bark', 'kashaya', 'ochre', 'hide')); P['sash'] = _other(r, ('kashaya', 'ochre', 'bark', 'hide'), P['dhoti'])
            P['pattern'] = 'plain'; P['utt_style'] = _w(r, (None, 2), ('L', 1)); P['utt'] = _other(r, ('kashaya', 'ochre', 'hide'), P['dhoti'])
            J.update(necklace='mala', thread=r.random() < 0.6, earrings=_w(r, (None, 2), ('wood', 1)))
        elif st in ('nishada', 'forest_warrior'):
            if st == 'nishada':
                P['dhoti'] = ch(('hide', 'brown', 'bark', 'earth', 'leaf', 'ochre')); P['sash'] = _other(r, ('madder', 'ochre', 'black', 'leaf', 'brown'), P['dhoti'])
                P['pattern'] = _w(r, ('plain', 2), ('bands', 1)); P['pattern_col'] = _other(r, ('ochre', 'black', 'madder'), P['dhoti'])
                P['hem'] = round(0.44 + 0.08 * r.random(), 3); P['border'] = None
            J.update(necklace=_w(r, ('bone', 3), ('seed', 1), ('wood', 1)), armlet=_w(r, ('cord', 2), ('bone', 1), ('bead', 1), ('iron', 1 if st == 'forest_warrior' else 0)),
                     bracer=_w(r, ('leather', 1), (None, 1)), feather='forest' if r.random() < (0.7 if st == 'nishada' else 0.3) else None,
                     feather_n=r.choice((1, 2, 3)), earrings=_w(r, ('bone', 2), ('wood', 1), (None, 1)))
            if not c.get('turban_col') and head == 'turban':
                P['turban'] = ch(('earth', 'leaf', 'brown', 'madder', 'ochre'))
        elif st == 'naga':
            J.update(necklace=_w(r, ('pearl', 1), ('chain', 1)), neck_metal='gold', armlet='gold', armlet_style='coil', earrings='drop', ear_metal='gold', bracer='leather')
        elif st == 'wrestler':
            J.update(armlet=_w(r, ('cord', 1), (None, 1)))
        elif st in ('krishna', 'balarama', 'gandharva', 'karna'):
            J.update(crown='mukuta' if head == 'crown' else None, necklace='heavy', neck_metal='gold', armlet='gold', armlet_style='double',
                     bracer='gold', earrings='kundala', ear_metal='gold')
            if st == 'gandharva': J.update(neck_metal='silver', necklace='pearl', ear_metal='silver', earrings='drop', crown='circlet' if head == 'crown' else None)
        elif st == 'bhishma':
            J.update(armlet='silver', bracer='leather', necklace=None, earrings='ring', ear_metal='silver', thread=True)
        P.setdefault('utt_style', 'L' if st not in ('soldier', 'suta', 'artisan', 'nishada', 'forest_warrior', 'wrestler', 'naga') else None)
    if J['crown'] == 'turban' and not c.get('turban_col'):         # a crowned king's turban: a rich or a white cloth
        P['turban'] = _other(_rand(cid, 'crown_turban'), acc + ('white', 'ivory', 'saffron', 'crimson', 'gold'), P.get('dhoti'))
    if fem:                                                       # a veil over the head for married and elder women
        rv = _rand(cid, 'veil'); pv = VEIL.get(st, 0.0) * (1.0 if st not in ('queen', 'village') or age >= 38 else 0.0)
        if rv.random() < pv:
            P['veil'] = 'white' if st == 'widow' else (P.get('utt') if P.get('utt_style') in ('shawl', 'L', 'R') and P.get('utt') else
                                                         rv.choice(('ivory', 'palegold', 'cream') if st != 'village' else EARTH_W))
            P['veil_border'] = None if st == 'widow' else P.get('border')
            if J['crown'] in ('diadem', 'circlet'): J['crown'] = None
    if st in FIXED_COLOURS:                                       # keep the roster style's colours: they are the character
        for k in ('dhoti', 'blouse', 'utt', 'sash', 'border', 'turban'): P.pop(k, None)
    if J['thread'] and P.get('utt_style') == 'L': P['utt_style'] = 'R'     # the sacred thread on the left shoulder stays in sight
    P['jewels'] = J
    o = c.get('outfit') or {}                                     # the roster's own choices win
    for k, v in o.items():
        if k in J: J[k] = v
        else: P[k] = v
    if P.get('veil') and 'veil_border' not in P: P['veil_border'] = None
    return P

def crown_kind(c):
    """Which crown a crowned king wears: one of his kingdom's usual shapes (CROWNS), picked by his id."""
    opts = CROWNS.get(c.get('faction', ''), ('mukuta', 'kirita', 'cap'))
    return _rand(c['id'], 'crown').choice(opts)

def outfit_style(c, base):
    """A wardrobe style dict (for dress()) from a base style and the character's outfit plan."""
    P = outfit_plan(c); st = dict(base); fem = c.get('sex') == 'female'
    for k in ('dhoti', 'sash', 'utt', 'blouse', 'turban', 'pattern_col', 'veil'):
        if k in P: st[k] = col(P[k])
    def border_of(b):
        return None if b is None else GOLD_B if b == 'gold' else SILVER_B if b == 'silver' else \
            (tuple(col(x) for x in b) if isinstance(b, (list, tuple)) and len(b) == 2 and not isinstance(b[0], (int, float)) else
             (tuple(v * 0.45 for v in col(b)), col(b)))
    if 'border' in P: st['border'] = border_of(P['border'])
    if P.get('veil'): st['veil_border'] = border_of(P.get('veil_border'))
    for k in ('pattern', 'utt_style', 'uttw', 'blouse_cut', 'neck', 'blouse_trim', 'silk', 'station'):
        if k in P: st[k] = P[k]
    if P.get('hem') is not None: st['hem'] = P['hem']
    if st.get('pattern') in ('stripes', 'checks') and 'pattern_col' not in P and st.get('border'): st['pattern_col'] = st['border'][1]
    if st.get('pattern') in (None, 'plain'): st['border'] = None if st.get('pattern') == 'plain' else st.get('border')
    if st.get('utt_style') and not st.get('utt'): st['utt'] = st.get('sash')
    if fem and not st.get('blouse'): st['blouse'] = st.get('sash')
    if fem and st.get('blouse_cut') == 'band': st['slim_waist'] = st.get('slim_waist', True)
    st['jewels'] = dict(P['jewels'])
    # what he carries follows the things the roster gives him: a priest or a physician has no bow because warriors'
    # teachers have one, and a prince known for his bow does not carry a mace
    have = ' '.join(str(x) for x in (c.get('props') or [])).lower()
    if have:
        if st.get('gear') == 'bow' and c.get('style') == 'guru' and 'bow' not in have.replace('bowl', ''): st['gear'] = None
        if st.get('gear') == 'mace' and not any(k in have for k in ('mace', 'club', 'pestle')): st['gear'] = 'bow' if 'bow' in have else None
    return st

def outfit_signature(c):
    """What makes an outfit look like itself (for the variety checks): colours, pattern, drape, cut and ornaments."""
    P = outfit_plan(c); J = P['jewels']
    return (c.get('sex'), c.get('style'), P.get('dhoti'), P.get('blouse'), P.get('utt'), P.get('utt_style'), P.get('sash'), P.get('pattern'),
            P.get('blouse_cut'), str(P.get('border')), J['crown'], J['necklace'], J['armlet'], J['bracer'], J['earrings'], J['thread'],
            J['bangles'], J['feather'], J['kavacha'], P.get('veil'))

_ROSTER = None
def roster_entry(cid):
    global _ROSTER
    if _ROSTER is None:
        p = os.environ.get('ROSTER') or os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'game', 'characters', 'roster.json')
        try:
            _ROSTER = {c['id']: c for c in json.load(open(p, encoding='utf-8'))['characters']}
            b = os.path.join(os.path.dirname(p), 'bodies.json')           # the ordinary people
            if not os.environ.get('ROSTER') and os.path.exists(b): _ROSTER.update({c['id']: c for c in json.load(open(b, encoding='utf-8'))['bodies']})
        except Exception as e: print('wardrobe: no roster', e); _ROSTER = {}
    return _ROSTER.get(cid)

METALS = {'gold': ((0.83, 0.56, 0.18), 0.30), 'silver': ((0.80, 0.80, 0.82), 0.28), 'copper': ((0.78, 0.36, 0.20), 0.35),
          'bronze': ((0.62, 0.40, 0.16), 0.38), 'steel': ((0.20, 0.20, 0.22), 0.35), 'iron': ((0.16, 0.155, 0.15), 0.55)}
BEADS = {'mala': ((0.10, 0.035, 0.015), 0.6), 'pearl': ((0.80, 0.77, 0.70), 0.25), 'bone': ((0.66, 0.60, 0.46), 0.55),
         'wood': ((0.20, 0.10, 0.04), 0.5), 'seed': ((0.45, 0.02, 0.015), 0.3), 'clay': ((0.42, 0.14, 0.05), 0.8),
         'shell': ((0.78, 0.75, 0.68), 0.35), 'lac': ((0.40, 0.02, 0.02), 0.3), 'cord': ((0.08, 0.04, 0.02), 0.7),
         'bead': ((0.30, 0.12, 0.04), 0.45)}

def _metal(kind):
    if kind in METALS:
        cl, rough = METALS[kind]; return O.mat_gold(kind.capitalize(), cl, rough)
    if kind in BEADS:
        cl, rough = BEADS[kind]; return O.mat_leather(kind.capitalize(), cl, rough)
    return O.mat_gold('Gold', (0.83, 0.56, 0.18), 0.30)

def _is_metal(kind): return kind in METALS

def _circ_fill(R):
    """Fill the NaNs of a closed loop of values from their neighbours."""
    K = len(R); ok = ~np.isnan(R); ks = np.arange(K)
    if not ok.any(): return None
    return np.interp(ks, np.r_[ks[ok] - K, ks[ok], ks[ok] + K], np.r_[R[ok], R[ok], R[ok]])

def _circ_smooth(R, w=2, it=1):
    for _ in range(it): R = np.mean([np.roll(R, s) for s in range(-w, w + 1)], axis=0)
    return R

WORN_UNDER_CHAINS = ('uttariya', 'shawl', 'blouse', 'blouse_kavacha', 'blouse_stanapatta', 'choli', 'strap', 'strap_yajnopavita')

def necklace(body, rig, mat, drop=0.5, r=0.008, name='necklace', K=96, beads=False, mats=None, rand=0.15):
    """Neck chain lying on the skin the way a real chain hangs: round the base of the neck at the sides and back
    (on the trapezius right next to the neck, never out on the shoulder tops) and lower on the collarbones / upper
    chest at the front, the more so the larger `drop` is.
    For each direction round the neck: measure the neck's own radius there (a ray from the neck's centre outwards), go a
    little further out (a few mm at the back and sides, more at the front), and drop a ray straight down onto the skin:
    where it lands is where the chain rests.  The loop is then smoothed (a chain under its own weight bridges small dips),
    kept on the skin and made into a round tube of radius r.  Works for CharMorph and MPFB bodies (posed mesh)."""
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get()
    def surface(obs_):
        vs, fs = [], []
        for o in obs_:
            eb = o.evaluated_get(dg); me = eb.to_mesh(); n0 = len(vs); M = o.matrix_world.copy()
            vs += [M @ v.co for v in me.vertices]; fs += [[n0 + i for i in p.vertices] for p in me.polygons]; eb.to_mesh_clear()
        return BVHTree.FromPolygons(vs, fs)
    tree = surface([body])
    # it lies on whatever is worn there: over the upper cloth, the blouse and the straps, not under them (it used to be
    # found on the skin only, so the cloth cut it or swallowed it)
    worn = [o for o in bpy.data.objects if o.type == 'MESH' and o.name.split('.')[0] in WORN_UNDER_CHAINS and not o.hide_render and len(o.data.vertices)]
    over = surface([body] + worn) if worn else tree
    _, nh, nt_ = O.bone_world(rig, 'DEF-spine.004'); nh = O.P3(nh); up = O.P3(nt_) - nh; up /= np.linalg.norm(up)
    c = nh + up * 0.040                                       # inside the neck, a little above its base
    ex, ey = np.array([1.0, 0, 0]), np.array([0, -1.0, 0])     # ey: forwards (bodies face -Y)
    ang = 2 * math.pi * np.arange(K) / K
    D = np.c_[np.cos(ang), -np.sin(ang), np.zeros(K)]         # horizontal directions; sin > 0 = front
    front = np.clip(np.sin(ang), 0, None)                     # 1 straight ahead, 0 at the sides and back
    # 1. the neck's radius in each direction, a ray from inside the neck outwards (first skin it meets)
    Rn = np.full(K, np.nan)
    for k in range(K):
        hit = tree.ray_cast(V(c), V(D[k]), 0.16)
        if hit[0] is not None: Rn[k] = (O.P3(hit[0]) - c) @ D[k]
    Rn[(Rn < 0.02) | (Rn > 0.11)] = np.nan
    Rn = _circ_fill(Rn)
    if Rn is None: print('necklace', name, 'no neck found'); return None
    Rn = _circ_smooth(Rn, 3, 2)
    # 2. how far out from the neck the chain lies: close at the back and sides, further out (so lower) at the front
    gap = 0.010 + (0.020 + 0.040 * drop) * front ** 1.5
    zs_ = [(body.matrix_world @ v.co).z for v in body.data.vertices]; low = max(zs_) - min(zs_) < 1.5       # a child: its shoulders rise higher beside the short neck
    def drop_onto(Rr):
        Z = np.full(K, np.nan); NZ = np.ones(K)
        for k in range(K):
            p0 = c + D[k] * Rr[k] + np.array([0, 0, 0.010 - 0.030 * front[k] + (0.028 * (1 - min(1.0, 2 * front[k])) if low else 0.0)])     # below the chin at the front
            hit = over.ray_cast(V(p0), V((0, 0, -1)), 0.25)
            if hit[0] is not None and c[2] - 0.20 < hit[0].z < c[2] + (0.030 if low else 0.005):
                Z[k] = hit[0].z; NZ[k] = abs(hit[1].z) if hit[1] is not None else 1.0
        return Z, NZ
    Rr = _circ_smooth(Rn + gap, 3, 2)
    Z, NZ = drop_onto(Rr); Z = _circ_fill(Z)
    if Z is None: print('necklace', name, 'no body hit'); return None
    # a ring of radius r resting on a slope sits higher than the point below its centre: r / cos(slope)
    Zr = Z + (r + 0.0012) / np.clip(NZ, 0.45, 1.0)
    # a chain hangs smoothly and bridges dips (between the collarbones, the pit of the throat): smooth the height
    # and keep it on or above the skin
    Zs = Zr.copy()
    for _ in range(4): Zs = np.maximum(_circ_smooth(Zs, 3), Zr)
    Zs = np.maximum(_circ_smooth(Zs, 2, 2), Zr)
    pts = [np.array([c[0] + D[k, 0] * Rr[k], c[1] + D[k, 1] * Rr[k], Zs[k]]) for k in range(K)]
    R = Rr
    if beads:                                                 # a mala: round beads strung along the loop, not a tube
        import bmesh
        P_ = np.array(pts + [pts[0]]); d_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P_, axis=0), axis=1))]
        nb = max(12, int(d_[-1] / (2.05 * r))); bm = bmesh.new(); rng = np.random.default_rng(len(pts))
        ms = list(mats) if mats else [mat]
        for i, sv in enumerate(np.linspace(0, d_[-1], nb, endpoint=False)):
            p_ = [np.interp(sv, d_, P_[:, j]) for j in range(3)]
            g = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r * rng.uniform(1 - rand * 0.7, 1 + rand * 0.3))
            bmesh.ops.translate(bm, vec=V(p_), verts=g['verts'])
            for f in {f for v in g['verts'] for f in v.link_faces}: f.material_index = i % len(ms)
        me_ = bpy.data.meshes.new(name); bm.to_mesh(me_); bm.free()
        for pl in me_.polygons: pl.use_smooth = True
        ob = bpy.data.objects.new(name, me_); bpy.context.scene.collection.objects.link(ob)
        for m_ in ms: me_.materials.append(m_)
        print('necklace %s: %d beads' % (name, nb)); return ob
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 3; cu.resolution_u = 2
    sp = cu.splines.new('POLY'); sp.points.add(K - 1); sp.use_cyclic_u = True
    for k, p_ in enumerate(pts): sp.points[k].co = (*p_, 1.0)
    ob = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(ob); cu.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.convert(target='MESH'); ob = bpy.context.object; bpy.ops.object.shade_smooth()     # a mesh, like the other parts (glTF)
    print('necklace %s: radius %.3f..%.3f m' % (name, R.min(), R.max()))
    return ob

def _gem(name='Ruby', color=(0.35, 0.005, 0.01)):
    m = bpy.data.materials.new(name); m.use_nodes = True; pr = m.node_tree.nodes['Principled BSDF']
    pr.inputs['Base Color'].default_value = (*color, 1); pr.inputs['Roughness'].default_value = 0.08; m['cm_color'] = tuple(color)
    return m

def _blob(p, r, mat, scale=(1, 1, 1), name='jewel', sub=2):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=V(tuple(float(x) for x in p))); j = bpy.context.object
    j.name = name; j.scale = scale; j.data.materials.append(mat); bpy.ops.object.shade_smooth()
    return j

def _head_frame(rig):
    _, h, t = O.bone_world(rig, 'DEF-spine.006'); h = O.P3(h); t = O.P3(t); ax = t - h; Lh = np.linalg.norm(ax); ax /= Lh
    return h, ax, Lh

def _front_of(pts, at, n, half=0.02):
    """Most forward (-Y) point of a set of points near the plane through `at` with normal n."""
    sel = pts[np.abs((pts - at) @ n) < half]
    return sel[np.argmin(sel[:, 1])] if len(sel) else at + np.array([0, -0.10, 0])

def circlet(body, rig, mat, name='circlet', thin=False, gem=(0.35, 0.005, 0.01)):
    co = O.posed_co(body); hd = co[O.head_mask(body)]
    h, ax, Lh = _head_frame(rig)
    fr = np.cross(np.array([1.0, 0, 0]), ax)
    n = ax + fr * math.tan(math.radians(-10)); n /= np.linalg.norm(n)
    w = 0.55 if thin else 1.0
    band = O.wrap_band(hd, h + ax * (0.78 * Lh), n, (1, 0, 0), [-0.014 * w, -0.005 * w, 0.005 * w, 0.014 * w], [0.014, 0.019, 0.019, 0.014], mat, name, K=72, thick=0.003, slab=0.012)
    # front jewel, on the band in front of the forehead
    fp = _front_of(hd, h + ax * (0.78 * Lh), n) + np.array([0, -0.022, 0.004 if thin else 0.012])
    j = _blob(fp, 0.010 if thin else 0.016, _gem('Ruby', gem), (0.8, 0.5, 1.4), name + '_jewel')
    return [band, j]

def _crown_frame(body, rig, tilt=10):
    """Head frame for crowns: the band's base point and plane (n up the head, tilted back), the head's outline there and
    R_at(off): the head's (and hair's) radius off metres above the band, seen from the band's centre (None above the top)."""
    co = O.posed_co(body); hd = co[O.head_mask(body)]
    h, ax, Lh = _head_frame(rig)
    side = np.array([1.0, 0, 0]); side -= ax * (side @ ax); side /= np.linalg.norm(side)
    fr = np.cross(ax, side)                                   # fr: backwards
    n = ax + fr * math.tan(math.radians(tilt)); n /= np.linalg.norm(n); e1 = side; e2 = np.cross(n, e1)
    base = h + ax * (0.78 * Lh); rel = hd - base; dn = rel @ n
    P0 = rel[np.abs(dn) < 0.012]
    c2 = O._hull(np.c_[P0 @ e1, P0 @ e2]).mean(0)
    def R_at(off, K):
        P = rel[np.abs(dn - off) < 0.008]
        if len(P) < 6: return None
        return O._polar(O._hull(np.c_[P @ e1, P @ e2]), c2, K)[1]
    return dict(base=base, n=n, e1=e1, e2=e2, c2=c2, R_at=R_at, top=float(dn.max()))

def _ring_pt(F, off, R, t):
    return F['base'] + off * F['n'] + (F['c2'][0] + R * math.cos(t)) * F['e1'] + (F['c2'][1] + R * math.sin(t)) * F['e2']

def _front_angle(th):
    """Angle from the front (the character faces -Y; e2 points back, so the front is at -90 degrees)."""
    return np.angle(np.exp(1j * (th + np.pi / 2)))

# crown profiles: (height above the band's base, share of the head's radius, margin)
MUKUTA_PROF = [(-0.010, 1.0, 0.012), (0.0, 1.0, 0.016), (0.016, 1.0, 0.018), (0.022, 0.99, 0.013), (0.045, 0.97, 0.012),
               (0.049, 0.99, 0.017), (0.056, 0.96, 0.011), (0.080, 0.92, 0.009), (0.084, 0.94, 0.014), (0.090, 0.88, 0.008),
               (0.110, 0.74, 0.005), (0.125, 0.50, 0.003), (0.135, 0.24, 0.001), (0.140, 0.04, 0.0)]
CAP_PROF = [(-0.010, 1.0, 0.012), (0.0, 1.0, 0.016), (0.024, 1.0, 0.016), (0.028, 1.01, 0.021), (0.033, 1.0, 0.013),
            (0.050, 0.98, 0.014), (0.066, 0.92, 0.013), (0.080, 0.80, 0.010), (0.090, 0.62, 0.006), (0.097, 0.38, 0.003),
            (0.101, 0.12, 0.0)]

def mukuta(body, rig, mat, name='mukuta', height=0.14, gem=(0.35, 0.005, 0.01), prof=None, lobes=0, knob=0.014, dome=None):
    """A king's tall crown (mukuta): a jewelled band round the head that rises in tiers to a tapering gold cone with a
    knob on top.  Built from the posed head: the band follows the head's own outline, the cone clears the skull.
    With prof=CAP_PROF (and lobes: ribs round the dome) it is a low, rounded cap-crown; with dome (a cloth material) the
    dome above the band is cloth held in a gold frame: the band, gold ribs over the dome and a finial."""
    F = _crown_frame(body, rig); K = 72; prof = prof or MUKUTA_PROF; top_off = prof[-1][0]
    R0 = F['R_at'](0.0, K)
    if R0 is None: print('mukuta: no head'); return []
    th = np.linspace(0, 2 * np.pi, K, endpoint=False); rings = []; vs = []
    for off, k, mg in prof:
        off = off * height / top_off
        Rh = F['R_at'](off, K); R = R0 * k + mg
        if lobes and off > 0.035 * height / top_off and k > 0.1:          # ribs of a melon dome
            R = R * (1 + 0.035 * np.abs(np.cos(th * lobes / 2)) ** 0.6)
        if Rh is not None: R = np.maximum(R, Rh + 0.012)      # never inside the skull (or the hair under it)
        rings.append([_ring_pt(F, off, R[i], th[i]) for i in range(K)])
        vs.append((off + 0.012) / (height + 0.012))
    n = F['n']; base = F['base']
    if dome is None: out = [O._loft(rings, vs, name, mat, True, 0.002, 2)]
    else:
        nb = next(i for i, (o_, _, _) in enumerate(prof) if o_ * height / top_off > 0.031)
        out = [O._loft(rings[:nb + 1], vs[:nb + 1], name, mat, True, 0.002, 2),
               O._loft(rings[nb - 1:], vs[nb - 1:], name + '_dome', dome, True, 0.002, 2)]
        for i in range(0, K, K // max(lobes, 4)):                 # gold ribs from the band to the top
            pts = []
            for r_ in rings[nb:]:
                p_ = np.array(r_[i]); c_ = np.mean(r_, axis=0); d_ = p_ - c_; L_ = np.linalg.norm(d_)
                pts.append(p_ + (d_ / L_ * 0.0025 if L_ > 1e-4 else 0) + n * 0.001)
            out.append(_tube(pts, 0.0028, mat, name + '_rib', closed=False))
    top = np.mean(rings[-1], axis=0)
    if knob: out.append(_blob(top + n * knob * 0.85, knob, mat, (1, 1, 1.3), name + '_knob'))
    # jewels: a large one in front, smaller ones round the band
    ring = np.array(rings[2])
    gm = _gem('Ruby', gem); gm2 = _gem('Emerald', (0.01, 0.20, 0.06))
    for i in range(0, K, 9):
        p = ring[i]; d = p - (base + 0.014 * n); d -= n * (d @ n); d /= np.linalg.norm(d)
        out.append(_blob(p + d * 0.004, 0.006, gm2 if (i // 9) % 2 else gm, (1, 1, 1), name + '_gem'))
    fi = int(np.argmin(ring[:, 1])); p = ring[fi]
    out.append(_blob(p + np.array([0, -0.008, 0.012]), 0.016, gm, (0.8, 0.5, 1.4), name + '_jewel'))
    print('%s: base radius %.3f..%.3f, height %.2f' % (name, R0.min(), R0.max(), height))
    return out

def _tube(pts, r, mat, name, closed=True):
    """A round tube along a loop of points (a beaded rim, a wire)."""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 2; cu.resolution_u = 2
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1); sp.use_cyclic_u = closed
    for k, p_ in enumerate(pts): sp.points[k].co = (*p_, 1.0)
    ob = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(ob); cu.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.convert(target='MESH'); ob = bpy.context.object; bpy.ops.object.shade_smooth()
    return ob

def kirita(body, rig, mat, name='kirita', gem=(0.35, 0.005, 0.01), crest=0.062, band=0.034, petals=11):
    """A lower crown (kirita / diadem): an upright gold band round the head, its top edge cut into lotus petals, rising in
    front into a pointed crest with a large central jewel and in two smaller peaks over the temples; the hair shows above."""
    F = _crown_frame(body, rig, tilt=6); K = 120
    R0 = F['R_at'](0.0, K)
    if R0 is None: print('kirita: no head'); return []
    th = np.linspace(0, 2 * np.pi, K, endpoint=False); ph = _front_angle(th); a = np.abs(ph)
    top = band + 0.0045 * np.abs(np.cos(ph * petals / 2)) ** 1.5                     # a soft row of lotus petals
    top = top + crest * np.cos(np.clip(a / 0.78, 0, 1) * np.pi / 2) ** 0.75            # a broad, round-topped front plaque
    top = top + 0.016 * np.sqrt(np.clip(1 - (np.abs(a - 1.25) / 0.16) ** 2, 0, 1))      # small round buds over the temples
    M = 9; rings = []; vs = []
    for j in range(M + 1):
        t = j / M; off = -0.008 + (top + 0.008) * t                     # each column rises to its own height
        R = R0 + 0.015
        lean = np.clip(off - band * 0.8, 0, None) * 0.22               # the crest leans a little forward / outward
        R = R + lean
        for lvl in (0.0, 0.02, 0.04):
            Rh = F['R_at'](lvl, K)
            if Rh is not None: R = np.where(off >= lvl - 0.005, np.maximum(R, Rh + 0.010), R)
        rings.append([_ring_pt(F, off[i], R[i], th[i]) for i in range(K)]); vs.append(t)
    out = [O._loft(rings, vs, name, mat, True, 0.0025, 2)]
    for off, r in ((-0.004, 0.0028), (band * 0.62, 0.0022)):           # beaded rims along the band
        Rr = R0 + 0.017 + 0.001
        out.append(_tube([_ring_pt(F, off, Rr[i], th[i]) for i in range(K)], r, mat, name + '_rim'))
    gm = _gem('Ruby', gem); gm2 = _gem('Emerald', (0.01, 0.20, 0.06)); pearl = _metal('pearl')
    fi = int(np.argmin(a)); n = F['n']
    def on(i, off, d=0.006):
        p = _ring_pt(F, off, R0[i] + 0.015 + max(0.0, off - band * 0.8) * 0.22, th[i]); q = p - (F['base'] + off * n); q -= n * (q @ n)
        return p + q / np.linalg.norm(q) * d
    out.append(_blob(on(fi, band * 0.55 + crest * 0.42, 0.007), 0.017, gm, (0.85, 0.5, 1.25), name + '_jewel'))
    out.append(_blob(on(fi, band * 0.55 + crest * 0.85, 0.005), 0.007, pearl, (1, 1, 1), name + '_gem'))
    for i in range(K):
        if abs(ph[i]) > 0.6 and i % 8 == 0:
            out.append(_blob(on(i, band * 0.32), 0.0055, gm2 if (i // 8) % 2 else gm, (1, 0.7, 1), name + '_gem'))
    for s_ in (-1, 1):
        i = int(np.argmin(np.abs(ph - s_ * 1.25))); out.append(_blob(on(i, band + 0.007), 0.006, gm, (1, 0.7, 1.1), name + '_gem'))
        i = int(np.argmin(np.abs(ph - s_ * 0.45))); out.append(_blob(on(i, band * 0.55 + crest * 0.25), 0.0075, gm2, (1, 0.6, 1.2), name + '_gem'))
    print('kirita: band %.3f, crest %.3f' % (band, crest))
    return out

def turban_crest(body, rig, mat, turban_obs, gem=(0.35, 0.005, 0.01), name='turban_crest'):
    """A king's turban dress (the turbans of Bharhut and Sanchi): a large cloth knot at the front-top of the turban with a
    gold crest jewel (a round plaque with a ruby in a ring of pearls) at its foot, over the forehead."""
    tob = [o for o in turban_obs if o is not None and o.name.startswith('turban')]
    if not tob: print('turban_crest: no turban'); return []
    dg = bpy.context.evaluated_depsgraph_get(); P = []
    for o in tob:
        eo = o.evaluated_get(dg); me = eo.to_mesh(); M = np.array(o.matrix_world)
        a = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', a); eo.to_mesh_clear()
        P.append(a.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3])
    P = np.concatenate(P); tm = tob[0].active_material
    zlo, zhi = np.percentile(P[:, 2], 5), P[:, 2].max(); cx = np.median(P[:, 0])
    front = P[(np.abs(P[:, 0] - cx) < 0.03) & (P[:, 1] < np.median(P[:, 1]))]
    hi = front[front[:, 2] > zlo + 0.78 * (zhi - zlo)]
    ftop = hi[np.argmin(hi[:, 1])] if len(hi) else front[np.argmax(front[:, 2])]     # the front of the turban's top
    zm = zlo + 0.38 * (zhi - zlo); mid = front[np.abs(front[:, 2] - zm) < 0.012]
    fmid = mid[np.argmin(mid[:, 1])] if len(mid) else front[np.argmin(front[:, 1])]  # the most forward point lower down
    out = []
    knot = _blob(ftop + np.array([0, 0.004, 0.012]), 0.030, tm, (1.2, 0.9, 0.85), name + '_knot', sub=3)
    out.append(knot)
    c = fmid + np.array([0, -0.006, 0.0])
    out.append(_blob(c, 0.021, mat, (1.0, 0.32, 1.15), name + '_plate', sub=3))
    out.append(_blob(c + np.array([0, -0.007, 0.0]), 0.010, _gem('Ruby', gem), (1, 0.6, 1.15), name + '_jewel'))
    pearl = _metal('pearl')
    for k in range(10):
        t = 2 * math.pi * k / 10
        out.append(_blob(c + np.array([0.017 * math.cos(t), -0.006, 0.020 * math.sin(t)]), 0.0032, pearl, (1, 1, 1), name + '_gem', sub=1))
    print('turban_crest: front %.3f, top %.3f' % (fmid[2], ftop[2]))
    return out

# ---------------------------------------------------------------- feathers: a shaft and a vane cut out of a card
FEATHER_KINDS = {   # base colour, bar colour, tip colour, bars along the vane, asymmetry (flight feathers are)
    'kite': ((0.20, 0.11, 0.045), (0.05, 0.03, 0.015), (0.04, 0.025, 0.012), 6, 0.75),
    'heron': ((0.58, 0.58, 0.56), (0.30, 0.31, 0.33), (0.10, 0.10, 0.11), 0, 0.85),
    'crow': ((0.025, 0.024, 0.03), (0.012, 0.012, 0.016), (0.02, 0.02, 0.025), 0, 0.8),
    'junglefowl': ((0.38, 0.12, 0.02), (0.14, 0.04, 0.01), (0.02, 0.03, 0.03), 0, 0.9),
    'hornbill': ((0.03, 0.03, 0.035), (0.62, 0.60, 0.55), (0.62, 0.60, 0.55), 1, 0.85),
    'owl': ((0.36, 0.26, 0.15), (0.10, 0.07, 0.04), (0.30, 0.22, 0.13), 8, 0.9),
}

def _feather_alpha_mat(name, img, rough=0.6, sheen=0.0):
    """Card material: picture colour, picture alpha cut at 0.5 (the glTF exporter writes alphaMode MASK)."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; pr = nt.nodes['Principled BSDF']
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.interpolation = 'Linear'; tx.extension = 'EXTEND'
    nt.links.new(tx.outputs['Color'], pr.inputs['Base Color'])
    gt = nt.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = 0.5
    nt.links.new(tx.outputs['Alpha'], gt.inputs[0]); nt.links.new(gt.outputs[0], pr.inputs['Alpha'])
    pr.inputs['Roughness'].default_value = rough; pr.inputs['Specular IOR Level'].default_value = 0.3
    try:
        if sheen: pr.inputs['Sheen Weight'].default_value = sheen
    except Exception: pass
    m.blend_method = 'CLIP'; m.use_backface_culling = False; m['ry_keep'] = 1
    return m

def feather_image(name, kind='kite', seed=0, W=128, H=512):
    """A feather as a picture (RGBA, u across, v from the quill to the tip): a pale shaft, a vane of barbs slanting to the
    tip, widest past the middle, the tip soft and frayed, a few splits where barbs part, down at the foot; a peacock
    feather is a bare shaft with sparse green filaments and the eye near its tip."""
    rng = np.random.default_rng(seed)
    x = (np.arange(W) + 0.5) / W * 2 - 1; y = (np.arange(H) + 0.5) / H
    X, Y = np.meshgrid(x, y); ax_ = np.abs(X)
    col = np.zeros((H, W, 3)); A = np.zeros((H, W))
    shaft_w = 0.045 * (1 - 0.75 * Y)
    if kind == 'peacock':
        green = np.array((0.03, 0.16, 0.035)); bronze = np.array((0.34, 0.20, 0.03))
        b = Y - ax_ * 0.30                                      # barb lines run up and out from the shaft
        fil = (np.abs(np.sin(b * 2 * np.pi * 26 + 2 * np.sin(Y * 17))) > 0.72).astype(float)
        env = 0.10 + 0.42 * np.clip((Y - 0.12) / 0.45, 0, 1) ** 1.5             # loose filaments, widening toward the eye
        A = np.where((ax_ < env) & (Y > 0.10) & (Y < 0.62), fil * (rng.random((H, W)) > 0.3), 0.0)
        col[:] = green * (1 - 0.35 * np.clip(Y / 0.6, 0, 1))[..., None] + bronze * 0.35 * np.clip(Y / 0.6, 0, 1)[..., None]
        # the eye: an ellipse of rings centred at v = 0.84, framed by dense fringe
        cy = 0.76; ex = X / 0.70; ey = (Y - cy) / 0.16; r = np.sqrt(ex * ex + ey * ey)
        heart = np.sqrt((X / 0.27) ** 2 + ((Y - cy + 0.014) / 0.075) ** 2)
        fringe = (r < 1.0 + 0.10 * np.sin(np.arctan2(ey, ex) * 40)) & (Y > 0.56)
        A = np.where(fringe, 1.0, A)
        ring_cols = ((1.0, (0.10, 0.20, 0.04)), (0.80, (0.42, 0.27, 0.04)), (0.62, (0.02, 0.24, 0.14)), (0.48, (0.30, 0.17, 0.03)))
        for rr, c_ in ring_cols: col[(r < rr) & fringe] = c_
        col[(heart < 1.0) & fringe] = (0.01, 0.06, 0.26); col[(heart < 0.55) & fringe] = (0.004, 0.015, 0.09)
        shaft = (ax_ < shaft_w * 0.7) & (Y < 0.72)
        col[shaft] = (0.45, 0.40, 0.28); A = np.where(shaft, 1.0, A)
    else:
        base_c, bar_c, tip_c, bars, asym = FEATHER_KINDS.get(kind, FEATHER_KINDS['kite'])
        base_c, bar_c, tip_c = (O.dye(x) for x in (base_c, bar_c, tip_c))
        t = np.clip((Y - 0.14) / 0.86, 0, 1)
        half = 0.96 * t ** 0.38 * np.sqrt(np.clip(1 - t ** 3.2, 0, 1))      # widest past the middle, a rounded tip
        half = np.where(X < 0, half * asym, half)
        b = Y - ax_ * 0.42                                      # barb coordinate: barbs slant toward the tip
        edge = half * (1 + 0.05 * np.sin(b * 2 * np.pi * 9 + rng.uniform(0, 6)) + 0.03 * np.sin(b * 2 * np.pi * 23))
        A = (ax_ < edge).astype(float) * (Y > 0.14)
        for _ in range(int(rng.integers(3, 6))):                # splits where the barbs have parted
            b0 = rng.uniform(0.25, 0.85); depth = rng.uniform(0.25, 0.7); sd = rng.choice((-1, 1))
            A[(np.abs(b - b0) < 0.006 + 0.004 * ax_) & (ax_ > edge * (1 - depth)) & (np.sign(X) == sd)] = 0
        tipz = np.clip((Y - 0.90) / 0.10, 0, 1)                  # frayed soft tip
        A *= (rng.random((H, W)) > tipz * 0.75)
        wd = 0.05 + 0.36 * np.sin(np.pi * np.clip((Y - 0.03) / 0.17, 0, 1)) ** 0.7   # fluffy down at the foot, thinning outwards
        down = (Y > 0.03) & (Y < 0.19) & (rng.random((H, W)) < 0.85 * np.clip(1 - ax_ / wd, 0, 1) ** 0.7)
        A = np.where((Y > 0.03) & (Y < 0.19), np.maximum(A, down.astype(float)), A)
        col[:] = base_c
        if bars:
            bb = np.sin((b + 0.03 * np.sin(X * 3)) * 2 * np.pi * bars) > 0.45
            col[bb] = bar_c
        col = col * (0.82 + 0.18 * np.abs(np.sin(b * 2 * np.pi * 70)))[..., None]       # the barbs themselves
        tm = np.clip((b - 0.74) / 0.12, 0, 1)[..., None] * 0.6                # the tip's colour, along the barbs
        col = col * (1 - tm) + np.array(tip_c) * tm
        col[down] = np.array(base_c) * 0.6 + 0.25
        shaft = (ax_ < shaft_w) & (Y < 0.985)
        col[shaft] = (0.62, 0.58, 0.48) if kind not in ('crow', 'hornbill') else (0.05, 0.05, 0.05); A = np.where(shaft, 1.0, A)
    rgba = np.ones((H, W, 4), np.float32); rgba[..., :3] = O._srgb(col); rgba[..., 3] = A
    img = bpy.data.images.new(name + '_tex', W, H, alpha=True); img.pixels.foreach_set(rgba.ravel()); img.pack()
    return img

def feather(base, direction, length, width, name='feather', kind='kite', facing=(0, -1, 0), seed=0, bend=0.10, colour=None):
    """A feather standing from `base` along `direction`: a card (shaft + vane cut out of a picture, feather_image) with a
    gentle bend and a shallow V along the shaft, and the quill's foot as a thin tube."""
    d = np.array(direction, float); d /= np.linalg.norm(d); f = np.array(facing, float); f -= d * (f @ d); f /= np.linalg.norm(f)
    s = np.cross(d, f); base = np.array(base, float)
    img = feather_image(name, kind, seed)
    mat = _feather_alpha_mat(name + '_mat', img, rough=0.45 if kind == 'peacock' else 0.6)
    nu, nv = 5, 16; verts = []; uvs = []
    for j in range(nv + 1):
        t = j / nv
        for i in range(nu):
            u = i / (nu - 1); xx = (u * 2 - 1)
            p = base + d * (t * length) - f * (bend * length * t * t) + s * (xx * width / 2) - f * (0.12 * width * abs(xx))
            verts.append(p); uvs.append((u, t))
    faces = [(j * nu + i, j * nu + i + 1, (j + 1) * nu + i + 1, (j + 1) * nu + i) for j in range(nv) for i in range(nu - 1)]
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
    uv = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        for li, vi in zip(p.loop_indices, p.vertices): uv.data[li].uv = uvs[vi]
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); me.materials.append(mat)
    ob['ry_bone'] = 'DEF-spine.006'
    quill = O.mat_leather('Quill', (0.55, 0.50, 0.40), 0.5)
    q = O.cyl(V(tuple(base - d * 0.02)), V(tuple(base + d * length * 0.16)), 0.0016, quill, name + '_quill', 6); q['ry_bone'] = 'DEF-spine.006'
    return [ob, q]

def head_feathers(body, rig, kind='forest', n=1, seed=0, crown=None):
    """Krishna's peacock feather at the front of the crown, or one to three forest feathers in the hair at the back."""
    co = O.posed_co(body); hd = co[O.head_mask(body)]; h, ax, Lh = _head_frame(rig)
    top = hd[np.argmax((hd - h) @ ax)]
    rng = np.random.default_rng(seed); out = []
    if kind == 'peacock':
        tip = top + ax * (0.07 if crown == 'mukuta' else 0.0) + np.array([0.045, -0.045, 0.0])
        d = ax + np.array([0.55, 0.05, 0.0])
        out += feather(tip - d / np.linalg.norm(d) * 0.05, d, 0.26, 0.085, 'peacock_feather', 'peacock', seed=seed, bend=0.06)
    else:
        kinds = ('kite', 'heron', 'crow', 'junglefowl', 'hornbill', 'owl')
        for i in range(n):
            a = (i - (n - 1) / 2) * 0.35 + rng.uniform(-0.1, 0.1)
            p = top + np.array([0.0, 0.045, -0.040]) + np.array([math.sin(a) * 0.04, 0, 0])
            d = ax + np.array([math.sin(a) * 0.9 + 0.25, 0.45, 0.0])
            out += feather(p, d, 0.20 + 0.06 * rng.random(), 0.060, 'forest_feather', kinds[int(rng.integers(len(kinds)))],
                           facing=(0, -1, 0.2), seed=seed * 7 + i)
    return out

# ---------------------------------------------------------------- the head veil
def head_veil(body, rig, mat, name='shawl_veil', seed=6, open_face=1.15, back=0.24, side=0.09):
    """A veil (the end of the upper cloth drawn over the head, avagunthana): from the crown of the head over the hair, open
    round the face (open_face: half the opening's angle at the eyes, radians from the front), falling past the ears onto
    the shoulders and down the back (back: how far below the shoulders at the back).  Built from horizontal slices of the
    posed head, hair, ornaments and shoulders (the cloth hangs: it never draws in under the chin), so it fits any head,
    hair style, crown-less ornaments and Gandhari's blindfold (which stays in sight in front)."""
    co = O.posed_co(body)
    low = O.group_sum(body, ('forearm', 'hand', 'f_', 'thumb', 'palm'))
    pts = [co[low < 0.3]]
    for o in bpy.data.objects:                                   # long hair, buns, flowers, ear rings, blindfold, cloth
        if o.type == 'CURVES' and o.name.startswith('hair') and len(o.data.points):
            a = np.zeros(len(o.data.points) * 3, np.float32); o.data.position_data.foreach_get('vector', a)
            M = np.array(o.matrix_world); pts.append(a.reshape(-1, 3)[::3] @ M[:3, :3].T + M[:3, 3])
        elif o.type == 'MESH' and o is not body and not o.name.startswith(('dhoti', 'shawl_veil')) and not o.hide_render and o.visible_get() \
                and len(o.data.vertices) < 400000:
            a = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', a); M = np.array(o.matrix_world)
            pts.append(a.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3])
    P = np.concatenate(pts)
    h, ax, Lh = _head_frame(rig)
    for o in bpy.data.objects:                                   # (what the veil rests on, for the log)
        if o.type == 'MESH' and o is not body and not o.hide_render and o.visible_get() and len(o.data.vertices):
            bb = np.array([o.matrix_world @ V(b_) for b_ in o.bound_box])
            if bb[:, 2].max() > h[2] and np.abs(bb[:, :2] - h[:2]).max() > 0.2: print('head_veil: wide object near the head', o.name)
    _, sh, _ = O.bone_world(rig, 'DEF-shoulder.L'); z_sh = float(sh.z)
    _, nk, _ = O.bone_world(rig, 'DEF-spine.004')
    hc = h + ax * (0.55 * Lh); c = np.array([hc[0], hc[1] + 0.01])
    near = P[(np.abs(P[:, 0] - c[0]) < 0.35) & (np.abs(P[:, 1] - c[1]) < 0.35)]
    head_pts = near[np.linalg.norm(near[:, :2] - c, axis=1) < 0.16]
    z_top = float(head_pts[:, 2].max()) + 0.010
    z_bot = z_sh - 0.05 - back
    zs = np.linspace(z_top, z_bot, 70); Kp = 144; thp = np.linspace(0, 2 * np.pi, Kp, endpoint=False)
    Rt = []; prev = None
    for z in zs:
        S = near[np.abs(near[:, 2] - z) < 0.010][:, :2]
        if len(S) >= 3: R = O._polar(O._hull(S), c, Kp)[1]
        else: R = np.full(Kp, 0.005) if prev is None else prev.copy()
        if prev is not None: R = np.maximum(R, prev - 0.0045)    # cloth falls: never pulled in under the chin
        prev = R.copy(); Rt.append(R)
    Rt = np.array(Rt)
    for _ in range(3): Rt = (np.roll(Rt, 1, 1) + 2 * Rt + np.roll(Rt, -1, 1)) / 4
    z_eye = float(h[2] + ax[2] * 0.42 * Lh); z_chin = float(h[2] - 0.02)
    def Rat(z, t):
        i = np.clip((z_top - z) / (z_top - z_bot) * (len(zs) - 1), 0, len(zs) - 1.0001); i0 = int(i); fz = i - i0
        k = (t % (2 * np.pi)) / (2 * np.pi) * Kp; k0 = int(k) % Kp; k1 = (k0 + 1) % Kp; g = k - int(k)
        a_ = Rt[i0, k0] * (1 - g) + Rt[i0, k1] * g; b_ = Rt[i0 + 1, k0] * (1 - g) + Rt[i0 + 1, k1] * g
        return a_ * (1 - fz) + b_ * fz
    def opening(z):                                            # half-angle of the opening round the face
        if z > z_eye: return 0.30 + (open_face - 0.30) * np.clip((z_top - z) / max(z_top - z_eye, 1e-3), 0, 1) ** 0.7
        if z > z_chin: return open_face
        return open_face - 0.40 * np.clip((z_chin - z) / 0.12, 0, 1)
    rng = np.random.default_rng(seed); ph = rng.uniform(0, 6.28, 3)
    Ku, Mv = 72, 44; rings = []; vs = []
    for j in range(Mv + 1):
        t = j / Mv; row = []
        for i in range(Ku):
            s = i / (Ku - 1)
            def place(zh):
                z = z_top - (z_top - zh) * t ** 1.1
                al = opening(z); return z, al + (2 * np.pi - 2 * al) * s     # round the back from one side of the face to the other
            z, phi = place(z_bot)
            for _ in range(2):                                     # the hem: lowest at the back, at the shoulders at the sides
                z, phi = place(z_sh - side - (back - side + 0.04) * ((1 - math.cos(phi)) / 2) ** 1.5)
            tt = -np.pi / 2 + phi                                    # polar angle (front = -90 degrees)
            f = np.clip((z_eye - z) / max(z_eye - z_bot, 1e-3), 0, 1)
            R = Rat(z, tt) + 0.006 + 0.020 * f
            R += (0.002 + 0.016 * f ** 1.3) * math.sin(phi * 9 + ph[0] + 3 * f) + 0.008 * f * math.sin(phi * 4 + ph[1])
            row.append(np.array([c[0] + R * math.cos(tt), c[1] + R * math.sin(tt), z]))
        rings.append(row); vs.append(1 - t)
    R0 = np.array(rings)
    for _ in range(2): R0[:, 1:-1] = (R0[:, :-2] + 2 * R0[:, 1:-1] + R0[:, 2:]) / 4
    ob = O._loft([list(r) for r in R0], vs, name, mat, False, 0.0022, 2, 0.004, 0.05, ulen=Ku / (Ku - 1))
    print('head_veil: top %.3f, hem %.3f..%.3f' % (z_top, z_sh - 0.04 - back, z_sh - side))
    return ob

def earrings(body, rig, kind, mat, name='earring'):
    """Ear ornaments at the lowest point of each ear: ring (small hoop), kundala (large hoop), drop (a bell below a stud),
    stud, bone or wood (a short plug-like hoop)."""
    co = O.posed_co(body); out = []
    for sd, sx in (('L', 1), ('R', -1)):
        e = co[O.group_sum(body, ('DEF-ear.%s' % sd,)) > 0.5]
        if len(e) < 5: print('earrings: no ear', sd); continue
        lobe = e[np.argmin(e[:, 2])] + np.array([sx * 0.002, 0, 0])
        if kind in ('ring', 'kundala', 'bone', 'wood'):
            R, r = dict(ring=(0.009, 0.0015), kundala=(0.021, 0.0038), bone=(0.009, 0.0026), wood=(0.008, 0.0028))[kind]
            c = lobe + np.array([0, 0, -R + 0.002])
            bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=32, minor_segments=10, location=V(tuple(c)))
            o = bpy.context.object; o.name = '%s_%s' % (name, sd)
            ax = V((sx * 0.55, -0.85, 0)).normalized(); o.rotation_euler = ax.to_track_quat('Z', 'Y').to_euler()
            o.data.materials.append(mat); bpy.ops.object.shade_smooth(); out.append(o)
            if kind == 'kundala': out.append(_blob(c + np.array([0, -0.001, -R]), 0.0045, _gem('KundalaRuby'), (1, 1, 1.2), name + '_gem'))
        else:
            out.append(_blob(lobe + np.array([sx * 0.001, -0.001, -0.002]), 0.0028, mat, (1, 1, 1), '%s_%s' % (name, sd)))
            if kind == 'drop':
                bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.0058, radius2=0.0012, depth=0.010, location=V(tuple(lobe + np.array([0, 0, -0.011]))))
                o = bpy.context.object; o.name = '%s_bell_%s' % (name, sd); o.data.materials.append(mat); bpy.ops.object.shade_smooth(); out.append(o)
    return out

def limb_band(body, rig, co, bone, t, mat, name, prof=None, margin=0.0, K=48, slab=0.016):
    """A band round an arm or leg bone at fraction t of its length (armlets, bangles, anklets, sleeve trims)."""
    s = bone.split('.')[-1] if bone.split('.')[-1] in ('L', 'R') else bone.split('.')[-2]
    key = bone.replace('DEF-', '').split('.')[0] + '.' + s
    pts = co[O.group_sum(body, (key,)) > 0.5]
    _, h, _ = O.bone_world(rig, bone); _, _, tt = O.bone_world(rig, bone + '.001') if (bone + '.001') in rig.pose.bones else O.bone_world(rig, bone)
    h = O.P3(h); tt = O.P3(tt); ax = tt - h
    offs, mg = prof or ([-0.005, 0.0, 0.005], [0.003, 0.006, 0.003])
    return O.wrap_band(pts, h + ax * t, ax, (0, 1, 0), offs, [m + margin for m in mg], mat, name, K=K, thick=0.002, slab=slab)

def blindfold(body, rig, mat=None, name='blindfold'):
    """Cloth band tied over both eyes and round the head (Gandhari's silk blindfold), with a knot and two tails at the back.
    Placed from the posed eyelid vertices, so it fits CharMorph and MPFB heads."""
    co = O.posed_co(body); hd = co[O.head_mask(body)]
    lid = co[O.group_sum(body, ('lid',)) > 0.5]
    # the band is tied OVER the hair: wrap it round the head and the long hair together
    for o in bpy.data.objects:
        if o.type == 'CURVES' and o.name.startswith('hair_long') and len(o.data.points):
            a = np.zeros(len(o.data.points) * 3, np.float32); o.data.position_data.foreach_get('vector', a)
            M = np.array(o.matrix_world); P = a.reshape(-1, 3)[::5] @ M[:3, :3].T + M[:3, 3]
            hd = np.r_[hd, P]
    _, h, t = O.bone_world(rig, 'DEF-spine.006'); h = O.P3(h); t = O.P3(t); ax = t - h; Lh = np.linalg.norm(ax); ax /= Lh
    if len(lid) >= 8: eye = lid.mean(0)
    else: eye = h + ax * (0.42 * Lh)
    mat = mat or O.mat_cloth('BlindfoldSilk', (0.60, 0.52, 0.38), rough=0.55, weave=1600, sheen=0.25, fold=0.25)
    # the band is a little higher at the back, where the knot sits on the skull
    fr = np.cross(np.array([1.0, 0, 0]), ax); n = ax + fr * math.tan(math.radians(12)); n /= np.linalg.norm(n)
    band = O.wrap_band(hd, eye + ax * 0.002, n, (1, 0, 0), [-0.016, -0.008, 0.0, 0.008, 0.016], [0.004, 0.0065, 0.007, 0.0065, 0.004],
                       mat, name, K=96, slab=0.006, thick=0.0025, jitter=0.0006, wave=(0.0008, 7), disp=0.003, disp_scale=0.015)
    out = [band] if band else []
    # knot and tails at the back of the head
    back = hd[np.abs((hd - eye) @ n) < 0.01]
    if len(back):
        bk = back[np.argmax(back[:, 1])] + np.array([0, 0.012, 0.0])
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.018, location=V(bk)); k = bpy.context.object
        k.name = name + '_knot'; k.scale = (1.3, 0.75, 0.9); k.data.materials.append(mat); bpy.ops.object.shade_smooth(); out.append(k)
        for sgn in (-1, 1):
            a = bk + np.array([sgn * 0.010, 0.004, -0.008]); b = a + np.array([sgn * 0.018, 0.012, -0.11])
            bpy.ops.mesh.primitive_cube_add(size=1, location=V((a + b) / 2)); tl = bpy.context.object; tl.name = name + '_tail'
            d = b - a; tl.scale = (0.026, 0.002, np.linalg.norm(d))
            tl.rotation_euler = V((0, 0, 1)).rotation_difference(V(d / np.linalg.norm(d))).to_euler()
            bv = tl.modifiers.new('bevel', 'BEVEL'); bv.width = 0.0008; tl.data.materials.append(mat); out.append(tl)
    print('blindfold: band %s, eye z %.3f' % ('ok' if band else 'MISSING', eye[2]))
    return out

def mace(rig, mat, name='mace'):
    """A mace carried on the back, the head over the right shoulder (it used to stand on the ground beside the open hand,
    and hung in the air there as soon as he walked).  Every piece rides on the chest bone and has a name of its own."""
    _, h, t = O.bone_world(rig, 'DEF-spine.003'); up = (t - h).normalized()
    back = V((0, 1, 0)); back = (back - up * back.dot(up)).normalized(); right = V((-1, 0, 0)); right = (right - up * right.dot(up)).normalized()
    ax = (up * 0.80 + right * 0.60).normalized(); mid = h + up * 0.08 + back * 0.140
    top = mid + ax * 0.44; low = mid - ax * 0.40; R = 0.066
    out = [O.cyl(low, top, 0.014, O.mat_wood('MaceShaft', (0.07, 0.035, 0.015)), name, 12)]
    q = V((0, 0, 1)).rotation_difference(ax)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=R, location=top); hd = bpy.context.object; hd.name = name + '_head'
    hd.scale = (1, 1, 1.15); hd.rotation_mode = 'QUATERNION'; hd.rotation_quaternion = q; hd.data.materials.append(mat); bpy.ops.object.shade_smooth(); out.append(hd)
    e1 = ax.orthogonal().normalized(); e2 = ax.cross(e1)
    for i in range(8):
        a = i / 8 * 2 * math.pi; o = (e1 * math.cos(a) + e2 * math.sin(a)) * R * 0.95
        out.append(O.cyl(top + o - ax * R * 0.42, top + o + ax * R * 0.42, 0.0085, mat, name + '_rib', 8))
    out.append(O.cyl(top + ax * R * 1.05, top + ax * (R * 1.05 + 0.035), 0.011, mat, name + '_tip', 10))
    out.append(O.cyl(low - ax * 0.015, low + ax * 0.02, 0.021, mat, name + '_pommel', 10))
    for o in out: o['ry_bone'] = 'DEF-spine.003'
    return out

def _drop_islands(bm, keep_frac=0.2):
    """Delete the small loose parts of a bmesh (everything but the islands with at least keep_frac of the largest one)."""
    import bmesh
    seen = set(); islands = []
    for v0 in bm.verts:
        if v0 in seen: continue
        st = [v0]; isl = []; seen.add(v0)
        while st:
            v = st.pop(); isl.append(v)
            for e in v.link_edges:
                o = e.other_vert(v)
                if o not in seen: seen.add(o); st.append(o)
        islands.append(isl)
    if len(islands) < 2: return
    big = max(len(i) for i in islands)
    dead = [v for i in islands if len(i) < keep_frac * big for v in i]
    if dead: bmesh.ops.delete(bm, geom=dead, context='VERTS'); print('blouse: dropped loose verts', len(dead))

def blouse(body, rig, mat, name='blouse', offset=0.0035, sleeve=0.42, gold=None, drop=0.085, neck=0.055, neck_tilt=0.85):
    """Fitted blouse (kanchuki): the posed body surface cut by clean planes (under bust, neckline, sleeves), pushed out a
    little.  sleeve: where the sleeve ends along the upper arm (0 = sleeveless, 0.8 = near the elbow); drop: how far below
    the most forward point of the chest the hem is (0.06 cropped, 0.13 long, 0.24 to the waist: Karna's armour);
    neck: how far below the base of the neck the front of the neckline is."""
    import bmesh
    dg = bpy.context.evaluated_depsgraph_get()
    bm = bmesh.new(); bm.from_object(body, dg); bm.transform(body.matrix_world); bm.verts.ensure_lookup_table()
    n0 = len(bm.verts)
    armw = O.group_sum(body, ('upper_arm', 'forearm', 'hand', 'f_', 'thumb', 'palm'))
    low = O.group_sum(body, ('forearm', 'hand', 'f_', 'thumb', 'palm', 'thigh', 'shin', 'foot', 'toe'))
    if len(armw) != n0: bm.free(); print('blouse: vertex count differs, skipped'); return None
    co = np.array([v.co[:] for v in bm.verts])
    _, nk, _ = O.bone_world(rig, 'DEF-spine.004'); _, c3, _ = O.bone_world(rig, 'DEF-spine.003')
    tors = (armw < 0.2) & (np.abs(co[:, 0] - nk.x) < 0.16) & (co[:, 2] > c3.z - 0.12) & (co[:, 2] < nk.z - 0.04)
    apex = co[tors][np.argmin(co[tors][:, 1])]                      # most forward point of the chest
    z_lo = apex[2] - drop
    fr = co[(armw < 0.2) & (np.abs(co[:, 0] - nk.x) < 0.03) & (np.abs(co[:, 2] - (nk.z - 0.02)) < 0.02)]
    y_front = fr[:, 1].min() if len(fr) else apex[1] + 0.05
    al = bm.verts.layers.float.new('armw')
    for v in bm.verts: v[al] = armw[v.index]
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if low[v.index] > 0.5], context='VERTS')
    def cut(geom, p, n, outer):
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=V(p), plane_no=V(n).normalized(), clear_outer=outer, clear_inner=not outer)
    allg = lambda: bm.verts[:] + bm.edges[:] + bm.faces[:]
    cut(allg(), (0, 0, z_lo), (0, 0, 1), False)                                   # keep above the under-bust line
    cut(allg(), (nk.x, y_front, nk.z - neck), (0, -neck_tilt, 1), True)           # scooped neckline, higher at the back
    for sd in ('L', 'R'):
        _, h, _ = O.bone_world(rig, f'DEF-upper_arm.{sd}'); _, _, t = O.bone_world(rig, f'DEF-upper_arm.{sd}.001')
        ax = t - h; p = h + ax * sleeve; sx = 1 if sd == 'L' else -1
        g = [f for f in bm.faces if all(v[al] > 0.45 for v in f.verts) and sx * (f.calc_center_median().x - nk.x) > 0]
        ge = list({e for f in g for e in f.edges}); gv = list({v for f in g for v in f.verts})
        r = bmesh.ops.bisect_plane(bm, geom=g + ge + gv, plane_co=p, plane_no=ax.normalized())
        axn = ax.normalized()
        dead = [v for v in bm.verts if v[al] > 0.45 and sx * (v.co.x - nk.x) > 0 and (v.co - p).dot(axn) > 1e-5]
        bmesh.ops.delete(bm, geom=dead, context='VERTS')
    if body.get('body_backend') == 'mpfb':
        _drop_islands(bm)                                                   # MPFB arm weights leave slivers at the sleeve cuts
        # cloth does not follow small body details (nipples, navel, ribs): smooth the shape, keep the cut edges, sit further out
        # smooth the shape, then push each point back out by a SMOOTHED copy of the distance it moved: large curves
        # (shoulders) come back, small bumps do not, and the cloth never sinks into the body
        bm.normal_update(); bm.verts.index_update(); vs_ = bm.verts[:]
        orig = np.array([v.co[:] for v in vs_]); nrm = np.array([v.normal[:] for v in vs_])
        inner = [v for v in vs_ if not v.is_boundary]
        for _ in range(14): bmesh.ops.smooth_vert(bm, verts=inner, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        sm = np.array([v.co[:] for v in vs_]); d = np.einsum('ij,ij->i', orig - sm, nrm)
        nb = [[e.other_vert(v).index for e in v.link_edges] for v in vs_]
        ds = np.minimum(d, np.percentile(d, 80))                              # peaks do not spread into the push-out
        for _ in range(10): ds = np.array([0.5 * ds[i] + 0.5 * (ds[nb[i]].mean() if nb[i] else ds[i]) for i in range(len(vs_))])
        ds = np.maximum(ds, d - 0.011)                                        # small peaks (under 11 mm) are smoothed away
        for i, v in enumerate(vs_): v.co = V(sm[i] + nrm[i] * max(ds[i], 0.0))
        offset = max(offset, 0.0075); print('blouse: smoothed, push-out mm max %.1f, cut peaks over %.1f' % (ds.max() * 1000, np.percentile(d, 80) * 1000))
    bm.normal_update()
    for v in bm.verts: v.co += v.normal * offset
    O.edge_to_skin(bm, offset)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    me.materials.append(mat)
    for pl in me.polygons: pl.use_smooth = True
    s_ = ob.modifiers.new('sol', 'SOLIDIFY'); s_.thickness = 0.003; s_.offset = 1.0
    ss = ob.modifiers.new('sub', 'SUBSURF'); ss.levels = 1; ss.render_levels = 2
    print('blouse verts', len(me.vertices), 'z_lo', round(z_lo, 3))
    ob['z_lo'] = float(z_lo); ob['nk'] = (nk.x, nk.y, nk.z)
    hide_under(body, ob)
    return ob

def hide_under(body, cloth, reach=0.03, erode=2, group='cm_hidden'):
    """Hide the body skin a tight garment covers (as games do), so the body never pokes through the cloth.
    A body point is covered when a ray from it, outwards along its normal, meets the cloth within `reach`; the covered
    area is then shrunk by `erode` rings so no gap opens at the garment's edges."""
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    ec = cloth.evaluated_get(dg); cm = ec.to_mesh()
    tree = BVHTree.FromPolygons([cloth.matrix_world @ v.co for v in cm.vertices], [p.vertices[:] for p in cm.polygons]); ec.to_mesh_clear()
    eb = body.evaluated_get(dg); me = eb.to_mesh()
    if len(me.vertices) != len(body.data.vertices): eb.to_mesh_clear(); print('hide_under: vertex count differs, skipped'); return 0
    R = body.matrix_world.to_3x3()
    cov = np.zeros(len(me.vertices), bool)
    for v in me.vertices:
        p = body.matrix_world @ v.co; n = (R @ v.normal).normalized()
        cov[v.index] = tree.ray_cast(p - n * 0.002, n, reach)[0] is not None
    eb.to_mesh_clear()
    nb = [[] for _ in body.data.vertices]
    for e in body.data.edges: a, b = e.vertices; nb[a].append(b); nb[b].append(a)
    for _ in range(erode): cov = np.array([c and all(cov[j] for j in nb[i]) for i, c in enumerate(cov)])
    old = body.vertex_groups.get(group)
    vg = old or body.vertex_groups.new(name=group)
    idx = [int(i) for i in np.nonzero(cov)[0]]
    if idx: vg.add(idx, 1.0, 'REPLACE')
    mk = body.modifiers.get('cm_hide') or body.modifiers.new('cm_hide', 'MASK')
    mk.vertex_group = group; mk.invert_vertex_group = True
    mk.show_viewport = False; mk.show_render = True                    # later steps read the whole body; only the render hides it
    names = [m.name for m in body.modifiers]
    arm = max((i for i, m in enumerate(body.modifiers) if m.type == 'ARMATURE'), default=-1)
    body.modifiers.move(names.index('cm_hide'), arm + 1)                 # after the armature, before smoothing
    print('hide_under %s: %d body points hidden' % (cloth.name, len(idx)))
    return len(idx)

BLOUSE_CUTS = {   # sleeve end along the upper arm, hem below the chest's front point
    'short': dict(sleeve=0.42, drop=0.085), 'cap': dict(sleeve=0.20, drop=0.075), 'elbow': dict(sleeve=0.80, drop=0.10),
    'sleeveless': dict(sleeve=0.0, drop=0.08), 'long': dict(sleeve=0.42, drop=0.13)}
NECKS = {'scoop': dict(neck=0.055, neck_tilt=0.85), 'deep': dict(neck=0.075, neck_tilt=0.95), 'high': dict(neck=0.035, neck_tilt=0.6)}

def breast_band(body, rig, co, arm, mat, name='blouse_stanapatta'):
    """A breast band (stanapatta): a cloth wrapped tight round the chest, across the bust and under the arms."""
    import bmesh
    _, nk, _ = O.bone_world(rig, 'DEF-spine.004'); _, c3, _ = O.bone_world(rig, 'DEF-spine.003')
    tors = co[(arm < 0.12) & (np.abs(co[:, 0] - nk.x) < 0.17) & (co[:, 2] > c3.z - 0.12) & (co[:, 2] < nk.z - 0.04)]
    if not len(tors): return None
    apex = tors[np.argmin(tors[:, 1])]
    zc = apex[2] - 0.012
    band = O.wrap_band(co[arm < 0.12], (nk.x, nk.y, zc), (0, 0, 1), (1, 0, 0), np.linspace(-0.065, 0.055, 7),
                       [0.006, 0.008, 0.009, 0.009, 0.009, 0.008, 0.006], mat, name, K=96, thick=0.003, slab=0.012, jitter=0.001,
                       wave=(0.0008, 11), disp=0.002, disp_scale=0.02)
    if band: hide_under(body, band, reach=0.04)
    return band

def _upper_cloth(body, rig, co, arm, torso, waist, up, st, mat):
    """The uttariya worn as the plan says: across the chest from the left or right shoulder, round both shoulders
    (a shawl), tied round the hips, or not at all."""
    us = st.get('utt_style', 'L'); w = st.get('uttw', 0.05)
    under = [O.posed_co(o) for o in bpy.data.objects if o.type == 'MESH' and o.name.split('.')[0] in ('blouse', 'blouse_stanapatta', 'blouse_trim', 'choli')]
    under = np.concatenate(under) if under else None            # worn over the blouse: laid round it, not round the skin
    if us in ('L', 'R'):
        # its lower end lies over the waist cloth and the girdle, all of it (half under them it came out in rags)
        dg = bpy.context.evaluated_depsgraph_get(); dg.update(); more = [under] if under is not None else []
        out = 0.012 if ((st.get('jewels') or {}).get('girdle') or (st.get('jewels') is None and st.get('gold_belt'))) else 0.002
        for o in bpy.data.objects:
            if o.type != 'MESH' or o.name.split('.')[0] not in ('waist_sash', 'belt'): continue
            ev = o.evaluated_get(dg); me = ev.to_mesh(); A = np.array([(o.matrix_world @ v.co)[:] for v in me.vertices]); ev.to_mesh_clear()
            d = A[:, :2] - A[:, :2].mean(0); A[:, :2] += d / (np.linalg.norm(d, axis=1, keepdims=True) + 1e-9) * out; more.append(A)
        under = np.concatenate(more) if more else None
        return O.torso_sash(body, rig, mat, width=w, side=us, under=under)
    if us == 'shawl': return O.shawl(body, rig, mat, name='uttariya', under=under)
    if us == 'waist':
        # over the hips, its upper edge on the waist band (whose margin there is 17 to 21 mm: dress())
        return O.waist_wrap(body, waist, up, np.linspace(-0.112, -0.034, 6), [0.026, 0.030, 0.031, 0.030, 0.028, 0.025], mat, 'uttariya', tuck=-0.018,
                            wave=0.002, disp=0.005, top=0.03)
    return None

def jewellery(body, rig, co, st, J, female):
    """Ornaments from the plan's jewels dict: necklaces, armlets, bracers, bangles, ear rings, the sacred thread, a girdle,
    anklets, feathers and Karna's armour.  The crown is made in build() (it replaces the head's circlet)."""
    obs = []; mats = {}
    def M(kind):
        if kind not in mats: mats[kind] = _metal(kind)
        return mats[kind]
    leather = O.mat_leather()
    torso = co[O.group_sum(body, ('upper_arm', 'forearm', 'hand', 'f_', 'thumb', 'palm')) < 0.35]
    _, s1h, s1t = O.bone_world(rig, 'DEF-spine.001'); up = O.P3(s1t - s1h); up /= np.linalg.norm(up); waist = O.P3(s1h)
    if J.get('kavacha'):                                      # Karna's natural armour: a gold shell of plates over the trunk
        kv = blouse(body, rig, O.mat_scales('Kavacha'), name='blouse_kavacha', sleeve=0.0, drop=0.25, neck=0.03, neck_tilt=0.5)
        if kv: obs.append(kv)
    nk = J.get('necklace'); nm = J.get('neck_metal') or 'gold'
    if nk in ('chain', 'double', 'heavy', 'collar'):
        lay = dict(chain=[(0.5, 0.006)], double=[(0.5, 0.009), (1.0, 0.006)], heavy=[(0.3, 0.011), (0.72, 0.009), (1.12, 0.008)],
                   collar=[(0.12, 0.0065), (0.27, 0.0065), (0.42, 0.0065), (0.57, 0.0065), (0.74, 0.007)])[nk]
        last = None
        for i, (d, r) in enumerate(lay):
            last = necklace(body, rig, M(nm), drop=d, r=r * (0.8 if female else 1.0), name='necklace' if i == 0 else 'necklace%d' % (i + 1))
            obs.append(last)
        if nk == 'heavy' and last is not None:                # a pendant at the front of the longest chain
            vv = np.array([last.matrix_world @ v.co for v in last.data.vertices])
            p = vv[np.argmin(vv[:, 1] + 0.5 * vv[:, 2] + 2.0 * np.abs(vv[:, 0] - np.median(vv[:, 0])))]      # front middle, lowest
            obs.append(_blob(p + np.array([0, -0.002, -0.010]), 0.012, _gem('Ruby'), (0.9, 0.5, 1.3), 'pendant'))
    elif nk == 'garland':                                     # a long string of flowers and seeds (Krishna's vaijayanti)
        fl = [O.mat_leather('Flower%d' % i, c_, 0.6) for i, c_ in enumerate(((0.55, 0.05, 0.04), (0.70, 0.66, 0.55), (0.62, 0.38, 0.02), (0.05, 0.20, 0.04)))]
        obs.append(necklace(body, rig, fl[0], drop=1.3, r=0.010, name='mala', K=180, beads=True, mats=fl, rand=0.3))
        obs.append(necklace(body, rig, M(nm), drop=0.35, r=0.008, name='necklace'))
    elif nk in BEADS:
        r = dict(mala=0.0065, pearl=0.0045, bone=0.0075, wood=0.0060, seed=0.0042, clay=0.0060, shell=0.0055, lac=0.005)[nk]
        obs.append(necklace(body, rig, M(nk), drop=0.9 if nk == 'mala' else 0.6, r=r, name='mala', K=160, beads=True,
                            rand=0.45 if nk in ('bone', 'wood') else 0.15))
        if nk == 'pearl' and female: obs.append(necklace(body, rig, M(nm), drop=0.25, r=0.005, name='necklace'))
    if J.get('thread'):                                       # yajnopavita: a thin white cord from the left shoulder to the right hip
        cord = O.mat_cloth('Yajnopavita', (0.75, 0.72, 0.62), weave=3000, fold=0.2)
        obs.append(O.torso_sash(body, rig, cord, name='strap_yajnopavita', width=0.0018, side='L', margin=[0.0015, 0.0025, 0.0015], n=3,
                                thick=0.0015, disp=0.0))
    for s in ('L', 'R'):
        a = J.get('armlet')
        if a:
            m = M(a) if a not in ('bead',) else M('bead'); sty = J.get('armlet_style', 'band')
            if a in ('cord',): obs.append(limb_band(body, rig, co, 'DEF-upper_arm.' + s, 0.55, m, 'armlet_' + s, ([-0.002, 0, 0.002], [0.001, 0.002, 0.001])))
            elif sty == 'double' or a in ('bead', 'bone'):
                for t in (0.44, 0.56): obs.append(limb_band(body, rig, co, 'DEF-upper_arm.' + s, t, m, 'armlet_' + s, ([-0.006, 0, 0.006], [0.002, 0.0045, 0.002])))
            elif sty == 'coil':
                for t in (0.42, 0.50, 0.58): obs.append(limb_band(body, rig, co, 'DEF-upper_arm.' + s, t, m, 'armlet_' + s, ([-0.003, 0, 0.003], [0.0015, 0.0035, 0.0015])))
            else:
                obs.append(limb_band(body, rig, co, 'DEF-upper_arm.' + s, 0.50, m, 'armlet_' + s,
                                     ([-0.020, -0.012, 0.0, 0.012, 0.020], [0.002, 0.006, 0.0085, 0.006, 0.002])))
        br = J.get('bracer')
        if br:
            fa = co[O.group_sum(body, (f'forearm.{s}',)) > 0.5]
            _, h, _ = O.bone_world(rig, f'DEF-forearm.{s}'); _, _, t = O.bone_world(rig, f'DEF-forearm.{s}.001')
            h = O.P3(h); t = O.P3(t); ax = t - h; Lf = np.linalg.norm(ax)
            # (the common leather in a warm light was the colour of a darker skin: a king with two-coloured arms)
            bm = O.mat_leather('ArmLeather', (0.050, 0.017, 0.009), 0.42) if br == 'leather' else M(br)
            obs.append(O.wrap_band(fa, h + ax * 0.70, ax, (0, 1, 0), np.linspace(-0.22, 0.22, 7) * Lf, 0.004, bm, f'bracer_{s}', K=48, thick=0.003, slab=0.018))
            if br == 'leather':                                      # metal rims, or a plaited cord at both ends
                mt = J.get('armlet') in METALS and J.get('armlet') not in ('iron',)
                rim = M(J['armlet']) if mt else O.mat_cloth('ArmCord', (0.46, 0.34, 0.19), weave=500, fold=0.2)
                for tt in (0.47, 0.93):
                    obs.append(O.wrap_band(fa, h + ax * tt, ax, (0, 1, 0), [-0.007, 0.0, 0.007] if mt else [-0.004, 0.0, 0.004], [0.006, 0.009, 0.006] if mt else [0.006, 0.008, 0.006],
                                           rim, f'bracer_rim_{s}', K=48, thick=0.002, slab=0.018))
        bg = J.get('bangles'); n = int(J.get('bangle_n') or 0)
        if bg and n and not br:
            for i in range(n):
                obs.append(limb_band(body, rig, co, 'DEF-forearm.' + s, 0.93 - 0.055 * i, M(bg), f'bangle_{s}',
                                     ([-0.004, 0.0, 0.004], [0.003, 0.006, 0.003] if bg in METALS else [0.004, 0.0075, 0.004])))
        an = J.get('anklets')
        if an:
            obs.append(limb_band(body, rig, co, 'DEF-shin.' + s, 0.90, M(an), f'anklet_{s}', ([-0.004, 0.0, 0.004], [0.004, 0.007, 0.004])))
    g = J.get('girdle')
    if g:
        wdt = 0.6 if g == 'chain' else 1.0
        slim = bool(st.get('slim_waist')); hi = 0.027 if slim else 0.062          # (the upper edge of the cloth under it: dress())
        obs.append(O.waist_wrap(body, waist - up * 0.012, up, [-0.014 * wdt, -0.005 * wdt, 0.005 * wdt, 0.014 * wdt], [0.026, 0.028, 0.026, 0.021] if slim else [0.031, 0.034, 0.033, 0.030],
                                M('gold' if g == 'chain' else g), 'kamarband', tuck=-0.017 if slim else -0.027, top=hi + 0.012, sub=1, disp=0, wave=0))
    e = J.get('earrings')
    if e: obs += earrings(body, rig, e, M(e if e in ('bone', 'wood') else (J.get('ear_metal') or 'gold')))
    f = J.get('feather')
    if f: obs += head_feathers(body, rig, f, int(J.get('feather_n') or 1), seed=len(st.get('station', '')), crown=J.get('crown'))
    return obs

def tuck_under(skirt, bands, room=0.007, reach=0.04, down=0.14):
    """The top of the lower garment stays inside the cloth wound round the waist: every vertex of it that lies at the
    band's height is drawn in to `room` under the band's inner side, and what stands over the band's upper edge to the
    edge.  (The front pleats came through the band as a row of coloured teeth, most on the women's skirts.)"""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    if not skirt or not bands: return
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); n = 0
    for b in bands:
        ev = b.evaluated_get(dg); me = ev.to_mesh(); M = b.matrix_world
        vs = [M @ v.co for v in me.vertices]; bvh = BVHTree.FromPolygons(vs, [p.vertices[:] for p in me.polygons]); ev.to_mesh_clear()
        A = np.array([v[:] for v in vs]); c = A.mean(0); lo, hi = A[:, 2].min(), A[:, 2].max()
        W = skirt.matrix_world; Wi = W.inverted()
        for v in skirt.data.vertices:
            p = W @ v.co
            if not (lo < p.z < hi + reach): continue
            d = Vector((p.x - c[0], p.y - c[1], 0.0)); r = d.length
            if r < 1e-4: continue
            d /= r; z = p.z; hit = None
            while hit is None and z > max(lo, p.z - down):            # (over the band's edge, lower in front than behind: the edge itself)
                hit = bvh.ray_cast(Vector((c[0], c[1], z)), d)[3]; z -= 0.004
            if hit is None or (r <= hit - room and z > p.z - 0.006): continue
            hit = min(hit, r + room)
            # (z is now one step under the ring that was hit: what stood over the band's edge goes down behind it)
            v.co = Wi @ Vector((c[0] + d.x * (hit - room), c[1] + d.y * (hit - room), min(p.z, z if z < p.z - 0.006 else p.z))); n += 1
    skirt.data.update(); print('tucked under the waist band:', n, 'of', len(skirt.data.vertices))

def dress(body, rig, st, sim=True, seed=3):
    """Lower garment, sash, shoulder cloth, ornaments and gear from a style dict.  A style with a 'jewels' dict (from
    outfit_style) gets the varied cuts, drapes, patterns and ornaments; one without it is dressed the old way."""
    co = O.posed_co(body)
    arm = O.group_sum(body, ('upper_arm', 'forearm', 'hand', 'f_', 'thumb', 'palm'))
    J = st.get('jewels'); female = bool(st.get('blouse'))
    silk = st.get('silk', False)
    ck = dict(rough=0.62, sheen=0.15, weave=1800, bump=0.15) if silk else dict(weave=1400)
    if J is not None:
        cloth = O.mat_cloth('Dhoti', st['dhoti'], border=st.get('border'), fold=0.3, pattern=st.get('pattern') or 'border',
                            pattern_col=st.get('pattern_col') or (tuple(c * 0.4 for c in st['dhoti'])), **ck)
    else:
        cloth = O.mat_cloth('Dhoti', st['dhoti'], border=st.get('border'), fold=0.3, **ck)
    sash = O.mat_cloth('Sash', st['sash'], weave=700, fold=0.5)
    leather = O.mat_leather('Leather', (0.060, 0.024, 0.012)); metal = _metal(st.get('metal')) if st.get('metal') else None
    obs = []
    torso = co[arm < 0.35]
    _, s1h, s1t = O.bone_world(rig, 'DEF-spine.001'); up = O.P3(s1t - s1h); up /= np.linalg.norm(up); waist = O.P3(s1h)
    # (margins from the lower edge up: thick over the top of the skirt, thin where it leaves the cloth for the skin)
    if st.get('slim_waist'): so, sm = np.linspace(-0.047, 0.023, 5), [0.018, 0.020, 0.017, 0.010, 0.004]
    else: so, sm = np.linspace(-0.06, 0.058, 7), [0.021, 0.024, 0.024, 0.021, 0.017, 0.011, 0.004]
    obs.append(O.waist_wrap(body, waist, up, so, sm, sash, seed=seed))
    if st.get('belt'):
        obs.append(O.waist_wrap(body, waist, up, [-0.013, -0.002, 0.010, 0.021], [0.028, 0.028, 0.025, 0.020], leather, 'belt', tuck=-0.013, top=so[-1] + 0.004, thick=0.004, sub=1, disp=0, wave=0))
    if st.get('blouse'):
        bmat = O.mat_cloth('Choli', st['blouse'], rough=0.62, sheen=0.15, weave=1800, bump=0.12, fold=0.15)
        cut = st.get('blouse_cut', 'short') if J is not None else 'short'
        if cut == 'band': obs.append(breast_band(body, rig, co, arm, bmat))
        else:
            kw = dict(BLOUSE_CUTS.get(cut, BLOUSE_CUTS['short'])); kw.update(NECKS.get(st.get('neck') or 'scoop'))
            bl = blouse(body, rig, bmat, **kw); obs.append(bl)
            tr = st.get('blouse_trim') if J is not None else None
            if bl is not None and tr:                          # a woven gold edge at the hem and the sleeves
                tm = _metal(tr) if tr in METALS else O.mat_cloth('Trim', col(tr), weave=1800, fold=0.2)
                nkx, nky, _ = bl['nk']
                obs.append(O.wrap_band(co[arm < 0.12], (nkx, nky, bl['z_lo'] + 0.005), (0, 0, 1), (1, 0, 0), [-0.004, 0.0, 0.004], [0.010, 0.0115, 0.010],
                                       tm, 'blouse_trim', K=96, thick=0.002, slab=0.010))
                if kw['sleeve'] > 0.1:
                    for s in ('L', 'R'):
                        obs.append(limb_band(body, rig, co, 'DEF-upper_arm.' + s, kw['sleeve'] - 0.02, tm, 'sleeve_trim_' + s,
                                             ([-0.003, 0.0, 0.003], [0.009, 0.0105, 0.009])))
    if J is None:
        if st.get('gold_belt'):
            gm = metal or _metal('gold')
            obs.append(O.waist_wrap(body, waist, up, [-0.028, -0.018, -0.008, 0.0], [0.021, 0.024, 0.022, 0.017], gm, 'kamarband', tuck=-0.013, top=so[-1] + 0.004, sub=1, disp=0, wave=0))
        if st.get('bangles') and metal:
            for s in ('L', 'R'):
                fa = co[O.group_sum(body, (f'forearm.{s}',)) > 0.5]
                _, h, _ = O.bone_world(rig, f'DEF-forearm.{s}'); _, _, t = O.bone_world(rig, f'DEF-forearm.{s}.001')
                h = O.P3(h); t = O.P3(t); ax = t - h
                for tt in (0.80, 0.86, 0.92):
                    obs.append(O.wrap_band(fa, h + ax * tt, ax, (0, 1, 0), [-0.005, 0.0, 0.005], [0.003, 0.006, 0.003], metal, f'bangle_{s}', K=48, thick=0.002, slab=0.012))
    if st.get('chest'):
        _, c3h, c3t = O.bone_world(rig, 'DEF-spine.003'); cu = O.P3(c3t - c3h); cu /= np.linalg.norm(cu)
        obs.append(O.wrap_band(torso, O.P3(c3h) + cu * 0.045, cu, (1, 0, 0), np.linspace(-0.08, 0.08, 8), 0.006, O.mat_cloth('Choli', st['chest'], rough=0.62, sheen=0.15, weave=1800, bump=0.15, fold=0.3), 'choli', thick=0.003, slab=0.014))
    if J is not None:
        if st.get('utt') and st.get('utt_style'):
            obs.append(_upper_cloth(body, rig, co, arm, torso, waist, up, st, O.mat_cloth('Uttariya', st['utt'], weave=700, fold=0.5,
                                                                                       **(dict(sheen=0.2, rough=0.6) if silk else {}))))
    elif st.get('utt'):
        obs.append(O.torso_sash(body, rig, O.mat_cloth('Uttariya', st['utt'], weave=700, fold=0.5), width=st.get('uttw', 0.05)))
    if st.get('strap'):
        obs.append(O.torso_sash(body, rig, leather, 'strap', width=0.022, side='R' if (J is not None and st.get('utt_style') == 'L' and st.get('utt')) else 'L'))
    if J is not None:
        obs += jewellery(body, rig, co, st, J, female)
    else:
        for s in ('L', 'R'):
            if metal:
                ua = co[O.group_sum(body, (f'upper_arm.{s}',)) > 0.5]
                _, h, _ = O.bone_world(rig, f'DEF-upper_arm.{s}'); _, _, t = O.bone_world(rig, f'DEF-upper_arm.{s}.001')
                h = O.P3(h); t = O.P3(t); ax = t - h
                obs.append(O.wrap_band(ua, h + ax * 0.50, ax, (0, 1, 0), [-0.020, -0.012, 0.0, 0.012, 0.020], [0.002, 0.006, 0.0085, 0.006, 0.002], metal, f'armlet_{s}', K=48, thick=0.003, slab=0.016))
            if st.get('bracer'):
                fa = co[O.group_sum(body, (f'forearm.{s}',)) > 0.5]
                _, h, _ = O.bone_world(rig, f'DEF-forearm.{s}'); _, _, t = O.bone_world(rig, f'DEF-forearm.{s}.001')
                h = O.P3(h); t = O.P3(t); ax = t - h; Lf = np.linalg.norm(ax)
                bm = metal if (st['bracer'] == 'gold' and metal) else leather
                obs.append(O.wrap_band(fa, h + ax * 0.70, ax, (0, 1, 0), np.linspace(-0.22, 0.22, 7) * Lf, 0.004, bm, f'bracer_{s}', K=48, thick=0.003, slab=0.018))
                if metal:
                    for tt in (0.47, 0.93):
                        obs.append(O.wrap_band(fa, h + ax * tt, ax, (0, 1, 0), [-0.007, 0.0, 0.007], [0.006, 0.009, 0.006], metal, f'bracer_rim_{s}', K=48, thick=0.002, slab=0.018))
        if st.get('necklace'):
            if st.get('bead'):
                bead = O.mat_leather('Rudraksha', (0.10, 0.035, 0.015), 0.6)
                obs.append(necklace(body, rig, bead, drop=0.9, r=0.0065, name='mala', K=160, beads=True))
            else:
                obs.append(necklace(body, rig, metal or _metal('gold'), drop=0.5, r=0.009))
                if not st.get('one_necklace'): obs.append(necklace(body, rig, metal or _metal('gold'), drop=1.0, r=0.006, name='necklace2'))
    kw = dict(z_top=float(waist[2]) + 0.01, z_hem=st.get('hem', 0.36), seed=seed)
    if female and kw['z_hem'] < 0.2: kw['cut'] = 'ghagra'        # a woman's long skirt: flared, front pleats (lib_outfit)
    obs.append(O.sim_dhoti(body, rig, cloth, **kw) if sim else O.dhoti(body, rig, cloth, **kw))
    tuck_under(obs[-1], [o for o in obs if o and o.name.split('.')[0] == 'waist_sash'])
    if J is not None and st.get('utt') and st.get('utt_style') in ('waist', 'L', 'R'):         # (a shoulder cloth: only what it covers)
        tuck_under(obs[-1], [o for o in obs if o and o.name.split('.')[0] == 'uttariya'], down=0.14 if st['utt_style'] == 'waist' else 0.001)
    g = st.get('gear')
    if g == 'bow': O.back_gear(rig)
    elif g == 'spear': O.spear(rig)
    elif g == 'mace': mace(rig, metal or _metal('gold'))
    return [o for o in obs if o]

def moustache_group(body, name='cm_moustache'):
    me = body.data
    wl = L.vg_weights(body, 'DEF-lip.T.L'); co = np.array([v.co[:] for v in me.vertices])
    lc = (co * wl[:, None]).sum(0) / wl.sum(); dy, dz = lc[1] + 0.152, lc[2] - 1.535
    vg = body.vertex_groups.get(name) or body.vertex_groups.new(name=name); n = 0
    for v in me.vertices:
        x, y, z = v.co; y -= dy; z -= dz; ax = abs(x); w = 0.0
        if ax < 0.031 and 1.5385 < z < 1.5465 - 0.0045 * max(0.0, ax - 0.012) / 0.019 and y < -0.134: w = 1.0      # thinner to the corners
        if ax < 0.030 and y > -0.136: w = 0.0
        if w: vg.add([v.index], w, 'REPLACE'); n += 1
    print(name, n)
    return vg

def _rng(cid, what):
    import hashlib
    return np.random.default_rng(int(hashlib.md5(('%s:%s' % (what, cid)).encode()).hexdigest()[:12], 16))

def facial_hair_plan(cid, beard, years=30, style='', head_kind=''):
    """Seeded look of a man's beard / moustache (same id -> same face).  Lengths, density and shape follow age and
    station: young men wear thin or neat moustaches, warriors and kings often a full or upturned one, old men a
    drooping or full one; full beards range from close-trimmed to a fist's length; sages' beards are long."""
    r = _rng(cid, 'beard'); u = r.random
    d = dict(kind=beard)
    if beard == 'moustache':
        if style == 'rakshasa': opts = (('full', 0.6), ('droop', 0.4))
        elif years < 25: opts = (('thin', 0.5), ('trim', 0.5))
        elif years >= 60: opts = (('droop', 0.4), ('full', 0.4), ('trim', 0.2))
        else: opts = (('curl', 0.32), ('full', 0.28), ('trim', 0.22), ('droop', 0.18))
        k = r.choice(len(opts), p=np.array([p for _, p in opts]) / sum(p for _, p in opts)); st = opts[k][0]
        base = dict(thin=0.008, trim=0.0085, full=0.011, curl=0.013, droop=0.0145)[st]
        d.update(m_style=st, m_len=base * (0.85 + 0.35 * u()), m_density=(0.75 + 0.5 * u()) * (1.4 if style == 'rakshasa' else 1.0),
                 m_spread=0.85 + 0.25 * u())
    elif beard == 'full':
        age_k = 0.8 + 0.5 * min(1.0, max(0.0, (years - 25) / 40))
        d.update(normal=0.0028 * age_k * (0.6 + 0.9 * u()) * (1.5 if style == 'rakshasa' else 1.0), count=int(2800 + 1600 * u()),
                 clump=0.35 * u(), rough=0.002 + 0.004 * u() + (0.006 if style == 'rakshasa' else 0.0), down=0.6 + 0.8 * u())
        if u() < 0.5: d.update(m_style=('full', 'curl', 'droop')[int(u() * 3)], m_len=0.011 + 0.005 * u(), m_density=0.8 + 0.4 * u(), m_spread=1.0)
    elif beard == 'stubble':
        d.update(normal=0.0012 * (0.7 + 0.6 * u()), count=int(1800 + 1400 * u()))
    elif beard == 'long':
        d.update(length=(0.10 + 0.10 * u()) * (1.35 if years >= 80 or head_kind == 'jata' else 1.0), taper=0.3 + 0.5 * u(),
                 width=0.85 + 0.35 * u(), curl=0.5 * u(), m_len=0.028 + 0.015 * u())
    return d

def head(body, rig, kind='short', beard='full', hair_col=None, turban_col=(0.46, 0.13, 0.015), l1='Caucasian', cid='', years=30,
         grey=0.0, style=''):
    """kind: short | turban | crown | bald | jata (an ascetic's matted locks piled on the head) | wild (long uncombed hair);
    beard: full | stubble | moustache | long | none (shape, length and density seeded by the character id: facial_hair_plan)"""
    hm = L.hair_mat('Hair', color=hair_col) if hair_col else L.hair_mat('Hair')
    bm = L.hair_mat('Beard', color=hair_col) if hair_col else L.hair_mat('Beard', melanin=0.97)
    scalp = body.vertex_groups['hair_' + l1]
    fh = facial_hair_plan(cid, beard, years, style, kind); print('facial hair', cid, fh)
    seed = int(_rng(cid, 'hair').integers(1, 2 ** 31))
    if kind in ('short', 'crown'):
        L.add_hair(body, scalp, 'hair', count=4500, length=1.0, normal=(0.018 if years >= 50 else 0.022 + 0.014 * _rng(cid, 'hairtop').random()), align=(0, 0.016, -0.004), children=45, mat=hm, rough=0.004, radius=0.00013, clump=0.35, len_group=L.hair_length_group(body))
    elif kind == 'turban':
        L.add_hair(body, scalp, 'hair', count=3000, length=1.0, normal=0.008, align=(0, 0.004, -0.008), children=20, mat=hm, rough=0.004, radius=0.00014)
    elif kind == 'jata':
        L.jata(body, rig, grey=grey, seed=seed)
    elif kind == 'wild':
        L.long_hair(body, rig, kind='loose', wild=True, length=0.20 + 0.08 * _rng(cid, 'hairlen').random(), grey=grey, seed=seed, n=26000,
                    name='hair_wild')
    if beard == 'full':
        dn = fh['down']
        L.add_hair(body, L.beard_group(body), 'beard', count=fh['count'], length=1.0, normal=fh['normal'], align=(0, -0.001, -fh['normal'] * dn), children=8,
                   mat=bm, seed=seed % 1000 + 7, rough=fh['rough'], radius=0.00012, len_rand=0.5, clump=fh['clump'])
    elif beard == 'stubble':
        L.add_hair(body, L.beard_group(body), 'beard', count=fh['count'], length=1.0, normal=fh['normal'], align=(0, 0, -0.0008), children=5, mat=bm, seed=seed % 1000 + 7, rough=0.002, radius=0.00011, len_rand=0.5)
    elif beard == 'long':
        L.beard_curves(body, rig, length=fh['length'], grey=grey, seed=seed + 1, taper=fh['taper'], width=fh['width'], curl=fh['curl'],
                       moustache_len=fh['m_len'], color=None if grey > 0 else (hair_col or None))
    if fh.get('m_style'):
        L.moustache_curves(body, rig, moustache_group(body), style=fh['m_style'], length=fh['m_len'], density=fh['m_density'],
                           grey=grey, seed=seed + 2, spread=fh['m_spread'])
    obs = []
    if kind == 'turban':
        tm = O.mat_cloth('Turban', turban_col, weave=2600, fold=0.6, bump=0.5)
        base = O.turban(body, rig, tm)
        for o in base:
            if o.name.split('.')[0] != 'turban_0': bpy.data.objects.remove(o)
        obs.append(O.rope_turban(body, rig, tm, turns=8.5, r_rope=0.019))
    elif kind == 'crown':
        obs += circlet(body, rig, _metal('gold'))
    return obs

CHARS = {
    'hero': dict(src='heroB.blend', skin=(0.30, 0.125, 0.065), style='warrior', head='short', beard='full'),
    'minister': dict(src='minister.blend', skin=(0.33, 0.145, 0.08), style='minister', head='turban', beard='long', hair_col=(0.15, 0.145, 0.14), age=1.0),
    'guard': dict(src='guard.blend', skin=(0.27, 0.115, 0.06), style='guard', head='turban', beard='moustache', turban_col=(0.30, 0.03, 0.03)),
    'prince': dict(src='prince.blend', skin=(0.34, 0.15, 0.08), style='prince', head='crown', beard='moustache'),
    'queen': dict(src='queen.blend', obj='mb_female', skin=(0.36, 0.16, 0.09), style='queen', head='own', beard='none', crown=True),
    'guru': dict(src='guru.blend', skin=(0.31, 0.135, 0.07), style='guru', head='turban', beard='long', hair_col=(0.34, 0.33, 0.32), turban_col=(0.55, 0.52, 0.45), age=0.8),
}

def clear_face_hair(body, rig, half=0.062):
    """Shrink the few fitted hair strands that fall across the face (they read as dark scratches in close-ups)."""
    _, h, t = O.bone_world(rig, 'DEF-spine.006')
    n = 0
    for i, ps in enumerate(body.particle_systems):
        if not ps.is_edited: continue
        body.particle_systems.active_index = i
        with bpy.context.temp_override(object=body): bpy.ops.particle.disconnect_hair()
        try:
            for p in ps.particles:
                k = len(p.hair_keys); a = np.zeros(k * 3, np.float32); p.hair_keys.foreach_get('co_local', a); a = a.reshape(-1, 3)
                hit = (np.abs(a[:, 0] - h.x) < half) & (a[:, 1] < h.y - 0.08) & (a[:, 2] > h.z - 0.02) & (a[:, 2] < h.z + 0.125)
                if hit.any():
                    d = a[1] - a[0]; L_ = np.linalg.norm(d) or 1.0
                    for j in range(1, k): a[j] = a[0] + d / L_ * 0.0005 * j
                    p.hair_keys.foreach_set('co_local', a.reshape(-1)); n += 1
        finally:
            with bpy.context.temp_override(object=body): bpy.ops.particle.connect_hair()
    print('clear_face_hair: strands shrunk', n)

def build(body, rig, spec, style=None, head_kind=None, beard=None, sim=True):
    """Skin, clothes, ornaments, hair and head gear for one character.  A roster character (spec['id'] in roster.json)
    gets its own outfit plan laid over the style (outfit_style); OUTFIT_VARIETY=0 turns that off."""
    L.hide_helpers(); L.fix_eyes()
    L.tune_skin(body, spec['skin'], rough=0.44, bump=1.0)
    if spec.get('age') is not None:
        for s in body.material_slots:
            for n in s.material.node_tree.nodes:
                if n.name == 'skin_age': n.outputs[0].default_value = spec['age']
    stt = STYLES[style or spec['style']]
    c = roster_entry(spec.get('id', '')) if spec.get('id') and os.environ.get('OUTFIT_VARIETY', '1') == '1' else None
    if c is not None:
        stt = outfit_style(c, stt)
        print('OUTFIT', spec['id'], json.dumps({k: v for k, v in outfit_plan(c).items()}, default=str))
    dress(body, rig, stt, sim=sim)
    kw = {}
    if spec.get('hair_col'): kw['hair_col'] = spec['hair_col']
    if spec.get('turban_col'): kw['turban_col'] = spec['turban_col']
    if stt.get('turban') and not (c is not None and c.get('turban_col')): kw['turban_col'] = stt['turban']
    hk = head_kind or spec['head']
    J = stt.get('jewels')
    if J is not None:
        crown = J.get('crown')
        if hk == 'crown': hk = 'turban' if crown == 'turban' else 'short'     # the crown is made below, as the plan says
    else:
        crown = 'circlet' if (spec.get('crown') or (stt.get('crown') and hk == 'short')) else None
        if hk == 'crown': crown = None                         # head() puts the circlet on
    hobs = head(body, rig, hk, beard or spec['beard'], cid=spec.get('id', ''), years=spec.get('years', 30),
                grey=spec.get('grey', 0.0), style=spec.get('style_name', ''), **kw)
    if hk == 'own': clear_face_hair(body, rig)
    cm = _metal((J or {}).get('neck_metal') if (J or {}).get('neck_metal') in METALS else 'gold')
    if crown == 'mukuta': mukuta(body, rig, cm)
    elif crown == 'cap':
        mukuta(body, rig, cm, name='crown_cap', height=0.11, prof=CAP_PROF, lobes=8, knob=0.012,
               dome=O.mat_cloth('CapCloth', stt.get('sash') or (0.16, 0.005, 0.012), rough=0.55, sheen=0.3, weave=2400, bump=0.1, fold=0.25))
    elif crown == 'kirita': kirita(body, rig, cm)
    elif crown == 'turban': turban_crest(body, rig, cm, hobs or [o for o in bpy.data.objects if o.name.startswith('turban')])
    elif crown in ('circlet', 'diadem'): circlet(body, rig, cm, thin=crown == 'diadem')
    if spec.get('blindfold'): blindfold(body, rig)
    if stt.get('veil'):                                        # last: it drapes over the hair, ornaments and blindfold
        vb = stt.get('veil_border'); silk = stt.get('silk', False)
        vm = O.mat_cloth('Veil', stt['veil'], weave=1600, fold=0.35, bump=0.12, border=vb, pattern='border' if vb else None, edges=1.6,
                         **(dict(rough=0.6, sheen=0.18) if silk else dict(rough=0.85, sheen=0.05)))
        head_veil(body, rig, vm, seed=len(spec.get('id', '')))
    L.hide_helpers()
