"""Contact sheet of the rendered pictures:  python pipeline/sheet.py <folder> <out.jpg>"""
import os, sys
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]
files = sorted(f for f in os.listdir(src) if f.endswith('.jpg') and f != os.path.basename(out))
if not files: raise SystemExit('no pictures in ' + src)
TW, TH, PAD, COLS = 640, 360, 12, 2 if len(files) > 1 else 1
rows = (len(files) + COLS - 1) // COLS
sheet = Image.new('RGB', (COLS * (TW + PAD) + PAD, rows * (TH + PAD + 22) + PAD), (24, 22, 20)); d = ImageDraw.Draw(sheet)
for i, f in enumerate(files):
    im = Image.open(os.path.join(src, f)).convert('RGB'); im.thumbnail((TW, TH))
    x = PAD + (i % COLS) * (TW + PAD); y = PAD + (i // COLS) * (TH + PAD + 22)
    sheet.paste(im, (x + (TW - im.width) // 2, y + (TH - im.height) // 2)); d.text((x + 4, y + TH + 4), f, fill=(230, 220, 200))
sheet.save(out, quality=88); print('sheet', out, len(files), 'pictures')
