#!/usr/bin/env python3
"""A few lines in both languages for a person to listen to: is it the right voice?

    python3 pipeline/voices/samples.py --lines lines.json --model kokoro-multi-lang-v1_0 --out voice_samples [--asr folder]

Writes en_1_dhritarashtra.mp3 ... and list.txt: who says what.  Other lines: change SAMPLES (the first words of an English line)."""
import argparse, json, os, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from say import ROOT, SR, Speaker
SAMPLES = [('npc_dhritarashtra', "My brother's sons. Burned.", 'a king: Dhritarashtra, old and blind'),
           ('npc_draupadi', 'Let go of me. I will walk', 'a queen: Draupadi'),
           ('npc_drona', 'Aim at the bird. Wait for my word.', 'an old teacher: Drona'),
           ('npc_o_kshema', 'Eight bars? Swords for every prince', "a young soldier: Kshema, the hero's friend"),
           ('npc_x_potter_child', 'One for the birds, one for the earth', 'a child: the potter\'s little girl'),
           ('narrator', 'Yudhishthira stands in the Ganga until', 'the narrator')]


def main():
    a = argparse.ArgumentParser(); a.add_argument('--lines', required=True); a.add_argument('--model', required=True); a.add_argument('--out', required=True); a.add_argument('--asr'); a.add_argument('--who'); o = a.parse_args()
    T = json.load(open(ROOT / 'game/characters/voices.json', encoding='utf-8')); L = json.load(open(o.lines, encoding='utf-8'))['lines']; os.makedirs(o.out, exist_ok=True)
    def mp3(x, name): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', os.path.join(o.out, name)], input=(np.clip(x, -1, 1) * 32767).astype('<i2').tobytes(), check=True)
    if o.asr: from check_voices import Ears, plain, sound; import difflib; ears = Ears(o.asr)
    out = ['Voice samples. Each line is a real line of the game.', '']; accent = T.get('accent', 'medium')
    sp = {h: Speaker(o.model, accent=h) for h in {accent}}
    for lang, title in (('en', 'ENGLISH'), ('hi', 'HINDI')):
        out.append(title)
        for i, (who, start, what) in enumerate(SAMPLES, 1):
            if o.who and o.who not in who: continue
            en = next(l for l in L if l['who'] == who and l['lang'] == 'en' and l['text'].startswith(start)); l = en if lang == 'en' else next(l for l in L if l.get('en') == en['key'])
            say = ' '.join(p for p in l['say'] if p); x, ph = sp[accent].speak(say, lang, T['voices'][l['voice']]); name = f"{lang}_{i}_{who.replace('npc_', '').replace('o_', '', 1) if who.startswith('npc_o_') else who.replace('npc_x_', '').replace('npc_', '')}.mp3"
            mp3(x, name); out.append(f'{name}   {what} (voice "{l["voice"]}", {len(x) / SR:.1f} s)\n     {l["text"]}'); print(name, round(len(x) / SR, 1), ph, flush=True)
            if o.asr:
                bad, n = sound(x, SR, len(ph)); got = ears.hear(x, SR, lang); m = difflib.SequenceMatcher(None, plain(say, lang), plain(got, lang), autojunk=False).ratio(); print('   ', n, bad, f'{m:.2f}', got, flush=True)
        out.append('')
    if not o.who: open(os.path.join(o.out, 'list.txt'), 'w', encoding='utf-8').write('\n'.join(out))


if __name__ == '__main__':
    main()
