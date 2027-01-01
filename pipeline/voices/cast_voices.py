#!/usr/bin/env python3
"""Who speaks with which voice: fills game/characters/voices.json for speakers that have none yet, and checks the table.

    python3 pipeline/voices/cast_voices.py            the new speakers get a voice; what is in the table stays as it is
    python3 pipeline/voices/cast_voices.py --check    writes nothing; an error for a speaker without a voice, a voice that is
                                                      not there, a man with a woman's voice, two people of one talk with one voice

To give somebody another voice, change his line under "speakers" in voices.json by hand.  A chapter list ([[2, "a"], [99, "b"]])
is a voice that grows older: up to and with chapter 2 the first, then the second."""
import collections, glob, json, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
TABLE = os.path.join(ROOT, 'game/characters/voices.json')
FEMALE = re.compile(r'queen|woman|women|wife|(^|_)maid|mother|princess|girl|lady|ladies|dasi|female|daughter|sister|sairandhri|bride|nurse|widow|midwife|dancer|dhatreyika|pushkala|weaver_w|lac_seller|sura_seller')
OLD = re.compile(r'(^|_)(old|elder|elders|grand|grandfather|grandmother|patriarch|veteran|midwife|headman|minister|herd_chief)(_|\d|$)')
CHILD = re.compile(r'(^|_)(boy|child|children|infant|kid|apprentice|child_herder|cook_son|little_cook|potter_child|flower_girl|village_girl|naga_boy|page)(_|\d|$)')
GROWN = re.compile(r'widow|young_suta|soldier|kumbhaka$')
SHE = re.compile(r'(ती|रही|चुकी) हूँ|(ूँगी|ऊँगी)(?=[ ।,?!;]|$)|मैं [^।?!]*(ती|रही|गई|आई) थी(?=[ ।,]|$)')
HE = re.compile(r'(ता|रहा|चुका) हूँ|(ूँगा|ऊँगा)(?=[ ।,?!;]|$)|मैं [^।?!]*(ता|रहा|गया|आया) था(?=[ ।,]|$)')
bare = lambda s: re.sub('^npc_', '', s)


def world():
    """speakers: id -> {n lines, kind 'man' 'woman' 'boy' 'girl' 'old_man' 'old_woman', talks}; meets: pairs of one mission; talk: of one talk"""
    r = json.load(open(os.path.join(ROOT, 'game/characters/roster.json'), encoding='utf-8'))
    known = {c['id']: c for k in ('ambient', 'characters') for c in r.get(k, [])}
    model, n, hi = collections.defaultdict(set), collections.Counter(), collections.defaultdict(str)
    meets, talk = collections.Counter(), {}
    for f in sorted(glob.glob(os.path.join(ROOT, 'game/missions/*.json'))):
        m = json.load(open(f, encoding='utf-8'))
        talks = {bare(l['speaker']) for c in m.get('dialogue', []) for l in c['lines']} | {bare(p['speaker']) for p in m.get('payoffs', []) if p.get('speaker')}   # a silent body says nothing about the voice
        def walk(o):
            if isinstance(o, dict):
                if o.get('do') == 'spawn_npc' and o.get('npc') and bare(o['npc']) in talks: model[bare(o['npc'])].add(o.get('model') or '')
                for v in o.values(): walk(v)
            elif isinstance(o, list):
                for v in o: walk(v)
        walk(m); all_ = set()
        for c in m.get('dialogue', []) + [{'id': 'payoff ' + p['id'], 'lines': [p]} for p in m.get('payoffs', [])]:
            here = {bare(l['speaker']) for l in c['lines']} - {'hero'}
            for l in c['lines']: n[bare(l['speaker'])] += 1; hi[bare(l['speaker'])] += ' ' + l['text'].get('hi', '')
            for a in here:
                for b in here:
                    if a < b: talk.setdefault((a, b), f"{m['id']} {c['id']}")
            all_ |= here
        for a in all_:
            for b in all_:
                if a < b: meets[a, b] += 1
    out = {}
    for s in n:
        if s == 'hero': continue
        k = known.get(s) or known.get(re.sub('^p_', '', s)) or {}
        t = '_'.join(sorted(model[s]) + [s]).lower()
        sex, age = k.get('sex'), k.get('age')
        if sex not in ('male', 'female'):
            q = re.sub(r'"[^"]*"|“[^”]*”', '', hi[s]); she, he = bool(SHE.search(q)), bool(HE.search(q))
            sex = 'female' if (she and not he) or ((FEMALE.search(s if s.startswith('x_') else t) or 'village_girl' in t) and not (he and not she)) else 'male'
        old, child = bool(OLD.search(s) or OLD.search(t) and s.startswith('x_')), bool(CHILD.search(s) or CHILD.search(t) and s.startswith('x_')) and not GROWN.search(s)
        if age: old, child = age >= 58, age < 13
        kind = ('girl' if sex == 'female' else 'boy') if child else ('old_' if old else '') + ('woman' if sex == 'female' else 'man')
        out[s] = {'n': n[s], 'kind': kind, 'voice': k.get('voice', '')}
    return out, meets, talk


def voices_of(v):
    return [x[1] for x in v] if isinstance(v, list) else [v]


def main():
    check = '--check' in sys.argv
    T = json.load(open(TABLE, encoding='utf-8')); S, meets, talk = world(); V = T['voices']; have = T['speakers']; bad = []
    near = collections.defaultdict(dict)
    for (a, b), k in meets.items():
        w = k + (100 if (a, b) in talk else 0); near[a][b] = w; near[b][a] = w
    if not check:
        own = {x for s, v in have.items() for x in voices_of(v) if not re.search(r'_\d+$', x)}          # (the voices with a number are for everybody)
        use = collections.Counter(x for v in have.values() for x in voices_of(v))
        for s in sorted(S, key=lambda s: -S[s]['n']):
            if s in have: continue
            kind = S[s]['kind']; pool = [v for v in V if re.fullmatch(kind + r'_\d+', v)] or [v for v in V if re.fullmatch(kind.replace('old_', '') + r'_\d+', v)]
            deep = 'deep' if re.search(r'bass|baritone|giant|rakshasa|wrestler|captain|chief|king', S[s]['voice'] + s) else 'high' if re.search(r'tenor|young|boy|groom|servant', S[s]['voice'] + s) else ''
            cost = lambda v: (sum(w for o, w in near[s].items() if v in voices_of(have.get(o, ''))), bool(deep) and V[v].get('kind') != deep, use[v], v)
            v = min(pool, key=cost); have[s] = v; use[v] += 1
        T['speakers'] = dict(sorted(have.items(), key=lambda kv: (-S.get(kv[0], {'n': 0})['n'], kv[0])))
        with open(TABLE, 'w', encoding='utf-8') as f: f.write(dump(T))
    for s in S:
        if s not in have: bad.append(f'{s}: no voice'); continue
        for v in voices_of(have[s]):
            if v not in V: bad.append(f'{s}: there is no voice {v}'); continue
            she = V[v]['sex'] == 'female'
            if she != (S[s]['kind'].endswith('woman') or S[s]['kind'] == 'girl'): bad.append(f'{s}: a {S[s]["kind"]} with the voice {v}')
    for (a, b), where in talk.items():
        x = set(voices_of(have.get(a, 'a'))) & set(voices_of(have.get(b, 'b')))
        if x: bad.append(f'{a} and {b} speak with one voice ({", ".join(x)}) in {where}')
    for v in V: 
        if not any(v in voices_of(x) for x in [*have.values(), *T['others'].values()]): print('not used:', v)
    print(f'{len(S)} speakers, {len(V)} voices, {len(bad)} wrong'); [print('  ' + b) for b in bad]
    return 1 if bad else 0


def dump(T):
    """one voice and one speaker a line: easy to read and to change by hand"""
    j = lambda x: json.dumps(x, ensure_ascii=False)
    b = lambda d: '{\n' + ',\n'.join(f'  {j(k)}: {j(v)}' for k, v in d.items()) + '\n }'
    return '{\n' + ',\n'.join(f' {j(k)}: {b(v) if isinstance(v, dict) and k in ("voices", "speakers", "others") else j(v)}' for k, v in T.items()) + '\n}\n'


if __name__ == '__main__':
    sys.exit(main())
