"""Checks of the weather, seasons and clock file (no engine):  python tests/test_weather.py

- game/world/weather.json is valid JSON and passes game/schema/weather.schema.json (when the jsonschema module is there)
- every region id exists in game/world/regions.json, and every region there has weather
- chances are whole percents that add up to 100 for each region and season; temperatures are sane
- the clock agrees with doc 02 and doc 11 (48 real minutes a game day, 1.6 real minutes a muhurta)
- the six seasons are the ones of the save file; sunrise and sunset are centred on noon; summer days are longest
- weather follows the seasons (no dust storm in the rains, no frost in summer, sea squalls only on the coast)
- rivers, ferries and fords exist in regions.json; currents and ford depths agree with doc 09 C9
- every chapter has a season; the war chapters keep one locked season
- every set_weather value used by a mission file is a weather kind or a mission preset
- the example save holds a known weather and flood counters in whole percent
- docs/design/13-weather-time-audio.md names the file, every weather kind and every season"""
import glob, json, os, sys
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

fails = []
def check(ok, what):
    print(('ok    ' if ok else 'FAIL  ') + what)
    if not ok: fails.append(what)

def load(*parts):
    with open(os.path.join(REPO, *parts), encoding='utf-8') as f:
        return json.load(f)

def short(xs, n=6):
    xs = list(xs)
    return '' if not xs else ': ' + ', '.join(map(str, xs[:n])) + (' ...' if len(xs) > n else '')

W = load('game', 'world', 'weather.json')
S = load('game', 'schema', 'weather.schema.json')
world = load('game', 'world', 'regions.json')
save_schema = load('game', 'schema', 'save.schema.json')

try:
    import jsonschema
    errs = sorted(jsonschema.Draft202012Validator(S).iter_errors(W), key=lambda e: list(e.path))
    check(not errs, 'weather.json passes weather.schema.json' + ''.join('\n      %s: %s' % ('/'.join(map(str, e.path)), e.message) for e in errs[:8]))
except ImportError:
    print('skip  jsonschema module not installed; schema not checked (the checks below still run)')

REG = {r['id']: r for r in world['regions']}
RIV = {r['id'] for r in world['features']['rivers']}
KINDS = W['weather_kinds']
SEASONS = [s['id'] for s in W['seasons']]

# --- regions
bad = [rid for rid in W['regions'] if rid not in REG]
check(not bad, 'every weather region id exists in regions.json' + short(bad))
missing = [rid for rid in REG if rid not in W['regions']]
check(not missing, 'every region of regions.json (%d) has weather' % len(REG) + short(missing))

badsum, badkind, badtemp, used = [], [], [], set()
for rid, r in W['regions'].items():
    for s in SEASONS:
        rs = r['seasons'][s]
        w = rs['weather']
        used |= set(w)
        if sum(w.values()) != 100 or not all(isinstance(v, int) and v > 0 for v in w.values()):
            badsum.append('%s/%s=%s' % (rid, s, sum(w.values())))
        badkind += ['%s/%s/%s' % (rid, s, k) for k in w if k not in KINDS]
        lo, hi = rs['temp_c']
        if not (-15 <= lo < hi <= 48 and hi - lo >= 5):
            badtemp.append('%s/%s %s' % (rid, s, rs['temp_c']))
check(not badsum, 'weather chances are whole percents adding up to 100 in every region and season' + short(badsum))
check(not badkind, 'every weather kind in the tables is defined in weather_kinds' + short(badkind))
check(not badtemp, 'temperatures: low < high, -15..48 C, at least 5 C between night and day' + short(badtemp))
unused = [k for k in KINDS if k not in used]
check(not unused, 'every weather kind is used by at least one region' + short(unused))

# --- weather kinds
bad = [k for k, v in KINDS.items() if (v['hours'] is None) != (v['fallback'] is None)]
check(not bad, 'a kind limited to some hours has a fallback, and only then' + short(bad))
bad = [k for k, v in KINDS.items() if v['fallback'] and (v['fallback'] not in KINDS or KINDS[v['fallback']]['hours'] is not None)]
check(not bad, 'fallbacks are kinds that can happen at any hour (no chains)' + short(bad))
bad = [k for k, v in KINDS.items() if v['wind_ms'][0] > v['wind_ms'][1]]
check(not bad, 'wind ranges run low to high' + short(bad))
wet = {k for k, v in KINDS.items() if v['flood_gain_per_game_hour'] > 0}
extra = wet - {'drizzle', 'rain', 'downpour', 'thunderstorm', 'hail', 'sea_storm'}
check(not extra, 'only falling water raises rivers' + short(extra))
check(KINDS['downpour']['flood_gain_per_game_hour'] > KINDS['rain']['flood_gain_per_game_hour'] > KINDS['drizzle']['flood_gain_per_game_hour'],
      'a downpour raises rivers faster than rain, rain faster than drizzle')
check(KINDS['dust_storm']['visibility_m'] < KINDS['fog']['visibility_m'] < KINDS['rain']['visibility_m'] < KINDS['clear']['visibility_m'],
      'visibility: dust storm < fog < rain < clear')

# --- clock (doc 02 B13, doc 11)
t = W['time']
check(abs(t['real_seconds_per_game_minute'] * 1440 / 60 - 48) < 1e-9 and t['game_day_real_minutes'] == 48,
      'a game day is 48 real minutes (2 real seconds a game minute, doc 02)')
check(abs(t['real_minutes_per_muhurta'] - t['game_day_real_minutes'] / t['muhurta_per_day']) < 1e-9,
      'one muhurta = 1/30 of a day = %.1f real minutes (doc 11)' % t['real_minutes_per_muhurta'])
check(t['days_per_year'] == t['days_per_ritu'] * t['ritu_per_year'], 'a year is %d ritu of %d game days' % (t['ritu_per_year'], t['days_per_ritu']))
check(t['weather_change_game_hours'][0] <= t['weather_change_game_hours'][1], 'weather change interval runs low to high')

# --- seasons
def find_season_enum(o):
    if isinstance(o, dict):
        if isinstance(o.get('season'), dict) and 'enum' in o['season']: return o['season']['enum']
        o = list(o.values())
    if isinstance(o, list):
        for v in o:
            r = find_season_enum(v)
            if r: return r
    return None
enum = find_season_enum(save_schema)
check(SEASONS == enum, 'the six seasons in order match the save file (vasanta ... shishira)')
check([s['order'] for s in W['seasons']] == list(range(6)), 'seasons are numbered 0-5 in order')
bad = [s['id'] for s in W['seasons'] if abs((s['sunrise_min'] + s['sunset_min']) / 2 - 720) > 10]
check(not bad, 'sunrise and sunset are centred on 12:00 sun time' + short(bad))
dl = {s['id']: s['sunset_min'] - s['sunrise_min'] for s in W['seasons']}
check(max(dl, key=dl.get) == 'grishma' and min(dl, key=dl.get) == 'hemanta',
      'longest day in grishma (%d min), shortest in hemanta (%d min)' % (dl['grishma'], dl['hemanta']))

# --- weather follows the seasons
def where(kind, seasons):
    return ['%s/%s' % (rid, s) for rid, r in W['regions'].items() for s in seasons if kind in r['seasons'][s]['weather']]
check(not where('frost', ['vasanta', 'grishma', 'varsha', 'sharad']), 'frost only in hemanta and shishira' + short(where('frost', ['vasanta', 'grishma', 'varsha', 'sharad'])))
check(not where('heat_wave', ['varsha', 'sharad', 'hemanta', 'shishira']), 'hot wind (loo) only in vasanta and grishma' + short(where('heat_wave', ['varsha', 'sharad', 'hemanta', 'shishira'])))
check(not where('downpour', ['sharad', 'hemanta', 'shishira', 'vasanta']), 'monsoon downpours only in grishma and varsha' + short(where('downpour', ['sharad', 'hemanta', 'shishira', 'vasanta'])))
check(not where('dust_storm', ['sharad', 'hemanta', 'shishira']), 'no dust storms from sharad to shishira' + short(where('dust_storm', ['sharad', 'hemanta', 'shishira'])))
bad = ['%s/varsha %d%%' % (rid, r['seasons']['varsha']['weather']['dust_storm']) for rid, r in W['regions'].items() if r['seasons']['varsha']['weather'].get('dust_storm', 0) > 2]
check(not bad, 'dust storms in the rains are rare (at most 2%, desert edge only)' + short(bad))
bad = [x for x in where('sea_storm', SEASONS) if not x.startswith('anarta/')]
check(not bad, 'sea squalls only at Dwaraka (anarta)' + short(bad))
bad = [x for x in where('fog', ['grishma'])]
check(not bad, 'no river fog in the hot season' + short(bad))
def wetshare(r, s): return sum(v for k, v in r['seasons'][s]['weather'].items() if k in ('drizzle', 'rain', 'downpour', 'thunderstorm', 'hail', 'sea_storm'))
bad = [rid for rid, r in W['regions'].items() if max(SEASONS, key=lambda s: wetshare(r, s)) != 'varsha']
check(not bad, 'varsha is the wettest season in every region' + short(bad))
bad = [rid for rid, r in W['regions'].items() if max(r['seasons'][s]['temp_c'][1] for s in SEASONS) != r['seasons']['grishma']['temp_c'][1]]
check(not bad, 'grishma has the hottest afternoons in every region' + short(bad))
bad = [rid for rid, r in W['regions'].items() if min(r['seasons'][s]['temp_c'][0] for s in SEASONS) not in (r['seasons']['hemanta']['temp_c'][0], r['seasons']['shishira']['temp_c'][0])]
check(not bad, 'the coldest nights are in hemanta or shishira' + short(bad))
hills = [rid for rid, r in W['regions'].items() if r['climate'] == 'hills']
plain = W['regions']['hastinapura']['seasons']
bad = [rid for rid in hills if not all(W['regions'][rid]['seasons'][s]['temp_c'][1] < plain[s]['temp_c'][1] for s in SEASONS)]
check(hills and not bad, 'the hills (%d regions) are cooler than Hastinapura in every season' % len(hills) + short(bad))

# --- rivers, ferries and fords (doc 04 B6, doc 09 C9)
DOC09 = {'ganga': [0.8, 1.2, 2.5], 'yamuna': [0.6, 0.9, 2.0], 'ramganga': [0.7, 1.0, 2.4], 'charmanvati': [0.5, 0.8, 2.8],
         'hindon': [0.3, 0.5, 1.5], 'krishni': [0.3, 0.5, 1.5], 'banganga': [0.3, 0.5, 1.5], 'hiranvati': [0.3, 0.5, 1.5],
         'sarasvati': [0.2, 0.3, 0.8], 'drishadvati': [0.2, 0.3, 0.8]}
check(set(W['rivers']) == RIV, 'rivers = the %d rivers of regions.json' % len(RIV) + short(set(W['rivers']) ^ RIV))
bad = [r for r, v in W['rivers'].items() if DOC09.get(r) != v['current_ms']]
check(not bad, 'river currents (dry, normal, flood) agree with doc 09 C9' + short(bad))
bad = ['%s:%s' % (r, c) for r, v in W['rivers'].items() for c in v['catchment'] if c not in REG]
check(not bad, 'every catchment region exists' + short(bad))
ferries = {p['id']: rid for rid, r in REG.items() for p in r['poi'] if p['kind'] == 'ferry'}
cr = {c['poi']: c for c in W['crossings']}
check(set(cr) == set(ferries), 'crossings = the %d ferry and ford points of regions.json' % len(ferries) + short(set(cr) ^ set(ferries)))
bad = [p for p, c in cr.items() if ferries.get(p) != c['region'] or c['river'] not in W['rivers']]
check(not bad, 'each crossing names its own region and a known river' + short(bad))
fords = {c['poi'] for c in W['crossings'] if c['kind'] == 'ford'}
check(fords == {'hindon_ford', 'yamuna_upper_ford', 'ramganga_ford', 'charmanvati_ford', 'banganga_ford'},
      'the five main fords of doc 09 C9 are fords, the rest are ferries')
fl = W['flood']
check(fl['ford_depth_m'] == {'dry': 0.4, 'normal': 0.7, 'flood': 1.6}, 'ford depths 0.4 / 0.7 / 1.6 m agree with doc 09 C9')
ats = [l['at'] for l in fl['levels']]
check(ats == sorted(ats) and len(set(ats)) == len(ats), 'flood levels go up in order')
check(set(fl['season_base']) == set(SEASONS) and fl['season_base']['grishma'] == 0 and max(fl['season_base'], key=fl['season_base'].get) == 'varsha',
      'flood base: every season, 0 in grishma, highest in varsha')

# --- chapters
ch = W['chapters']
check([c['chapter'] for c in ch] == list(range(1, 19)), 'chapters 1-18, each once, in order')
war = [c for c in ch if 14 <= c['chapter'] <= 17]
check(len({c['season'] for c in war}) == 1 and all(c['lock'] for c in war), 'the war chapters 14-17 keep one locked season (%s)' % war[0]['season'])

# --- missions
PRE = W['mission_presets']
bad = [p for p, v in PRE.items() if v['base'] not in KINDS]
check(not bad, 'every mission preset is based on a weather kind' + short(bad))
clash = set(PRE) & set(KINDS)
check(not clash, 'preset names differ from kind names' + short(clash))
def actions(o):
    if isinstance(o, dict):
        if o.get('do') == 'set_weather': yield o.get('value')
        for v in o.values(): yield from actions(v)
    elif isinstance(o, list):
        for v in o: yield from actions(v)
vals = {}
for f in sorted(glob.glob(os.path.join(REPO, 'game', 'missions', '*.json'))):
    with open(f, encoding='utf-8') as fh:
        try: m = json.load(fh)
        except ValueError: continue
    for v in actions(m): vals.setdefault(v, os.path.basename(f))
bad = ['%s (%s)' % (v, f) for v, f in vals.items() if v not in KINDS and v not in PRE]
check(not bad, 'every set_weather value in game/missions (%d values) is a kind or a preset' % len(vals) + short(bad))
save = load('game', 'save', 'example_save.json')['body']['world']
check(save['weather'] in KINDS or save['weather'] in PRE, 'the example save weather (%s) is a kind or a preset' % save['weather'])
bad = ['%s=%s' % (k, v) for k, v in save['counters'].items() if k.startswith('flood_') and (k[6:] not in RIV or not 0 <= v <= 100)]
check(not bad, 'flood counters of the example save name a river and hold 0-100 percent' + short(bad))

# --- warmth (doc 10)
b = sorted(W['warmth']['bands'], key=lambda x: x['from_c'])
check(all(x['to_c'] == y['from_c'] for x, y in zip(b, b[1:])) and b[0]['from_c'] <= -15 and b[-1]['to_c'] >= 50,
      'warmth bands join up and cover -15..50 C')
check([x['want'] for x in b] == sorted([x['want'] for x in b], reverse=True), 'the colder it is, the warmer the wanted outfit')

# --- the flood model (doc 13 B6): a short Monte Carlo with a fixed seed, pure Python
import random
def hour_ok(kind, h):
    hrs = KINDS[kind]['hours']
    if hrs is None: return True
    a, b = hrs
    return a <= h < b if a < b else (h >= a or h < b)
def now(kind, h): return kind if hour_ok(kind, h) else KINDS[kind]['fallback']
def flood_run(years=40, seed=13):
    rng = random.Random(seed)
    lo, hi = t['weather_change_game_hours']; same = t['same_weather_again_percent']
    share = {r: [0, 0, 0] for r in W['rivers']}; hours = 0
    for _ in range(years):
        level = {r: 0.0 for r in W['rivers']}
        cur = {rid: 'clear' for rid in W['regions']}; nxt = {rid: 0 for rid in W['regions']}
        for si, season in enumerate(['grishma', 'varsha', 'sharad']):
            for hour in range(t['days_per_ritu'] * 24):
                gh, h = si * 1000 + hour, hour % 24
                for rid, reg in W['regions'].items():
                    if gh >= nxt[rid]:
                        if rng.random() * 100 >= same:
                            x, acc = rng.random() * 100, 0
                            for k, p in reg['seasons'][season]['weather'].items():
                                acc += p
                                if x < acc: cur[rid] = k; break
                        nxt[rid] = gh + rng.randint(int(lo), int(hi))
                for r, rv in W['rivers'].items():
                    c = rv['class']
                    gain = sum(KINDS[now(cur[x], h)]['flood_gain_per_game_hour'] for x in rv['catchment']) / len(rv['catchment'])
                    L = level[r] + gain * fl['gain_multiplier'][c]
                    L += -fl['recede_per_game_hour'][c] if L > fl['season_base'][season] else fl['recede_per_game_hour'][c]
                    level[r] = min(1.0, max(0.0, L))
                    if season == 'varsha':
                        share[r][0] += level[r] >= 0.5; share[r][1] += level[r] >= 0.7; share[r][2] += level[r] >= 0.9
                if season == 'varsha': hours += 1
    return {r: [100.0 * x / hours for x in v] for r, v in share.items()}
sim = flood_run()
g = sim['ganga']
check(5 <= g[2] <= 30 and 20 <= g[1] <= 55, 'flood model: Ganga ferries shut %.0f%% and day-only %.0f%% of varsha hours (want 5-30%% and 20-55%%)' % (g[2], g[1]))
small = {r: sim[r][1] for r in ('hindon', 'ramganga', 'charmanvati', 'banganga')}
check(all(5 <= v <= 50 for v in small.values()), 'flood model: main fords shut to chariots 5-50% of varsha hours:' + ''.join(' %s %.0f%%' % kv for kv in small.items()))
check(sim['sarasvati'][1] < 8, 'flood model: the dying Sarasvati hardly floods (%.0f%%)' % sim['sarasvati'][1])

# --- the design document
doc_path = os.path.join(REPO, 'docs', 'design', '13-weather-time-audio.md')
if os.path.exists(doc_path):
    with open(doc_path, encoding='utf-8') as f: doc = f.read()
    check('game/world/weather.json' in doc, 'doc 13 names game/world/weather.json')
    miss = [k for k in list(KINDS) + SEASONS if '`%s`' % k not in doc]
    check(not miss, 'doc 13 names every weather kind and season in backticks' + short(miss))
    check('48 real minutes' in doc and '## Sources' in doc, 'doc 13 states 48 real minutes and ends with Sources')
else:
    check(False, 'docs/design/13-weather-time-audio.md exists')

print()
print('%d checks failed' % len(fails) if fails else 'all checks passed')
sys.exit(1 if fails else 0)
