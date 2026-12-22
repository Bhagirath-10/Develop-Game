"""Static checks of the Unreal project in unreal/ and its workflow (docs/design/17-unreal-engine.md). No engine needed.

    python3 tests/test_unreal.py

What a compiler or the engine would catch later is checked here as far as plain text allows: the project file, the
module and target names, header/source pairs, UCLASS/USTRUCT bodies and generated headers, balanced braces, the
automation test names, the config files, the input mappings, the data-asset properties the import script sets, the
workflow's safety rules (public-only gate on every job, started by hand only, Windows runner only by the owner's hand,
none of the engine's source in a public log or artifact), the Python scripts (compile; asset preparation on a small synthetic glTF; import helpers) and the docs.
"""
import json
import os
import py_compile
import re
import struct
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True   # no __pycache__ in unreal/Scripts

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
U = os.path.join(REPO, 'unreal')
SRC = os.path.join(U, 'Source', 'Rathayuga')
CFG = os.path.join(U, 'Config')
SCRIPTS = os.path.join(U, 'Scripts')
WF = os.path.join(REPO, '.github', 'workflows', 'unreal.yml')
fails = []


def check(ok, msg):
    print(('ok    ' if ok else 'FAIL  ') + msg)
    if not ok:
        fails.append(msg)


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def strip_code(text):
    """C++ without comments, string and character literals (raw strings included)."""
    out, i, n = [], 0, len(text)
    while i < n:
        c = text[i]
        if text.startswith('//', i):
            j = text.find('\n', i)
            i = n if j < 0 else j
        elif text.startswith('/*', i):
            j = text.find('*/', i + 2)
            i = n if j < 0 else j + 2
        elif c == 'R' and i + 1 < n and text[i + 1] == '"' and (i == 0 or not (text[i - 1].isalnum() or text[i - 1] == '_') or text[i - 1] in 'LuU8'):
            m = re.match(r'R"([^(\s]*)\(', text[i:])
            if m:
                end = text.find(')' + m.group(1) + '"', i)
                i = n if end < 0 else end + len(m.group(1)) + 2
                out.append('""')
            else:
                out.append(c)
                i += 1
        elif c in '"\'':
            j = i + 1
            while j < n and text[j] != c:
                j += 2 if text[j] == '\\' else 1
            out.append(c + c)
            i = j + 1
        else:
            out.append(c)
            i += 1
    return ''.join(out)


def py_name(cpp_name, is_bool=False):
    """The Python name Unreal gives a C++ property (bCastShadow -> cast_shadow, TileX -> tile_x)."""
    if is_bool and re.match(r'b[A-Z]', cpp_name):
        cpp_name = cpp_name[1:]
    s = re.sub(r'([A-Z]+)([A-Z][a-z])', r'\1_\2', cpp_name)
    s = re.sub(r'([a-z0-9])([A-Z])', r'\1_\2', s)
    return s.lower()


def ini_sections(path):
    """{section: [(key, value), ...]} keeping +/- prefixes and repeats."""
    secs, cur = {}, None
    for line in read(path).splitlines():
        line = line.strip()
        if not line or line.startswith(';') or line.startswith('#'):
            continue
        m = re.match(r'^\[(.+)\]$', line)
        if m:
            cur = m.group(1)
            secs.setdefault(cur, [])
            continue
        if cur is not None and '=' in line:
            k, v = line.split('=', 1)
            secs[cur].append((k.strip(), v.strip()))
    return secs


def ini_get(secs, section, key):
    for k, v in secs.get(section, []):
        if k.lstrip('+') == key:
            return v
    return None


# ---------------------------------------------------------------- 1. project file, module, targets
up = os.path.join(U, 'Rathayuga.uproject')
try:
    proj = json.loads(read(up))
    ok = True
except (OSError, ValueError) as exc:
    proj, ok = {}, False
    print(exc)
check(ok, 'Rathayuga.uproject is valid JSON')
check(proj.get('FileVersion') == 3 and proj.get('EngineAssociation') == '5.5', 'uproject: FileVersion 3, EngineAssociation 5.5')
mods = {m.get('Name'): m for m in proj.get('Modules', [])}
check('Rathayuga' in mods and mods['Rathayuga'].get('Type') == 'Runtime', 'uproject: module Rathayuga (Runtime)')
plugins = {p.get('Name'): p.get('Enabled') for p in proj.get('Plugins', [])}
for p in ('EnhancedInput', 'Interchange', 'Niagara', 'PythonScriptPlugin', 'EditorScriptingUtilities'):
    check(plugins.get(p) is True, 'uproject: plugin %s enabled' % p)
check(plugins.get('ModelingToolsEditorMode') is not True, 'uproject: ModelingToolsEditorMode not enabled')

build_cs = read(os.path.join(SRC, 'Rathayuga.Build.cs'))
check(re.search(r'public\s+class\s+Rathayuga\s*:\s*ModuleRules', build_cs) is not None, 'Build.cs: class Rathayuga : ModuleRules (= module folder name)')
check(re.search(r'public\s+Rathayuga\s*\(\s*ReadOnlyTargetRules\s+Target\s*\)', build_cs) is not None, 'Build.cs: constructor Rathayuga(ReadOnlyTargetRules Target)')
for dep in ('Core', 'CoreUObject', 'Engine', 'InputCore', 'EnhancedInput', 'Json', 'Slate', 'SlateCore'):
    check('"%s"' % dep in build_cs, 'Build.cs: depends on %s' % dep)
for fname, cls, kind in (('Rathayuga.Target.cs', 'RathayugaTarget', 'Game'), ('RathayugaEditor.Target.cs', 'RathayugaEditorTarget', 'Editor')):
    p = os.path.join(U, 'Source', fname)
    t = read(p) if os.path.exists(p) else ''
    check(re.search(r'public\s+class\s+%s\s*:\s*TargetRules' % cls, t) is not None, '%s: class %s : TargetRules' % (fname, cls))
    check('TargetType.%s' % kind in t and 'ExtraModuleNames' in t and '"Rathayuga"' in t, '%s: TargetType.%s with module Rathayuga' % (fname, kind))
    check('BuildSettingsVersion.V5' in t and 'EngineIncludeOrderVersion.Unreal5_5' in t, '%s: build settings of UE 5.5' % fname)

# ---------------------------------------------------------------- 2. C++ sources
headers, sources = {}, {}
for root, _dirs, files in os.walk(SRC):
    for f in files:
        p = os.path.join(root, f)
        if f.endswith('.h'):
            headers[os.path.relpath(p, SRC)] = read(p)
        elif f.endswith('.cpp'):
            sources[os.path.relpath(p, SRC)] = read(p)
check(len(headers) >= 14 and len(sources) >= 19, 'C++: %d headers, %d sources' % (len(headers), len(sources)))
names_h = {os.path.splitext(os.path.basename(h))[0] for h in headers}
for rel in sorted(sources):
    base = os.path.splitext(os.path.basename(rel))[0]
    if rel.startswith('Tests' + os.sep):
        continue
    check(base in names_h, 'C++: %s has its header %s.h' % (rel, base))
    first = re.search(r'^\s*#include\s+"([^"]+)"', sources[rel], re.M)
    check(first is not None and first.group(1) == base + '.h', 'C++: %s includes its own header first' % rel)
for rel in sorted(headers):
    base = os.path.splitext(os.path.basename(rel))[0]
    if not rel.startswith('Tests'):
        check(any(os.path.splitext(os.path.basename(s))[0] == base for s in sources), 'C++: %s has its source %s.cpp' % (rel, base))
all_files = dict(headers)
all_files.update(sources)
for rel, text in sorted(headers.items()):
    check(re.search(r'^#pragma once\s*$', text, re.M) is not None, 'C++: %s has #pragma once' % rel)
    code = strip_code(text)
    reflected = len(re.findall(r'^\s*(UCLASS|USTRUCT|UINTERFACE)\s*\(', code, re.M))
    bodies = len(re.findall(r'\bGENERATED_BODY\s*\(\s*\)', code))
    if reflected:
        base = os.path.splitext(os.path.basename(rel))[0]
        includes = re.findall(r'^\s*#include\s+[<"]([^>"]+)[>"]', text, re.M)
        uinterfaces = len(re.findall(r'^\s*UINTERFACE\s*\(', code, re.M))
        check(bodies == reflected + uinterfaces, 'C++: %s: GENERATED_BODY in every reflected type (%d types, %d bodies)' % (rel, reflected, bodies))
        check(bool(includes) and includes[-1] == base + '.generated.h', 'C++: %s includes %s.generated.h last' % (rel, base))
        for m in re.finditer(r'^\s*(?:UCLASS|UINTERFACE)\s*\([^)]*\)\s*\n\s*class\s+(\w+)\s+(\w+)', code, re.M):
            api, cls = m.group(1), m.group(2)
            check(api in ('RATHAYUGA_API', 'MinimalAPI') or cls.startswith('U') and api == 'RATHAYUGA_API', 'C++: %s: class %s exported (%s)' % (rel, cls, api))
            check(cls[0] in 'AUI' and cls[1:].startswith('Rathayuga'), 'C++: class name %s has the A/U prefix and the Rathayuga name' % cls)
for rel, text in sorted(all_files.items()):
    code = strip_code(text)
    pairs = {'{': '}', '(': ')', '[': ']'}
    stack, bad = [], False
    for ch in code:
        if ch in pairs:
            stack.append(pairs[ch])
        elif ch in pairs.values():
            if not stack or stack.pop() != ch:
                bad = True
                break
    check(not bad and not stack, 'C++: %s has balanced braces, parentheses and brackets' % rel)
    for inc in re.findall(r'^\s*#include\s+"((?:S?Rathayuga)\w*\.h)"', text, re.M):
        check(inc in names_h | {'Rathayuga'} or os.path.splitext(inc)[0] in names_h, 'C++: %s: included %s exists' % (rel, inc))
    # Locals that would hide members of AActor / APawn / ACharacter (an error with Unreal's shadow warnings).
    shadow = re.findall(r'\b(?:\w+\s*\*|const\s+\w+\s*\*|auto\s*\*?)\s*(Controller|Mesh|Owner|Instigator|Tags|RootComponent|InputComponent)\s*=', code)
    check(not shadow, 'C++: %s: no local named like an actor member (%s)' % (rel, ', '.join(shadow)))
tests = {}
for rel, text in sorted(sources.items()):
    for cls, name, flags in re.findall(r'IMPLEMENT_SIMPLE_AUTOMATION_TEST\(\s*(\w+)\s*,\s*"([^"]+)"\s*,([^)]*)\)', text):
        check(name.startswith('Rathayuga.'), 'tests: %s is in the Rathayuga.* group' % name)
        check(name not in tests, 'tests: %s is unique' % name)
        check('EditorContext' in flags and 'ProductFilter' in flags, 'tests: %s runs in the editor (EditorContext, ProductFilter)' % name)
        check(re.search(r'bool\s+%s::RunTest\s*\(' % cls, text) is not None, 'tests: %s has RunTest' % cls)
        tests[name] = rel
    if 'IMPLEMENT_SIMPLE_AUTOMATION_TEST' in text:
        check('#if WITH_DEV_AUTOMATION_TESTS' in text and '#endif' in text, 'tests: %s is inside WITH_DEV_AUTOMATION_TESTS' % rel)
groups = {n.split('.')[1] for n in tests}
check(len(tests) >= 19, 'tests: %d automation tests' % len(tests))
for g in ('Coords', 'TileStreamer', 'Data', 'Input', 'Assets'):
    check(g in groups, 'tests: group Rathayuga.%s exists' % g)
for case in ('Hysteresis', 'TilesNotOnTheMap', 'Teleport', 'MaxResident', 'LoadOrder', 'Pins', 'PhoneRing', 'PcRing'):
    check('Rathayuga.TileStreamer.' + case in tests, 'tests: TileStreamerTests.cs case %s is mirrored' % case)

# Screenshot mode (-RathayugaShots): only with the flag, fixed views, screenshot request, report, quit.
shots_h, shots_cpp = headers.get('RathayugaShots.h', ''), sources.get('RathayugaShots.cpp', '')
gm_cpp = strip_code(sources.get('RathayugaGameMode.cpp', ''))
check(re.search(r'class\s+RATHAYUGA_API\s+ARathayugaShotDirector\s*:\s*public\s+AActor', shots_h) is not None, 'shots: ARathayugaShotDirector actor exists')
check(re.search(r'if\s*\(\s*ARathayugaShotDirector::IsRequested\(\)\s*\)\s*\{[^}]*SpawnActor<ARathayugaShotDirector>', gm_cpp) is not None,
      'shots: the game mode spawns the director only when -RathayugaShots is given')
check('TEXT("RathayugaShots=")' in shots_cpp and 'FScreenshotRequest::RequestScreenshot(' in shots_cpp and 'TEXT("report.json")' in shots_cpp
      and 'FPlatformMisc::RequestExit' in shots_cpp and 'IsPlacedOnGround' in shots_cpp and 'GetPendingTileCount' in shots_cpp,
      'shots: waits for the world, requests screenshots, writes report.json, quits')
for opt in ('RathayugaShotsWarmup=', 'RathayugaShotsFrames=', 'RathayugaShotsMaxMinutes=', 'RathayugaShotsSettleSeconds=', 'RathayugaShotsLabel='):
    check('TEXT("%s")' % opt in shots_cpp, 'shots: option -%s' % opt)
view_names = re.findall(r'TEXT\("([a-z_]+)"\)\s*,\s*TEXT\("[^"]+"\)\s*,\s*8\.', shots_cpp) + re.findall(r'Follow\.Name\s*=\s*TEXT\("([a-z_]+)"\)', shots_cpp)
check(len(set(view_names)) >= 5 and 'Follow.bFollowHero = true' in shots_cpp and re.search(r'SunElevationDeg\s*=\s*[0-9.]+f', shots_cpp) is not None,
      'shots: %d fixed views, one with the follow camera, one at another time of day (%s)' % (len(set(view_names)), ', '.join(sorted(set(view_names)))))
check('"RHI"' in build_cs, 'Build.cs: depends on RHI (device name in the screenshot report)')

# Speeds and start point agree with the preview (preview/build_assets.py).
ba = read(os.path.join(REPO, 'preview', 'build_assets.py'))
ch = headers.get('RathayugaCharacter.h', '')
walk = re.search(r'WalkSpeedKmh\s*=\s*([\d.]+)f', ch)
run = re.search(r'RunSpeedKmh\s*=\s*([\d.]+)f', ch)
check(walk is not None and abs(float(walk.group(1)) - 5.0) < 1e-6 and 'walk=round(5 / 3.6, 2)' in ba, 'character: walk 5 km/h, as the preview (1.39 m/s)')
check(run is not None and abs(float(run.group(1)) - 15.0) < 1e-6 and 'run=round(15 / 3.6, 2)' in ba, 'character: run 15 km/h, as the preview (4.17 m/s)')
coords = headers.get('RathayugaCoords.h', '')
check('StartXKm = 8.68' in coords and 'StartYKm = 9.28' in coords and 'x_km=8.68, y_km=9.28' in ba, 'start point 8.68, 9.28 km as the preview')
check('DefaultOriginXKm = 8' in coords and 'DefaultOriginYKm = 8' in coords, 'origin (8, 8) km (regions.json map.origin)')
regions = json.loads(read(os.path.join(REPO, 'game', 'world', 'regions.json')))
rule = regions.get('map', {}).get('origin', {}).get('unity', '')
check('(x_km - 8)' in rule and '(y_km - 8)' in rule, 'regions.json origin rule still says 8, 8 km')

# ---------------------------------------------------------------- 3. input
inp = strip_code(sources.get('RathayugaInput.cpp', ''))
maps = re.findall(r'Map\w*\(\s*(\w+)\s*,\s*EKeys::(\w+)', inp)
by_action = {}
for action, key in maps:
    by_action.setdefault(action, []).append(key)
for action in ('Move', 'Look', 'Run', 'RunToggle', 'Interact', 'Aim', 'Shoot', 'Jump'):
    keys = by_action.get(action, [])
    check(any(not k.startswith('Gamepad_') for k in keys), 'input: %s has a keyboard/mouse key (%s)' % (action, ', '.join(keys)))
    check(any(k.startswith('Gamepad_') for k in keys), 'input: %s has a gamepad key' % action)
for k in ('W', 'A', 'S', 'D', 'Mouse2D', 'LeftShift', 'E', 'RightMouseButton', 'LeftMouseButton', 'Gamepad_LeftX', 'Gamepad_LeftY', 'Gamepad_RightX', 'Gamepad_RightY'):
    check(any(k == key for _a, key in maps), 'input: key %s is mapped' % k)
touch = sources.get('SRathayugaTouchControls.cpp', '')
for label in ('"RUN"', '"USE"', '"AIM"', '"SHOOT"'):
    check(label in touch, 'touch: button %s' % label)
ch_cpp = sources.get('RathayugaCharacter.cpp', '')
for action in ('Move', 'Look', 'Run', 'RunToggle', 'Interact', 'Aim', 'Shoot', 'Jump'):
    check(re.search(r'BindAction\(\s*InputSet\.%s\.Get\(\)' % action, ch_cpp) is not None, 'character binds %s' % action)

# ---------------------------------------------------------------- 4. config
for f in ('DefaultEngine.ini', 'DefaultGame.ini', 'DefaultInput.ini', 'DefaultEditor.ini', 'DefaultDeviceProfiles.ini', os.path.join('Android', 'AndroidEngine.ini')):
    check(os.path.exists(os.path.join(CFG, f)), 'config: %s exists' % f)
eng = ini_sections(os.path.join(CFG, 'DefaultEngine.ini'))
want = {
    ('/Script/EngineSettings.GameMapsSettings', 'GameDefaultMap'): '/Game/Rathayuga/Maps/L_Hastinapura.L_Hastinapura',
    ('/Script/EngineSettings.GameMapsSettings', 'GlobalDefaultGameMode'): '/Script/Rathayuga.RathayugaGameMode',
    ('/Script/Engine.RendererSettings', 'r.DynamicGlobalIlluminationMethod'): '1',
    ('/Script/Engine.RendererSettings', 'r.ReflectionMethod'): '1',
    ('/Script/Engine.RendererSettings', 'r.Shadow.Virtual.Enable'): '1',
    ('/Script/Engine.RendererSettings', 'r.Nanite.ProjectEnabled'): 'True',
    ('/Script/Engine.RendererSettings', 'r.AntiAliasingMethod'): '4',
    ('/Script/Engine.RendererSettings', 'r.TonemapperFilm'): '1',
    ('/Script/Engine.RendererSettings', 'r.AllowStaticLighting'): 'False',
    ('/Script/AndroidRuntimeSettings.AndroidRuntimeSettings', 'PackageName'): 'com.rathayuga.game',
    ('/Script/AndroidRuntimeSettings.AndroidRuntimeSettings', 'MinSDKVersion'): '26',
    ('/Script/AndroidRuntimeSettings.AndroidRuntimeSettings', 'bBuildForArm64'): 'True',
    ('/Script/AndroidRuntimeSettings.AndroidRuntimeSettings', 'bBuildForX8664'): 'False',
    ('/Script/AndroidRuntimeSettings.AndroidRuntimeSettings', 'bSupportsVulkan'): 'True',
    ('/Script/AndroidRuntimeSettings.AndroidRuntimeSettings', 'bBuildForES31'): 'True',
    ('/Script/AndroidRuntimeSettings.AndroidRuntimeSettings', 'bMultiTargetFormat_ASTC'): 'True',
}
for (sec, key), val in want.items():
    got = ini_get(eng, sec, key)
    check(got == val, 'DefaultEngine.ini [%s] %s=%s (got %s)' % (sec.split('.')[-1], key, val, got))
tsdk = ini_get(eng, '/Script/AndroidRuntimeSettings.AndroidRuntimeSettings', 'TargetSDKVersion')
check(tsdk is not None and tsdk.isdigit() and int(tsdk) >= 35, 'DefaultEngine.ini: TargetSDKVersion %s >= 35 (Google Play)' % tsdk)
check('PCD3D_SM6' in json.dumps(eng.get('/Script/WindowsTargetPlatform.WindowsTargetSettings', [])), 'DefaultEngine.ini: Windows DX12 SM6')
lin = [v for k, v in eng.get('/Script/LinuxTargetPlatform.LinuxTargetSettings', []) if k == '+TargetedRHIs']
check('SF_VULKAN_SM6' in lin and 'SF_VULKAN_SM5' in lin, 'DefaultEngine.ini: Linux Vulkan SM6 and SM5 (SM5 for devices without SM6, e.g. the software Vulkan of the CI pictures)')
andr = ini_sections(os.path.join(CFG, 'Android', 'AndroidEngine.ini'))
check(ini_get(andr, '/Script/Engine.RendererSettings', 'r.DynamicGlobalIlluminationMethod') == '0', 'AndroidEngine.ini: no Lumen GI on phones')
check(ini_get(andr, '/Script/Engine.RendererSettings', 'r.Shadow.Virtual.Enable') == '0', 'AndroidEngine.ini: no virtual shadow maps on phones')
dp = ini_sections(os.path.join(CFG, 'DefaultDeviceProfiles.ini'))
cvars = [v for k, v in dp.get('Android DeviceProfile', []) if k.lstrip('+') == 'CVars']
for cv in ('r.DistanceFieldShadowing=0', 'r.DynamicGlobalIlluminationMethod=0', 'r.Shadow.Virtual.Enable=0'):
    check(cv in cvars, 'DefaultDeviceProfiles.ini [Android]: %s' % cv)
check(any(c.startswith('r.ViewDistanceScale=') and float(c.split('=')[1]) < 1 for c in cvars), 'DefaultDeviceProfiles.ini [Android]: shorter view distance')
game = ini_sections(os.path.join(CFG, 'DefaultGame.ini'))
pk = '/Script/UnrealEd.ProjectPackagingSettings'
check(any('L_Hastinapura' in v for k, v in game.get(pk, []) if k.lstrip('+') == 'MapsToCook'), 'DefaultGame.ini: L_Hastinapura is cooked')
check(any('GameData' in v for k, v in game.get(pk, []) if k.lstrip('+') == 'DirectoriesToAlwaysStageAsUFS'), 'DefaultGame.ini: Content/GameData is staged')
check(any('/Game/Rathayuga' in v for k, v in game.get(pk, []) if k.lstrip('+') == 'DirectoriesToAlwaysCook'), 'DefaultGame.ini: /Game/Rathayuga always cooked (tiles load by path)')
for sec in game:
    m = re.match(r'/Script/Rathayuga\.(\w+)$', sec)
    if m:
        check(any(re.search(r'class\s+RATHAYUGA_API\s+[AU]%s\b' % m.group(1), h) for h in headers.values()), 'DefaultGame.ini: section %s names a class of the module' % sec)
        for k, _v in game[sec]:
            check(any(re.search(r'UPROPERTY\([^)]*\bConfig\b[^)]*\)\s*\n\s*[\w<>:]+\s+%s\b' % re.escape(k), h) for h in headers.values()),
                  'DefaultGame.ini: %s.%s is a Config property' % (m.group(1), k))
inp_ini = ini_sections(os.path.join(CFG, 'DefaultInput.ini'))
check(ini_get(inp_ini, '/Script/Engine.InputSettings', 'DefaultPlayerInputClass') == '/Script/EnhancedInput.EnhancedPlayerInput', 'DefaultInput.ini: Enhanced Input player input')
check(ini_get(inp_ini, '/Script/Engine.InputSettings', 'DefaultInputComponentClass') == '/Script/EnhancedInput.EnhancedInputComponent', 'DefaultInput.ini: Enhanced Input component')
check((ini_get(inp_ini, '/Script/Engine.InputSettings', 'DefaultTouchInterface') or '').startswith('/Engine/MobileResources/HUD/DefaultVirtualJoysticks'), 'DefaultInput.ini: virtual sticks for touch')
gi = read(os.path.join(U, '.gitignore'))
for d in ('Binaries/', 'Intermediate/', 'Saved/', 'DerivedDataCache/', 'Content/GameData/', 'Content/Rathayuga/Imported/'):
    check(d in gi, 'unreal/.gitignore: %s' % d)

# ---------------------------------------------------------------- 5. what import_assets.py sets exists in C++
imp = read(os.path.join(SCRIPTS, 'import_assets.py'))
props = set()
for h in ('RathayugaTileData.h', 'RathayugaHeroData.h', 'RathayugaTileActor.h'):
    for m in re.finditer(r'UPROPERTY\([^)]*\)\s*\n\s*([\w<>:,\s]+?)\s+(\w+)\s*(?:=[^;]*)?;', headers.get(h, '')):
        typ, name = m.group(1), m.group(2)
        props.add(py_name(name, is_bool=(typ.strip() == 'bool')))
engine_props = {'filename', 'destination_path', 'automated', 'replace_existing', 'save', 'compression_settings', 'srgb',
                'flip_green_channel', 'parent', 'blend_mode', 'opacity_mask_clip_value', 'two_sided', 'data_asset_class',
                'enabled', 'nanite_settings', 'collision_trace_flag', 'parameter_name', 'default_value', 'texture',
                'sampler_type', 'r', 'g', 'b', 'a'}
used = set(re.findall(r"set_editor_property\('(\w+)'", imp))
for name in sorted(used - engine_props):
    check(name in props, 'import_assets.py sets %s: a property of the data assets / tile actor' % name)
for cls in sorted(set(re.findall(r'unreal\.(Rathayuga\w+)', imp))):
    check(re.search(r'\b(?:class|struct)\s+RATHAYUGA_API\s+[AUF]%s\b' % cls, '\n'.join(headers.values())) is not None,
          'import_assets.py uses unreal.%s: the C++ type exists' % cls)
check("'/Game/Rathayuga/Imported/World/%s/DA_%s.DA_%s'" in "'%s'" % re.search(r'TEXT\("(/Game/Rathayuga/Imported/World/[^"]+)"\)', sources.get('RathayugaTileData.cpp', '')).group(1)
      and "'%s/World/%s' % (ROOT, tid)" in imp and "'DA_' + tid" in imp, 'tile data asset path agrees between C++ and import_assets.py')
check('/Game/Rathayuga/Imported/Characters/DA_Hero.DA_Hero' in sources.get('RathayugaHeroData.cpp', '') and "HERO_DA = ROOT + '/Characters/DA_Hero'" in imp,
      'hero data asset path agrees between C++ and import_assets.py')

# ---------------------------------------------------------------- 6. scripts
for f in sorted(os.listdir(SCRIPTS)):
    p = os.path.join(SCRIPTS, f)
    if f.endswith('.py'):
        try:
            py_compile.compile(p, cfile=os.path.join(tempfile.gettempdir(), 'rathayuga_%s.pyc' % f), doraise=True)
            ok = True
        except py_compile.PyCompileError as exc:
            ok = False
            print(exc)
        check(ok, 'compiles: unreal/Scripts/%s' % f)
    elif f.endswith('.sh'):
        r = subprocess.run(['bash', '-n', p], capture_output=True, text=True)
        check(r.returncode == 0, 'shell syntax: unreal/Scripts/%s %s' % (f, r.stderr.strip()))
sys.path.insert(0, SCRIPTS)
import import_assets as IA  # noqa: E402  (runs without Unreal: only helpers)
fx = IA.compute_import_fix((0, -100000, 350), (100000, 0, 500))
check(fx['ok'] and fx['yaw_deg'] == 0 and fx['scale'] == 1, 'import fix: expected axes need no correction')
fx = IA.compute_import_fix((0, 0, 3.5), (1000, 1000, 5))
check(fx['ok'] and fx['yaw_deg'] == -90 and fx['scale'] == 100, 'import fix: metres and a quarter turn are found')
fx = IA.compute_import_fix((-500, -500, 0), (500, 500, 5))
check(not fx['ok'], 'import fix: a re-centred ground is reported')
fx = IA.compute_import_fix((0, 0, -50000), (100000, 1, 50000))
check(not fx['ok'], 'import fix: a ground standing on its side is reported')
check(IA.tile_origin_cm(8, 9) == (0.0, -100000.0, 0.0) and IA.world_to_ue_cm(8.68, 9.28, 4.5) == (68000.00000000001, -127999.99999999999, 450.0)
      or (abs(IA.world_to_ue_cm(8.68, 9.28, 4.5)[0] - 68000) < 1e-6 and abs(IA.world_to_ue_cm(8.68, 9.28, 4.5)[1] + 128000) < 1e-6),
      'import: tile corner and start point in Unreal cm (as RathayugaCoords)')
check(IA.pick_clip(['p_sainik_walk', 'p_sainik_crouch_walk', 'idle'], 'walk') == 'p_sainik_walk' and IA.pick_clip(['a'], 'run') is None, 'import: clip names are matched')
png = IA.png_bytes(4, 4, (128, 128, 255, 255))
check(png.startswith(b'\x89PNG') and b'IEND' in png, 'import: default textures are PNG')
engine_names = sorted(set(re.findall(r'unreal\.([A-Z]\w*)(?:\.([A-Z][A-Z0-9_]+)\b)?', imp)))
check(all(len(c) > 1 and (not m or len(m) > 1) for c, m in engine_names), 'import preflight: only real engine names in the script (no "unreal.X" from its own text)')
check('def lod_tools' in imp and 'LOD1 is skipped for every prop' in imp and 'self.lod_tool = False' in imp
      and not re.search(r'get_editor_subsystem\(unreal\.StaticMeshEditorSubsystem\)\s*\n\s*for ', imp),
      'import: prop LOD1 tries several ways and warns once when none works')

import shots_summary as SS  # noqa: E402
with tempfile.TemporaryDirectory() as tmp:
    att = os.path.join(tmp, 'shots', 'lumen_medium')
    os.makedirs(att)
    with open(os.path.join(att, '01_follow_start.png'), 'wb') as f:
        f.write(IA.png_bytes(8, 8, (90, 120, 160, 255)))
    with open(os.path.join(att, 'attempt.json'), 'w') as f:
        json.dump({'name': 'lumen_medium', 'order': 1, 'display': 'xvfb', 'minutes': 45, 'exit_code': 0, 'seconds': 900,
                   'console': ['sg.ShadowQuality 1'], 'args': []}, f)
    with open(os.path.join(att, 'report.json'), 'w') as f:
        json.dump({'finished': True, 'ok': False, 'reason': 'time limit of 45 min reached', 'views_planned': 5, 'views_saved': 1,
                   'views': [{'name': 'follow_start', 'ok': True, 'file': '01_follow_start.png', 'camera': {'mode': 'follow camera of the hero'},
                              'sun': {'elevation_deg': 48, 'azimuth_deg': 120, 'game_default': True}, 'frames_waited': 24},
                             {'name': 'town_wide', 'ok': False, 'file': '', 'message': 'stopped: time limit of 45 min reached'}],
                   'settle': {'done': True, 'timed_out': True, 'state': 'tiles pending 1'},
                   'render': {'rhi': 'Vulkan', 'adapter': 'llvmpipe', 'feature_level': 'SM5', 'width': 1280, 'height': 720,
                              'cvars': {'r.DynamicGlobalIlluminationMethod': '1', 'r.Lumen.DiffuseIndirect.Allow': '1', 'sg.ShadowQuality': '1'},
                              'lumen_gi_by_cvars': True}}, f)
    with open(os.path.join(att, 'game.log'), 'w') as f:
        f.write('LogVulkanRHI: Display: Found 1 device\nnoise\nLogRathayuga: Display: Shots: view 1/5\n')
    os.makedirs(os.path.join(tmp, 'shots', 'basic_sm5'))
    with open(os.path.join(tmp, 'shots', 'basic_sm5', 'game.log'), 'w') as f:
        f.write('LogVulkanRHI: Error: vkCreateDevice failed VK_ERROR_INITIALIZATION_FAILED\n')
    old_out = os.environ.pop('GITHUB_OUTPUT', None)
    res = SS.summarize(os.path.join(tmp, 'shots'), os.path.join(tmp, 'res'), 'run', 'success')
    if old_out is not None:
        os.environ['GITHUB_OUTPUT'] = old_out
    readme = read(os.path.join(tmp, 'res', 'README.md'))
    logs = read(os.path.join(tmp, 'res', 'lumen_medium', 'log-excerpt.txt')) + read(os.path.join(tmp, 'res', 'basic_sm5', 'log-excerpt.txt'))
    check('Found 1 device' in logs and 'Shots: view 1/5' in logs and 'VK_ERROR_INITIALIZATION_FAILED' in logs and 'noise' not in logs and 'vkCreateDevice failed' not in logs,
          'shots_summary.py: the log excerpt holds only what may be public')
    check(res['pictures'] == 1 and res['best'] == 'lumen_medium' and os.path.exists(os.path.join(tmp, 'res', 'lumen_medium', '01_follow_start.png')),
          'shots_summary.py: picks the attempt with the pictures and copies them')
    check('![01_follow_start.png](lumen_medium/01_follow_start.png)' in readme and '| Feature level | SM5 |' in readme and 'Lumen' in readme,
          'shots_summary.py: README shows the pictures and the settings the game reported')
    check('time limit' in readme and 'did not settle' in readme and 'never reached the map' in readme and 'Vulkan device was refused' in readme,
          'shots_summary.py: README says why views or attempts are missing')
    res = SS.summarize(os.path.join(tmp, 'none'), os.path.join(tmp, 'res2'), 'run', 'failure')
    check(res['pictures'] == 0 and 'could not be downloaded' in read(os.path.join(tmp, 'res2', 'README.md')) and 'No picture was made' in read(os.path.join(tmp, 'res2', 'README.md')),
          'shots_summary.py: a missing package is reported, not hidden')

try:
    import numpy as np  # noqa: F401
    have_numpy = True
except ImportError:
    have_numpy = False
if not have_numpy:
    print('skip  prepare_assets.py test (numpy not installed)')
else:
    import prepare_assets as PA
    with tempfile.TemporaryDirectory() as tmp:
        # A synthetic tile: quantized positions with a node scale, an instanced shape, a ground with a layer.
        w = PA.GlbWriter()
        q = np.array([[0, 0, 0], [65535, 0, 0], [0, 0, 65535]], dtype=np.uint16)
        acc_q = w.accessor(q, 5123, 'VEC3', 34962)
        w.gltf['accessors'][acc_q]['normalized'] = True
        idx = w.accessor(np.array([[0], [1], [2]], np.uint32), 5125, 'SCALAR', 34963)
        w.gltf['meshes'].append({'name': 'm0', 'primitives': [{'attributes': {'POSITION': acc_q}, 'indices': idx, 'material': w.material('brick')}]})
        w.gltf['nodes'].append({'name': 'buildings_brick', 'mesh': 0, 'translation': [10.0, 2.0, -20.0], 'scale': [4.0, 1.0, 2.0]})
        tri = w.accessor(np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0]], np.float32), 5126, 'VEC3', 34962, minmax=True)
        tr = w.accessor(np.array([[100, 0, -100], [200, 0, -300]], np.float32), 5126, 'VEC3')
        rot = w.accessor(np.array([[0, 0.7071068, 0, 0.7071068], [0, 0, 0, 1]], np.float32), 5126, 'VEC4')
        w.gltf['meshes'].append({'name': 'm1', 'primitives': [{'attributes': {'POSITION': tri}, 'indices': idx, 'material': w.material('timber')}]})
        w.gltf['nodes'].append({'name': 'buildings_timber_shared000', 'mesh': 1, 'extensions': {'EXT_mesh_gpu_instancing': {'attributes': {'TRANSLATION': tr, 'ROTATION': rot}}}})
        w.gltf['scenes'][0]['nodes'] = [0, 1]
        w.gltf['extensionsUsed'] = ['KHR_mesh_quantization', 'EXT_mesh_gpu_instancing']
        tile = os.path.join(tmp, 'src', 'world', 't_08_09')
        os.makedirs(tile)
        w.save(os.path.join(tile, 't_08_09_static.glb'))
        g = PA.GlbWriter()
        P = np.array([[0, 4, 0], [1000, 4, 0], [0, 4, -1000], [1000, 5, -1000], [680, 4.5, -280]], np.float32)  # last: near the start point
        N = np.tile(np.array([[0, 1, 0]], np.float32), (5, 1))
        C = np.ones((5, 4), np.float32)
        I = np.array([0, 1, 2, 1, 3, 2], np.uint32)
        g.add_mesh('terrain', [{'material': 'terrain_ground_earth', 'P': P, 'N': N, 'UV': None, 'C': C, 'I': I},
                               {'material': 'terrain_ground_grass', 'P': P, 'N': N, 'UV': None, 'C': C, 'I': I}])
        g.gltf['materials'][1]['extras'] = {'layer': 1}
        g.save(os.path.join(tile, 't_08_09_terrain.glb'))
        with open(os.path.join(tile, 't_08_09_placements.json'), 'w') as f:
            json.dump({'trees': [{'pos': [5, 6], 'z': 4.0, 'size': 1.0, 'model': 0, 'rot': 0.5}], 'life': []}, f)
        out = os.path.join(tmp, 'bundle')
        bundle = PA.prepare(os.path.join(tmp, 'src'), None, ['t_08_09'], None, out)
        check(len(bundle['tiles']) == 1 and bundle['tiles'][0]['terrain']['slots'] == {'terrain_ground_earth': 'terrain_ground_earth', 'terrain_ground_grass': 'terrain_ground_grass'},
              'prepare: ground with its layers in order')
        check(bundle['materials']['terrain_ground_earth']['kind'] == 'surface' and bundle['materials']['terrain_ground_grass']['kind'] == 'terrain_layer',
              'prepare: base ground opaque, upper layer blended')
        sg, sb = PA.read_glb(os.path.join(out, 'tiles', 't_08_09', 't_08_09_static.glb'))
        check('extensionsUsed' not in sg and len(sg['meshes']) == 1 and len(sg['meshes'][0]['primitives']) == 2, 'prepare: town is one plain mesh, one slot per material')
        pos = {}
        for prim in sg['meshes'][0]['primitives']:
            name = sg['materials'][prim['material']]['name']
            pos[name] = PA.read_accessor(sg, sb, prim['attributes']['POSITION'])
            check('NORMAL' in prim['attributes'], 'prepare: flat normals made for %s' % name)
            check(sg['accessors'][prim['attributes']['POSITION']]['componentType'] == 5126, 'prepare: float positions for %s' % name)
        b = pos.get('brick')
        check(b is not None and np.allclose(sorted(map(tuple, b.round(3))), sorted([(10, 2, -20), (14, 2, -20), (10, 2, -18)])), 'prepare: quantized positions and node transform baked')
        t = pos.get('timber')
        # instance 0: +90 deg about up turns (1,0,0) to (0,0,-1) and (0,1,0) stays; moved to (100, 0, -100)
        want = sorted([(100, 0, -100), (100, 0, -101), (100, 1, -100), (200, 0, -300), (201, 0, -300), (200, 1, -300)])
        check(t is not None and len(t) == 6 and np.allclose(sorted(map(tuple, t.round(3))), want, atol=1e-3), 'prepare: GPU instances copied into place')
        tr_ = bundle['tiles'][0]['trees']
        check(tr_ == [] or (tr_[0]['placements'][0] == [5, 6, 3.9, 0.5]), 'prepare: tree placements (z - 0.1 m)')
        check(bundle['start']['x_km'] == 8.68 and bundle['start']['z_m'] == 4.5, 'prepare: start point with its ground height')

# game data sync
with tempfile.TemporaryDirectory() as tmp:
    r = subprocess.run([sys.executable, os.path.join(SCRIPTS, 'sync_game_data.py'), '--dst', tmp], capture_output=True, text=True)
    roster = os.path.join(tmp, 'characters', 'roster.json')
    check(r.returncode == 0 and os.path.exists(roster) and os.path.exists(os.path.join(tmp, 'world', 'locations.json')),
          'sync_game_data.py copies game/ (%s)' % r.stdout.strip())
    if os.path.exists(roster):
        check(json.loads(read(roster)) == json.loads(read(os.path.join(REPO, 'game', 'characters', 'roster.json'))), 'sync_game_data.py keeps the data unchanged')

# ---------------------------------------------------------------- 7. workflow
wf = read(WF)
gate = re.search(r"^    if: \$\{\{ (\(github\.event_name != 'schedule'.*?4BornGithub/Mahabharat-Game'\)) \}\}$",
                 read(os.path.join(REPO, '.github', 'workflows', 'preview.yml')), re.M)
check(gate is not None, 'preview.yml has the public-only gate to copy')
jobs_text = wf.split('\njobs:\n', 1)[-1]
jobs = dict(re.findall(r'^  ([A-Za-z0-9_-]+):\s*\n((?:(?:    .*)?\n)*)', jobs_text, re.M))
for j in ('static', 'linux', 'windows'):
    check(j in jobs, 'workflow: job %s exists' % j)
for j, body in jobs.items():
    cond = re.search(r'^    if: (.*)$', body, re.M)
    c = cond.group(1) if cond else ''
    exact = gate is not None and (c == '${{ %s }}' % gate.group(1) or c.startswith('${{ (%s) && (' % gate.group(1)))
    check(exact, 'workflow job %s: carries the exact public-only gate of preview.yml' % j)
head = wf.split('\njobs:\n', 1)[0]
trig = head.split('\non:\n', 1)[-1].split('\npermissions:', 1)[0]
check(re.findall(r'^  (\w+):', trig, re.M) == ['workflow_dispatch'], 'workflow: started by hand only (no push, pull request, schedule or other trigger)')
check(re.search(r'^permissions:\n  contents: read', wf, re.M) is not None, 'workflow: read-only token by default')
win = jobs.get('windows', '')
check(re.search(r'runs-on: \[self-hosted, windows, unreal\]', win) is not None, 'workflow: windows job on [self-hosted, windows, unreal]')
wif = re.search(r'^    if: (.*)$', win, re.M)
wif = wif.group(1) if wif else ''
check("vars.UE_WINDOWS_RUNNER == 'true'" in wif and "github.event_name == 'workflow_dispatch'" in wif
      and '(github.actor == github.repository_owner ||' in wif and '(github.triggering_actor == github.repository_owner ||' in wif,
      'workflow: windows job only with UE_WINDOWS_RUNNER, started by hand by the owner')
check('secrets.EPIC_GHCR_TOKEN' in wf and '--password-stdin' in wf, 'workflow: engine token only from the secret, via stdin')
check(len(re.findall(r'secrets\.', wf)) == len(re.findall(r'secrets\.EPIC_GHCR_TOKEN', wf)), 'workflow: no other secrets')
check('ghcr.io/epicgames/unreal-engine:dev-slim-5.5' in wf, 'workflow: Epic engine image 5.5')
check('-nullrhi' in jobs.get('linux', '') and 'Automation RunTests Rathayuga' in jobs.get('linux', ''), 'workflow: headless automation tests Rathayuga.*')
check('RathayugaSmokeTest' in jobs.get('linux', ''), 'workflow: smoke test of the packaged game')
for n in re.findall(r'--min-tests (\d+)', wf):
    check(int(n) <= len(tests), 'workflow: --min-tests %s is not more than the %d tests in the source' % (n, len(tests)))
pic = jobs.get('pictures', '')
check(bool(pic), 'workflow: job pictures exists')
pic_if = re.search(r'^    if: (.*)$', pic, re.M)
pic_if = pic_if.group(1) if pic_if else ''
check("needs.linux.outputs.linux_package == 'true'" in pic_if and '!cancelled()' in pic_if and re.search(r'^    needs: \[linux\]', pic, re.M) is not None,
      'workflow: pictures runs only when the linux leg made the package')
check(re.search(r'linux_package: \$\{\{ steps\.package\.outputs\.linux_package \}\}', jobs.get('linux', '')) is not None
      and 'echo "linux_package=true" >> "$GITHUB_OUTPUT"' in jobs.get('linux', ''), 'workflow: the linux leg reports the package as a job output')
check(re.search(r'^    runs-on: ubuntu-latest\s*$', pic, re.M) is not None and 'container:' not in pic and 'ci_docker.sh' not in pic and 'secrets.' not in pic,
      'workflow: pictures runs on the plain runner, without the engine container or secrets')
check('mesa-vulkan-drivers' in pic and 'xvfb-run' in pic and 'lvp_icd' in pic and '-RathayugaShots=' in pic and '-ResX=1280 -ResY=720' in pic,
      'workflow: pictures renders with lavapipe under Xvfb at 1280x720 in the screenshot mode')
check('basic_sm5' in pic and '-RenderOffscreen' in pic and 'shots_summary.py' in pic, 'workflow: pictures has fallbacks and a report of what happened')
tmo = re.search(r'^    timeout-minutes: (\d+)', pic, re.M)
check(tmo is not None and 60 <= int(tmo.group(1)) <= 360, 'workflow: pictures has a generous time limit (%s min)' % (tmo.group(1) if tmo else None))
check(re.search(r'^    permissions:\n      contents: write\s*$', pic, re.M) is not None and 'git push -f "https://x-access-token:${GH_TOKEN}@github.com/${GITHUB_REPOSITORY}.git" results-unreal' in pic
      and 'GH_TOKEN: ${{ github.token }}' in pic, 'workflow: pictures pushes the branch results-unreal with the built-in token')
check(all('contents: write' not in b for j, b in jobs.items() if j != 'pictures'), 'workflow: only the pictures job may write')
for art in ('rathayuga-win64.zip', 'rathayuga-android-arm64.apk', 'rathayuga-linux.tar', 'unreal-test-reports', 'unreal-pictures'):
    check('name: %s' % art in wf, 'workflow: artifact %s' % art)
check('::notice' in jobs.get('check', '') and 'EPIC_GHCR_TOKEN' in jobs.get('check', ''), 'workflow: a missing token gives a notice, not a failure')

# none of the engine's source in public: every engine tool speaks through public_log.py, no step reads the engine's files,
# and only these files are uploaded (never the engine's logs or its test report page)
code = '\n'.join(l for l in wf.split('\n') if not l.lstrip().startswith('#'))
check('Engine/Source' not in wf and 'Engine\\Source' not in wf and 'vulkan_source' not in wf, 'workflow: no step reads the engine source')
raw = [l.strip()[:90] for l in code.split('\n') if 'docker run' in l and 'grep -qi' not in l]
check(not raw, 'workflow: the engine container runs through ci_docker.sh only %s' % raw)
sh = read(os.path.join(SCRIPTS, 'ci_docker.sh'))
check('bash -c "$*" 2>&1 | show ||' in sh and '"${GITHUB_ACTIONS:-}" = true ]; then python3 "$(dirname "${BASH_SOURCE[0]}")/public_log.py"' in sh and sh.count('docker run') == 1,
      'ci_docker.sh: on GitHub the output passes public_log.py')
winl = win.split('\n')
tools = [i for i, l in enumerate(winl) if re.search(r'& "\$env:UE_ROOT', l)]
check(len(tools) == 5 and all('*> $log' in winl[i] and 'public_log.py --in $log' in winl[i + 1] for i in tools), 'workflow: on Windows the output passes public_log.py (%d calls)' % len(tools))
check(not re.search(r'\b(cat|tail|head|grep|gzip|cp|tee)\b[^|\n]*game\.log', pic), 'workflow: the game log is shown through public_log.py only')
sent = set()
for step in wf.split('uses: actions/upload-artifact@')[1:]:
    m = re.search(r'^          path: *(.*)\n((?:            .*\n)*)', re.split(r'^      - |^  \w', step, maxsplit=1, flags=re.M)[0], re.M)
    sent.update([m.group(1)] if m.group(1) != '|' else [x.strip() for x in m.group(2).split('\n') if x.strip()])
check(sent == {'bundle/', '${{ env.WORK }}/out/rathayuga-linux.tar', '${{ env.WORK }}/out/rathayuga-android-arm64.apk', '${{ env.WORK }}/out/tests.json',
               '${{ env.WORK }}/out/smoke.json', '${{ env.WORK }}/project/Saved/RathayugaImport/report.json', '${{ runner.temp }}/res/',
               'out/rathayuga-win64.zip', 'out/tests.json', 'out/smoke.json'}, 'workflow: uploads only our packages, reports and pictures %s' % sorted(sent))

# what passes: every line with SECRET is made up and stands for the engine's own text
import public_log as PL  # noqa: E402
ours = 'unreal/Source/Rathayuga/RathayugaCharacter.cpp'
src = read(os.path.join(REPO, ours)).split('\n')
n = next(i for i, l in enumerate(src, 1) if 'ARathayugaCharacter::' in l)
W_, E_ = '/work/project/Source/Rathayuga/RathayugaCharacter.cpp', '/home/ue4/UnrealEngine/Engine/Source/Runtime/Secret/SECRET.h'
def shown(*lines, **k):
    return '\n'.join(PL.filtered(lines, **k))
t = shown('[1/9] Compile Module.Rathayuga.cpp', '[2/9] Compile Module.SECRET.cpp',
          "%s:%d:5: error: no member named 'ARathayugaCharacter' in 'FSecretSECRET'; did you mean 'SECRET'?" % (W_, n), '   12 |   int SECRET = 1;', '      |       ^',
          "%s:88:9: note: 'SECRET' declared here" % E_,
          'In file included from %s:3:' % W_, '%s:12:1: error: static assertion failed due to requirement \'SECRET\': SECRET text' % E_, '   12 | static_assert(SECRET, "SECRET");',
          "%s:40:2: note: in instantiation of function template 'SECRET<int>' requested here" % W_,
          '%s:9:1: warning: SECRET [-Wdeprecated]' % W_, "ld.lld: error: undefined symbol: FSecret::SECRET(int)", '>>> referenced by RathayugaCharacter.cpp:55 (%s:55)' % W_,
          'Result: Failed (OtherCompilationError)', 'some other line SECRET', 'No space left on device: SECRET')
check('SECRET' not in t, 'public log: no text of the engine in a failed compile')
check("%s:%d:5: error: no member named 'ARathayugaCharacter' in '...'" % (ours, n) in t, 'public log: our file, line and the kind of error stay')
check('%s:3: included from here' % ours in t and '%s:40:2: reached from here' % ours in t and 'inside a file of the engine' in t, 'public log: an error inside the engine says where we reached it')
check('linker: undefined symbol' in t and 'used in %s:55' % ours in t and 'Result: Failed (OtherCompilationError)' in t and 'reason: the disk is full' in t
      and '[1/9] Compile Module.Rathayuga.cpp' in t, 'public log: linker errors, results and reasons stay')
t = shown('D:\\r\\_work\\g\\g\\unreal\\Source\\Rathayuga\\RathayugaCharacter.cpp(%d): error C2039: \'SECRET\': is not a member of \'SECRET\'' % n, 'C:\\Program Files\\Epic Games\\UE_5.5\\Engine\\Source\\SECRET.h(12): error C2065: SECRET')
check('SECRET' not in t and "%s:%d: error C2039: '...'" % (ours, n) in t, 'public log: the same for the Windows compiler')
t = shown('[2026.01.01-01.01.01:001][  0]LogRathayuga: Display: Smoke test passed', 'LogPython: Error: [Rathayuga import] missing file x', 'LogPython: SECRET',
          'LogSecret: Error: Ensure condition failed: SECRET != nullptr [File:%s] [Line: 7]' % E_, 'Assertion failed: SECRET > 0 [File:./Runtime/SECRET.cpp] [Line: 3]',
          '0x01 UnrealEditor-Rathayuga.so!ARathayugaCharacter::Tick(float) [%s:77]' % W_, '0x02 UnrealEditor-Secret.so!SECRET() [%s:7]' % E_,
          'LogCook: Error: SECRET in /Game/Maps/L_Hastinapura', 'LogAutomationController: Display: Test Completed. Result={Success} Name={X} Path={Rathayuga.Coords.X}',
          'LogVulkanRHI: Error: SECRET(Device, &Info) failed, VkResult=VK_ERROR_DEVICE_LOST at SECRET.cpp:12', 'AutomationTool exiting with ExitCode=25 (Error_UnknownCookFailure)', device=True)
check('SECRET' not in t, 'public log: no text of the engine from a running editor or game')
check(all(x in t for x in ('LogRathayuga: Display: Smoke test passed', '[Rathayuga import] missing file x', 'at %s:77' % ours, 'test Rathayuga.Coords.X: Success', 'about /Game/Maps/L_Hastinapura',
                           'VK_ERROR_DEVICE_LOST', 'stopped on an assertion', 'ExitCode=25 (Error_UnknownCookFailure)')), 'public log: our lines, tests, call stack places and results stay')
check(PL.test_message("Expected 'x' to be true.") == "Expected 'x' to be true." and PL.test_message('our words', W_) == 'our words'
      and 'SECRET' not in PL.test_message('Ensure condition failed: SECRET', W_) + PL.test_message('SECRET', E_) + PL.test_message('SECRET'), 'public log: messages of failed tests')

# ---------------------------------------------------------------- 8. no secrets or personal data, docs
scan = [WF] + [os.path.join(dp_, f) for dp_, _d, fs in os.walk(U) for f in fs
               if f.endswith(('.py', '.h', '.cpp', '.cs', '.ini', '.uproject', '.sh', '.md'))]
doc = os.path.join(REPO, 'docs', 'design', '17-unreal-engine.md')
scan.append(doc)
for p in scan:
    if not os.path.exists(p) or os.sep + 'Content' + os.sep + 'GameData' in p or os.sep + 'Saved' + os.sep in p:
        continue
    t = read(p)
    check(re.search(r'gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}', t) is None, 'no token in %s' % os.path.relpath(p, REPO))
    emails = [e for e in re.findall(r'[\w.+-]+@[\w-]+\.[\w.]+', t) if not e.endswith(('noreply.github.com', 'example.com'))]
    check(not emails, 'no e-mail address in %s %s' % (os.path.relpath(p, REPO), emails))
check(os.path.exists(doc), 'docs/design/17-unreal-engine.md exists')
if os.path.exists(doc):
    d = read(doc)
    for heading in ('Decision', 'Project layout', 'Coordinates', 'Asset flow', 'Streaming', 'CI', 'Owner steps', 'Porting plan', 'Risks'):
        check(re.search(r'^#+ .*%s' % re.escape(heading), d, re.M) is not None, 'doc 17: section "%s"' % heading)
    for word in ('EPIC_GHCR_TOKEN', 'UE_WINDOWS_RUNNER', 'read:packages', 'Bhagirath-10', 'self-hosted', 'RathayugaShots', 'results-unreal', 'lavapipe'):
        check(word in d, 'doc 17 mentions %s' % word)
ur = os.path.join(REPO, 'unity', 'README.md')
check(os.path.exists(ur) and 'superseded' in read(ur).lower(), 'unity/README.md marks the Unity project as superseded')

print('\n%d checks failed' % len(fails) if fails else '\nall checks passed')
sys.exit(1 if fails else 0)
