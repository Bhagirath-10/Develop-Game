"""Slow check with Blender: builds the whole city and renders small pictures (air, top-down map, street), then looks at
the pixels: not blank, not black, not burnt out, sky above and ground below.  Pictures stay in pipeline/out/ (smoke_*.jpg)."""
import os, subprocess, sys, time
from PIL import Image, ImageStat
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P = os.path.join(REPO, 'pipeline'); OUT = os.path.join(P, 'out')
os.makedirs(OUT, exist_ok=True)
SMALL = dict(W='480', H='270', SPP='12')
SHOTS = [
    ('smoke_air', 'city_shot.py', dict(CAM='-430,-330,105', TGT='40,30,25', LENS='30', AIR='0.00006', AIRH='120', SUN='7', SKY='1.0', ELEV='14', AZ='245', KELVIN='4300'), True),
    ('smoke_map', 'city_shot.py', dict(ORTHO='800', TGT='60,0,0', AIR='0', SUN='5', SKY='0.6', ELEV='42', AZ='225', KELVIN='5200', EXP='-0.6', PEOPLE='0', HDRI='0'), False),
    ('smoke_street', 'street.py', dict(NCAST=os.environ.get('SMOKE_NCAST', '1'), NEXTRA='2', HAZ='285', SUN='7', SKY='1.0', AIR='0.00025', ELEV='20', AZ='240', KELVIN='4300', CAM='1.9,-47.4,1.95', TGT='-0.4,10,2.4', LENS='36', FOC='9.4'), True),
]
fails = []
def check(ok, msg):
    print(('ok    ' if ok else 'FAIL  ') + msg, flush=True)
    if not ok: fails.append(msg)
for name, script, env, has_sky in SHOTS:
    out = os.path.join(OUT, name + '.jpg')
    if os.path.exists(out): os.remove(out)
    t = time.time()
    r = subprocess.run([sys.executable, os.path.join(P, script)], env={**os.environ, **SMALL, **env, 'OUT': out}, cwd=P, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors='replace')
    ok = r.returncode == 0 and 'RENDER OK' in r.stdout and os.path.exists(out)
    check(ok, '%s: rendered in %.0f s' % (name, time.time() - t))
    if not ok:
        print('\n'.join([l for l in r.stdout.split('\n') if not l.startswith('Fra:')][-40:])); continue
    for want in (('trees',) if script == 'city_shot.py' else ()):
        check(want in r.stdout, '%s: log mentions %s' % (name, want))
    im = Image.open(out).convert('RGB'); w, h = im.size
    check((w, h) == (480, 270), '%s: size %dx%d' % (name, w, h))
    st = ImageStat.Stat(im.convert('L')); mean, sd = st.mean[0], st.stddev[0]
    check(25 < mean < 215, '%s: brightness %.0f (25..215)' % (name, mean))
    check(sd > 18, '%s: contrast %.0f (>18), so the picture is not empty' % (name, sd))
    if has_sky:
        top = ImageStat.Stat(im.crop((0, 0, w, h // 6)).convert('L')).mean[0]; bottom = ImageStat.Stat(im.crop((0, h - h // 6, w, h)).convert('L')).mean[0]
        check(top > bottom + 10, '%s: sky (%.0f) brighter than ground (%.0f)' % (name, top, bottom))
    pink = sum(1 for (r, g, b) in im.resize((160, 90)).getdata() if r > 170 and b > 170 and g < 110) / (160 * 90.0)
    check(pink < 0.002, '%s: no pink areas, so no texture is missing (%.2f%% pink)' % (name, pink * 100))
    colours = len(set(im.resize((48, 27)).getdata()))
    check(colours > 300, '%s: %d different colours in a 48x27 copy (>300)' % (name, colours))
print('\n%d checks failed' % len(fails) if fails else '\nall checks passed')
sys.exit(1 if fails else 0)
