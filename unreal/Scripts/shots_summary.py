"""Turns the output of the CI picture job (unreal.yml, job "pictures") into the folder pushed to the branch results-unreal.

    python3 unreal/Scripts/shots_summary.py --shots <dir> --out <dir> [--run-url URL] [--download success|failure]

<shots> holds vulkan-device.txt, vulkan-features.txt, vulkaninfo.txt, ldd-missing.txt (written by the workflow) and one
folder per attempt: attempt.json (workflow: name, order, display, console commands, exit code), report.json and
NN_<view>.png (the game's -RathayugaShots mode, RathayugaShots.h) and game.log.

<out> gets README.md (what happened, plainly: which attempt made which pictures with which settings, why an attempt made
none), report.json (everything together), one folder per attempt (pictures, report, log excerpt) and the device files.
Writes pictures=<n> (pictures of the best attempt) to $GITHUB_OUTPUT when that is set. No engine needed; Pillow is used
when installed (pictures saved as RGB, blank-picture check), else the files are copied as they are.
"""
import argparse
import datetime
import json
import os
import re
import shutil
import struct

try:
    from PIL import Image, ImageStat
except ImportError:  # the static test runs without Pillow
    Image = None

GI = {'0': 'none', '1': 'Lumen', '2': 'screen-space GI', '3': 'plugin'}
REFL = {'0': 'none', '1': 'Lumen', '2': 'screen-space reflections', '3': 'plugin'}
AA = {'0': 'none', '1': 'FXAA', '2': 'TAA', '3': 'MSAA', '4': 'TSR'}
SG_NAMES = ['sg.ResolutionQuality', 'sg.ViewDistanceQuality', 'sg.AntiAliasingQuality', 'sg.ShadowQuality',
            'sg.GlobalIlluminationQuality', 'sg.ReflectionQuality', 'sg.PostProcessQuality', 'sg.TextureQuality',
            'sg.EffectsQuality', 'sg.FoliageQuality', 'sg.ShadingQuality']
LEVELS = {'0': 'low', '1': 'medium', '2': 'high', '3': 'epic', '4': 'cinematic'}
LOG_KEYS = re.compile(r'LogRathayuga|LogVulkanRHI|LogVulkan|LogRHI|LogInit: Display: (?:RHI|Using)|Fatal|Error:|Assertion failed|'
                      r'Signal \d|Segmentation|error while loading shared libraries|cannot open display|Refusing to run|'
                      r'SM6|SM5|lavapipe|llvmpipe|No compatible|not supported|RenderOffscreen', re.I)
HINTS = [
    (re.compile(r'error while loading shared libraries', re.I), 'a system library is missing (see ldd-missing.txt)'),
    (re.compile(r'Refusing to run with the root', re.I), 'the game refuses to run as root'),
    (re.compile(r'cannot open display|Unable to open display|SDL_Init failed|No available video device', re.I), 'no display: the window could not be opened'),
    (re.compile(r'SM6.*not supported|not support.*SM6|requires SM6', re.I), 'the device lacks a Shader Model 6 feature'),
    (re.compile(r'No compatible|Vulkan.*not (?:supported|available)|Failed to (?:create|initialize) Vulkan|vkCreate\w+ failed|VK_ERROR_\w+', re.I),
     'the Vulkan device was refused or failed to start'),
    (re.compile(r'Signal 11|Segmentation fault|SIGSEGV|Unhandled Exception', re.I), 'the game crashed'),
    (re.compile(r'Assertion failed|Fatal error', re.I), 'the engine stopped on an assertion or fatal error'),
]


def read_json(path):
    try:
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def read_text(path, limit=None):
    try:
        with open(path, encoding='utf-8', errors='replace') as f:
            text = f.read()
    except OSError:
        return ''
    return text if limit is None else text[:limit]


def png_size(path):
    with open(path, 'rb') as f:
        head = f.read(24)
    if head[:8] != b'\x89PNG\r\n\x1a\n':
        return None
    return struct.unpack('>II', head[16:24])


def copy_picture(src, dst):
    """Copies a picture (as RGB when Pillow is there) and returns what can be said about it."""
    info = {'file': os.path.basename(dst), 'bytes': os.path.getsize(src)}
    if Image is not None:
        try:
            with Image.open(src) as im:
                rgb = im.convert('RGB')
                rgb.save(dst, optimize=True)
                stat = ImageStat.Stat(rgb.convert('L'))
                info.update(width=rgb.width, height=rgb.height, mean=round(stat.mean[0], 1), std=round(stat.stddev[0], 1))
                info['blank'] = stat.stddev[0] < 3.0
                info['dark'] = stat.mean[0] < 10.0
                return info
        except Exception as exc:  # keep the original file and say so
            info['check'] = 'not readable by Pillow: %s' % exc
    shutil.copyfile(src, dst)
    size = None
    try:
        size = png_size(src)
    except OSError:
        pass
    if size:
        info.update(width=size[0], height=size[1])
    return info


def log_excerpt(path, head=60, tail=90):
    lines, last = [], None
    for line in read_text(path).splitlines():
        line = line.rstrip()
        if LOG_KEYS.search(line) and line != last:
            lines.append(line[:400])
            last = line
    if len(lines) > head + tail:
        lines = lines[:head] + ['... (%d lines left out) ...' % (len(lines) - head - tail)] + lines[-tail:]
    return lines


def diagnose(att, rep, log_lines, log_text):
    """Plain sentences: why an attempt made fewer pictures than planned."""
    out = []
    code = att.get('exit_code') if att else None
    if rep is None:
        out.append('the game wrote no report.json, so it never reached the map with the screenshot mode running '
                   '(it did not start, or stopped while starting)')
    else:
        settle = rep.get('settle') or {}
        if not settle.get('done'):
            out.append('the world never settled (last state: %s)' % (settle.get('state') or 'unknown'))
        elif settle.get('timed_out'):
            out.append('the world did not settle within the time limit (state: %s); the pictures were taken anyway' % settle.get('state'))
        if not rep.get('finished'):
            out.append('the game did not finish the screenshot run (stopped from outside: last note "%s")' % rep.get('reason'))
        elif rep.get('reason') and rep.get('reason') != 'all views done':
            out.append('the screenshot run ended with: %s' % rep.get('reason'))
        for v in rep.get('views') or []:
            if not v.get('ok'):
                out.append('view %s: %s' % (v.get('name'), v.get('message')))
    if code == 124 or code == 137:
        out.append('the workflow stopped the game at its time limit (exit code %s)' % code)
    elif code not in (None, 0):
        out.append('the game exited with code %s' % code)
    for rx, hint in HINTS:
        if rx.search(log_text):
            out.append('the log suggests: ' + hint)
    if rep is None and not log_lines:
        out.append('the log has no engine lines at all (see game.log in the artifact unreal-pictures)')
    return out


def setting_lines(rep):
    r = (rep or {}).get('render') or {}
    cv = r.get('cvars') or {}
    rows = [
        ('Graphics API', r.get('rhi') or '?'),
        ('Device', r.get('adapter') or '?'),
        ('Feature level', r.get('feature_level') or '?'),
        ('Resolution', '%sx%s' % (r.get('width'), r.get('height'))),
        ('Global illumination', '%s (r.DynamicGlobalIlluminationMethod %s, r.Lumen.DiffuseIndirect.Allow %s)' % (
            GI.get(str(cv.get('r.DynamicGlobalIlluminationMethod')), '?'), cv.get('r.DynamicGlobalIlluminationMethod'), cv.get('r.Lumen.DiffuseIndirect.Allow'))),
        ('Reflections', '%s (r.ReflectionMethod %s, r.Lumen.Reflections.Allow %s)' % (
            REFL.get(str(cv.get('r.ReflectionMethod')), '?'), cv.get('r.ReflectionMethod'), cv.get('r.Lumen.Reflections.Allow'))),
        ('Lumen as the settings ask', 'GI %s, reflections %s' % ('on' if r.get('lumen_gi_by_cvars') else 'off', 'on' if r.get('lumen_reflections_by_cvars') else 'off')),
        ('Nanite', 'on' if r.get('nanite_by_cvars') else 'off'),
        ('Virtual shadow maps', 'on' if r.get('virtual_shadows_by_cvars') else 'off'),
        ('Anti-aliasing', '%s (r.AntiAliasingMethod %s)' % (AA.get(str(cv.get('r.AntiAliasingMethod')), '?'), cv.get('r.AntiAliasingMethod'))),
        ('Screen percentage', str(cv.get('r.ScreenPercentage'))),
        ('View distance scale', str(cv.get('r.ViewDistanceScale'))),
    ]
    for n in SG_NAMES:
        v = str(cv.get(n))
        rows.append((n, '%s (%s)' % (v, LEVELS.get(v, '?'))))
    return rows


def short_settings(rep, att):
    r = (rep or {}).get('render') or {}
    cv = r.get('cvars') or {}
    if not r:
        return 'asked for: ' + ', '.join((att or {}).get('console') or []) if att else 'unknown'
    return '%s %s, %sx%s, GI %s, reflections %s, Nanite %s, virtual shadows %s, AA %s, shadows sg %s, view distance sg %s' % (
        r.get('rhi') or '?', r.get('feature_level') or '?', r.get('width'), r.get('height'),
        GI.get(str(cv.get('r.DynamicGlobalIlluminationMethod')), '?') if r.get('lumen_gi_by_cvars') or str(cv.get('r.DynamicGlobalIlluminationMethod')) != '1' else 'Lumen asked but not allowed by sg',
        REFL.get(str(cv.get('r.ReflectionMethod')), '?') if r.get('lumen_reflections_by_cvars') or str(cv.get('r.ReflectionMethod')) != '1' else 'Lumen asked but not allowed by sg',
        'on' if r.get('nanite_by_cvars') else 'off', 'on' if r.get('virtual_shadows_by_cvars') else 'off',
        AA.get(str(cv.get('r.AntiAliasingMethod')), '?'), cv.get('sg.ShadowQuality'), cv.get('sg.ViewDistanceQuality'))


def summarize(shots, out, run_url='', download='success'):
    os.makedirs(out, exist_ok=True)
    attempts = []
    for name in sorted(os.listdir(shots)) if os.path.isdir(shots) else []:
        d = os.path.join(shots, name)
        if not os.path.isdir(d):
            continue
        att = read_json(os.path.join(d, 'attempt.json')) or {'name': name, 'order': 99}
        rep = read_json(os.path.join(d, 'report.json'))
        log_path = os.path.join(d, 'game.log')
        log_text = read_text(log_path)
        excerpt = log_excerpt(log_path)
        od = os.path.join(out, name)
        os.makedirs(od, exist_ok=True)
        pics = []
        for f in sorted(os.listdir(d)):
            if f.lower().endswith('.png'):
                pics.append(copy_picture(os.path.join(d, f), os.path.join(od, f)))
        for f in ('report.json', 'attempt.json', 'log-tail.txt'):
            if os.path.exists(os.path.join(d, f)):
                shutil.copyfile(os.path.join(d, f), os.path.join(od, f))
        with open(os.path.join(od, 'log-excerpt.txt'), 'w', encoding='utf-8') as f:
            f.write('\n'.join(excerpt) + '\n')
        attempts.append(dict(name=name, attempt=att, report=rep, pictures=pics, log=excerpt,
                             problems=diagnose(att, rep, excerpt, log_text)))
    attempts.sort(key=lambda a: (a['attempt'].get('order', 99), a['name']))
    for f in ('vulkan-device.txt', 'vulkan-features.txt', 'vulkaninfo.txt', 'ldd-missing.txt'):
        if os.path.exists(os.path.join(shots, f)):
            shutil.copyfile(os.path.join(shots, f), os.path.join(out, f))

    best = None
    for a in attempts:
        if a['pictures'] and (best is None or len(a['pictures']) > len(best['pictures'])):
            best = a
    total = len(best['pictures']) if best else 0

    now = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')
    L = ['# RATHAYUGA in Unreal Engine 5.5: pictures from CI', '',
         'Run: %s (%s)' % (run_url or 'local', now), '',
         'These are real frames of the packaged Linux Development build of the game (`rathayuga-linux.tar` of the same run), '
         'rendered on a GitHub runner **without a GPU** by Mesa\'s software Vulkan driver (lavapipe, on the CPU), in a virtual '
         'X screen. The game\'s screenshot mode (`-RathayugaShots`, `unreal/Source/Rathayuga/RathayugaShots.h`) waited for the '
         'tiles to load, let a fixed number of frames pass, placed the camera for each view and saved the frame. Frame times '
         'are those of the CPU renderer, not of a real graphics card. Only the tiles imported in this run are in the build, so '
         'the world ends at their edges.', '',
         'The normal PC look of the game is Epic settings with Lumen global illumination and reflections, Nanite and virtual '
         'shadow maps (`unreal/Config/DefaultEngine.ini`). **The settings these pictures really used are listed below, as the '
         'game itself reported them.**', '',
         '## Outcome', '']
    if download != 'success':
        L += ['- The package `rathayuga-linux.tar` could not be downloaded from the run (download step: %s), so the game was not started.' % download]
    if not attempts and download == 'success':
        L += ['- The game was not started (no attempt folder): see the job log.']
    for a in attempts:
        rep, att = a['report'], a['attempt']
        planned = (rep or {}).get('views_planned', '?')
        L.append('- **%s** (%s, up to %s min): %d of %s pictures in %s s; %s.' % (
            a['name'], 'virtual X screen' if att.get('display') == 'xvfb' else 'offscreen' if att.get('display') else '?',
            att.get('minutes', '?'), len(a['pictures']), planned, att.get('seconds', '?'), short_settings(rep, att)))
        for p in a['problems']:
            L.append('  - %s' % p)
        if a['pictures']:
            blank = [p['file'] for p in a['pictures'] if p.get('blank')]
            dark = [p['file'] for p in a['pictures'] if p.get('dark') and not p.get('blank')]
            if blank:
                L.append('  - these pictures are one flat colour (nothing rendered?): %s' % ', '.join(blank))
            if dark:
                L.append('  - these pictures are nearly black: %s' % ', '.join(dark))
    L.append('')
    if best:
        L += ['Shown below: attempt **%s**.' % best['name'], '']
    else:
        L += ['**No picture was made.** The reasons above come from the game\'s report and log; the full logs are in the '
              'artifact `unreal-pictures` of the run, the log excerpts in the attempt folders here.', '']

    if best:
        rep = best['report'] or {}
        views = {v.get('file'): v for v in rep.get('views') or [] if v.get('file')}
        L += ['## Pictures (%s)' % best['name'], '']
        for i, p in enumerate(best['pictures']):
            v = views.get(p['file'], {})
            cam, sun = v.get('camera') or {}, v.get('sun') or {}
            L += ['### %d. %s' % (i + 1, v.get('name') or p['file']), '', v.get('note', ''), '',
                  '![%s](%s/%s)' % (p['file'], best['name'], p['file']), '']
            bits = []
            if cam:
                bits.append('%s at %.3f, %.3f km, %.1f m, pitch %.0f, yaw %.0f, field of view %.0f' % (
                    cam.get('mode', '?'), cam.get('x_km', 0), cam.get('y_km', 0), cam.get('z_m', 0), cam.get('pitch_deg', 0),
                    cam.get('yaw_deg', 0), cam.get('fov_deg', 0)))
            if sun:
                bits.append('sun %.0f deg high from azimuth %.0f%s' % (sun.get('elevation_deg', 0), sun.get('azimuth_deg', 0),
                                                                       ' (game default)' if sun.get('game_default') else ' (set for this picture)'))
            if v:
                bits.append('%s frames waited, %.0f s, %.0f ms per frame' % (v.get('frames_waited'), v.get('seconds', 0), v.get('avg_frame_ms', 0)))
            if 'width' in p:
                bits.append('%sx%s px' % (p['width'], p['height']) + (', mean brightness %s' % p['mean'] if 'mean' in p else ''))
            L += ['; '.join(bits), '']
        L += ['## Settings the game reported (%s)' % best['name'], '', '| setting | value |', '|---|---|']
        L += ['| %s | %s |' % (k, str(v).replace('|', '/')) for k, v in setting_lines(rep)]
        settle, fm = rep.get('settle') or {}, rep.get('frame_ms') or {}
        L += ['', 'World ready after %.0f s (%s frames)%s; warm-up %s frames; %s frames per view; whole run %.0f s, %s frames; '
              'frame time average %.0f ms, median %.0f ms, slowest %.0f ms.' % (
                  settle.get('seconds', 0), settle.get('frames', '?'), ' (NOT settled: time limit)' if settle.get('timed_out') else '',
                  rep.get('warmup_frames', '?'), rep.get('frames_per_view', '?'), rep.get('total_seconds', 0), rep.get('total_frames', '?'),
                  fm.get('avg', 0), fm.get('median', 0), fm.get('max', 0)), '']
        cmd = (rep.get('render') or {}).get('command_line')
        if cmd:
            L += ['Command line: `%s`' % cmd.replace('`', "'"), '']

    others = [a for a in attempts if a is not best and a['pictures']]
    if others:
        L += ['## Pictures of the other attempts', '']
        for a in others:
            L += ['**%s**: %s' % (a['name'], short_settings(a['report'], a['attempt'])), '']
            L += ['![%s](%s/%s)' % (p['file'], a['name'], p['file']) for p in a['pictures']] + ['']

    L += ['## Software Vulkan device', '', '```']
    L += (read_text(os.path.join(shots, 'vulkan-device.txt')).strip() or '(vulkaninfo found no device)').splitlines()
    L += ['```', '', 'Features the engine may ask for:', '', '```']
    L += (read_text(os.path.join(shots, 'vulkan-features.txt')).strip() or '(not recorded)').splitlines()
    L += ['```', '']
    missing = read_text(os.path.join(shots, 'ldd-missing.txt')).strip()
    if missing and missing != 'no missing libraries':
        L += ['Missing system libraries of the game binary:', '', '```'] + missing.splitlines() + ['```', '']
    L += ['## Files', '', '- `<attempt>/NN_<view>.png`: the pictures; `<attempt>/report.json`: the game\'s own report (views, '
          'camera, sun, frame times, device, every setting); `<attempt>/attempt.json`: how the workflow started it; '
          '`<attempt>/log-excerpt.txt`: the engine log lines about the device, the renderer and the screenshot mode.',
          '- Full game logs: artifact `unreal-pictures` of the run.', '']
    with open(os.path.join(out, 'README.md'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(L))

    combined = dict(download=download, run=run_url, pictures=total, best=best['name'] if best else None,
                    attempts=[dict(name=a['name'], attempt=a['attempt'], report=a['report'], pictures=a['pictures'],
                                   problems=a['problems']) for a in attempts])
    with open(os.path.join(out, 'report.json'), 'w', encoding='utf-8') as f:
        json.dump(combined, f, indent=1)
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a') as f:
            f.write('pictures=%d\n' % total)
    return combined


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--shots', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--run-url', default='')
    ap.add_argument('--download', default='success')
    a = ap.parse_args()
    r = summarize(a.shots, a.out, a.run_url, a.download)
    print('pictures: %d (best attempt: %s); attempts: %s' % (r['pictures'], r['best'], ', '.join(
        '%s %d' % (x['name'], len(x['pictures'])) for x in r['attempts']) or 'none'))


if __name__ == '__main__':
    main()
