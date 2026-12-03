"""Checks of the character roster and of the build plan (no Blender): the roster is valid, every character can be planned,
and characters.txt chooses at least one."""
import json, os, sys
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(REPO, 'pipeline'))
import char_build as CB, char_plan as CP
fails = []
def check(ok, msg):
    print(('ok    ' if ok else 'FAIL  ') + msg)
    if not ok: fails.append(msg)
path = os.environ.get('ROSTER') or os.path.join(REPO, 'game', 'characters', 'roster.json')
roster = json.load(open(path, encoding='utf-8')); chars = roster['characters']
ids = [c['id'] for c in chars]
check(len(ids) == len(set(ids)), 'roster: %d characters, ids unique' % len(ids))
import re
for c in chars:
    check(bool(re.match(r'^[a-z0-9_]{1,40}$', c['id'])), 'id %r: small letters, digits and _' % c['id'])
    try:
        p = CB.plan(c); ok = p['model'] in ('mb_male', 'mb_female') and 120 <= p['height'] <= 260 and all(0 < v < 1 for v in p['skin'])
        check(ok, '%s: plan %s, %s, %s, %.0f cm' % (c['id'], p['model'], p['body'], p['style'], p['height']))
    except Exception as e:
        check(False, '%s: plan failed: %s' % (c['id'], e))
sys.argv = ['char_plan.py']
try: chosen = CP.pick(CP.request(), chars); check(len(chosen) >= 1, 'characters.txt chooses %d characters' % len(chosen))
except SystemExit as e: check(False, 'characters.txt: %s' % e)
print('\n%d checks failed' % len(fails) if fails else '\nall checks passed')
sys.exit(1 if fails else 0)
