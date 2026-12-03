"""The morning page of all farms (doc 06, 4.5):
    python pipeline/catalogue.py <out dir> <owner/repo> <run> <branch> <commit> [<results dir> <results-characters dir> <results-world dir>]

Reads what the farms published on their branches (each checked out into its own folder; a missing folder is fine)
and the game data in this repository, and writes <out>/README.md and <out>/status.json.  Pictures are LINKED from
the other results branches (full raw.githubusercontent.com addresses), never copied, so this branch stays tiny."""
import collections, json, os, sys
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); G = os.path.join(REPO, 'game')

def load(p, default=None):
    try: return json.load(open(p, encoding='utf-8'))
    except Exception: return default

def main(out, slug, run, branch, sha, res='', chars='', world=''):
    os.makedirs(out, exist_ok=True)
    raw = lambda br, path: 'https://raw.githubusercontent.com/%s/%s/%s' % (slug, br, path)
    L = ['# RATHAYUGA - content catalogue', '', 'Run %s from branch `%s` (commit %s). This page links the newest results of every farm.' % (run, branch, sha[:8]), '']
    status = dict(run=run, branch=branch, sha=sha)
    # ---- game data
    roster = load(os.path.join(G, 'characters', 'roster.json'), {}); W = load(os.path.join(G, 'world', 'regions.json'), {})
    missions = [m for m in (load(os.path.join(G, 'missions', f)) for f in sorted(os.listdir(os.path.join(G, 'missions'))) if f.endswith('.json')) if isinstance(m, dict)]
    kinds = collections.Counter(m.get('kind') for m in missions); chap = collections.Counter(m.get('chapter') for m in missions if m.get('kind') in ('story', 'deed', 'prep'))
    heroes = collections.Counter((m.get('player') or {}).get('start_as', 'hero') for m in missions)
    lines = sum(len(c.get('lines', [])) for m in missions for c in (m.get('dialogue') or []) if isinstance(c, dict))
    L += ['## Game data', '', '| what | count |', '|---|---|',
          '| story characters | %d |' % len(roster.get('characters', [])), '| street-people types | %d |' % len(roster.get('ambient', [])), '| animal types | %d |' % len(roster.get('animals', [])),
          '| regions / tiles | %d / %d |' % (len(W.get('regions', [])), len(W.get('tiles', []))), '| missions | %d (%s) |' % (len(missions), ', '.join('%s %d' % kv for kv in sorted(kinds.items(), key=lambda kv: str(kv[0])))),
          '| dialogue lines in missions | %d |' % lines, '']
    L += ['Story missions per chapter: ' + ', '.join('ch%s: %d' % (c, chap[c]) for c in sorted(chap, key=lambda c: (c is None, c))), '',
          'Missions per hero: ' + ', '.join('%s %d' % kv for kv in heroes.most_common()), '']
    status['data'] = dict(missions=len(missions), kinds=dict(kinds), dialogue_lines=lines)
    # ---- characters
    L += ['## Characters', '']
    if chars and os.path.exists(os.path.join(chars, 'README.md')):
        n = len([f for f in os.listdir(os.path.join(chars, 'characters'))]) if os.path.isdir(os.path.join(chars, 'characters')) else 0
        L += ['Newest build on branch `results-characters` (%d pictures). [Full table](https://github.com/%s/tree/results-characters)' % (n, slug), '']
        if os.path.exists(os.path.join(chars, 'sheet.jpg')): L += ['![characters](%s)' % raw('results-characters', 'sheet.jpg'), '']
    else: L += ['No character build published yet.', '']
    # ---- world
    L += ['## World', '']
    rep = load(os.path.join(world, 'report.json')) if world else None
    if rep:
        L += ['Built **%d of %d** tiles; edge check: %d shared edges, %s.' % (rep['built'], rep['total'], rep['edges_checked'], 'all equal' if not rep['edge_problems'] else '%d problems' % len(rep['edge_problems'])), '',
              '![world map](%s)' % raw('results-world', 'world_map.jpg'), '']
        per = collections.Counter(t.get('region') for t in rep['tiles']); tot = collections.Counter(t.get('region') for t in W.get('tiles', []))
        L += ['| region | tiles built |', '|---|---|'] + ['| %s | %d / %d |' % (r, per[r], tot[r]) for r in sorted(tot)] + ['']
        status['world'] = dict(built=rep['built'], total=rep['total'], edge_problems=len(rep['edge_problems']))
    else: L += ['No world build published yet.', '']
    # ---- pictures
    L += ['## Pictures', '']
    rd = os.path.join(res, 'renders') if res else ''
    if rd and os.path.isdir(rd):
        pics = sorted(f for f in os.listdir(rd) if f.endswith('.jpg'))
        L += ['![%s](%s)' % (p[:-4], raw('results', 'renders/' + p)) for p in pics] + ['']
    else: L += ['No pictures published yet.', '']
    open(os.path.join(out, 'README.md'), 'w', encoding='utf-8').write('\n'.join(L) + '\n')
    json.dump(status, open(os.path.join(out, 'status.json'), 'w'), indent=1)
    print('catalogue written:', len(missions), 'missions')

if __name__ == '__main__':
    a = sys.argv[1:] + [''] * 8
    main(*a[:8])
