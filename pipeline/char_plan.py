"""Which characters to build:  python pipeline/char_plan.py [request]   -> JSON list of character ids (at most 256)

The request is the first line of characters.txt that is not a comment, or the argument:
    priority 1          every character with priority 1 (priority 2 means 1 and 2, ...)
    ids bhima,kunti     these characters
    all                 every character"""
import json, os, re, sys
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def request():
    if len(sys.argv) > 1 and sys.argv[1].strip(): return ' '.join(sys.argv[1:]).strip()
    path = os.path.join(REPO, 'characters.txt')
    for line in (open(path, encoding='utf-8') if os.path.exists(path) else []):
        line = line.strip()
        if line and not line.startswith('#'): return line
    return 'priority 1'

def pick(req, chars):
    req = req.strip(); ids = [c['id'] for c in chars]
    if req == 'all': out = ids
    elif re.match(r'^priority [1-9]$', req): p = int(req.split()[1]); out = [c['id'] for c in chars if int(c.get('priority', 3)) <= p]
    elif req.startswith('ids '):
        want = [x.strip() for x in req[4:].split(',') if x.strip()]
        bad = [x for x in want if x not in ids]
        if bad: raise SystemExit('unknown character ids: ' + ', '.join(bad))
        out = want
    else: raise SystemExit('characters.txt: want "priority N", "ids a,b,c" or "all", got %r' % req)
    if not out: raise SystemExit('no character matches %r' % req)
    if len(out) > 256: raise SystemExit('%d characters: at most 256 in one run (GitHub matrix limit)' % len(out))
    return out

if __name__ == '__main__':
    roster = json.load(open(os.environ.get('ROSTER') or os.path.join(REPO, 'game', 'characters', 'roster.json'), encoding='utf-8'))
    b = os.path.join(REPO, 'game', 'characters', 'bodies.json')              # the ordinary people: by "ids", never by "all" or "priority"
    extra = json.load(open(b, encoding='utf-8'))['bodies'] if os.path.exists(b) and request().startswith('ids ') else []
    print(json.dumps(pick(request(), roster['characters'] + extra)))
