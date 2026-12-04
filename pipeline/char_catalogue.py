"""Catalogue of built characters:  python pipeline/char_catalogue.py <pictures folder> <out folder> <run> <branch> <commit>
Writes <out>/characters/*.jpg (smaller copies), <out>/sheet.jpg (all portraits) and <out>/README.md (a table)."""
import json, os, sys
from PIL import Image, ImageDraw
src, out, run, branch, sha = sys.argv[1:6]
os.makedirs(os.path.join(out, 'characters'), exist_ok=True)
# only the <id>.json info files describe a character (skip <id>_anims.json and other extras)
infos = [json.load(open(os.path.join(src, f))) for f in os.listdir(src) if f.endswith('.json') and '_' + f.rsplit('_', 1)[-1] not in ('_anims.json',)]
infos = sorted((i for i in infos if isinstance(i, dict) and 'id' in i), key=lambda i: i['id'])
rows = []; thumbs = []
for i in infos:
    for img in i.get('images', []):
        p = os.path.join(src, img)
        if os.path.exists(p):
            im = Image.open(p).convert('RGB'); im.thumbnail((640, 960)); im.save(os.path.join(out, 'characters', img), quality=86)
    por = os.path.join(src, i['id'] + '_portrait.jpg')
    if os.path.exists(por): thumbs.append((i, Image.open(por).convert('RGB')))
    rows.append('| ![%s](characters/%s_portrait.jpg) | **%s** (`%s`) | %s | %.2f m | %s | %s s | [full body](characters/%s_body.jpg) |' % (
        i['name'], i['id'], i['name'], i['id'], i.get('style', ''), i.get('height_m', 0), ('%s MB' % i['glb_mb']) if i.get('glb') else 'no', i.get('seconds', '?'), i['id']))
if thumbs:
    TW, TH, C = 192, 256, 8; R = (len(thumbs) + C - 1) // C
    sheet = Image.new('RGB', (C * TW, R * (TH + 20)), (24, 22, 20)); d = ImageDraw.Draw(sheet)
    for n, (i, im) in enumerate(thumbs):
        im = im.copy(); im.thumbnail((TW, TH)); x = (n % C) * TW; y = (n // C) * (TH + 20)
        sheet.paste(im, (x + (TW - im.width) // 2, y)); d.text((x + 6, y + TH + 4), i['name'][:28], fill=(230, 220, 200))
    sheet.save(os.path.join(out, 'sheet.jpg'), quality=86)
with open(os.path.join(out, 'README.md'), 'w') as f:
    f.write('# Characters\n\nRun %s of the workflow "Build characters", from branch `%s` (commit %s). %d characters.\n\n' % (run, branch, sha, len(infos)))
    if thumbs: f.write('![all characters](sheet.jpg)\n\n')
    f.write('| portrait | name | clothes | height | .glb | build time | more |\n|---|---|---|---|---|---|---|\n' + '\n'.join(rows) + '\n\n')
    f.write('The .glb and .blend files are kept with the workflow run for 14 days (artifacts "char-files-<id>").\n')
print('catalogue', len(infos), 'characters')
