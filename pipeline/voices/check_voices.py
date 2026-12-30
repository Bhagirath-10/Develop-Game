#!/usr/bin/env python3
"""Checks recordings by machine.  It cannot tell whether a voice is pleasant or fits the person: somebody has to listen for that.

    python3 pipeline/voices/check_voices.py --lines lines.json --made made --list made/made_0.json [--asr folder] [--every 5] --out check.json

For each recording: is it as long as its sounds need, is there a hole of silence in it, is it too quiet or clipped, and (--asr, for
every nth line) does a program that listens write the same words down again?  Hindi is heard by Meta's omnilingual model, English by
Whisper; both make mistakes of their own, above all with the old names, so a low mark means "listen to this one", not "wrong"."""
import argparse, difflib, json, os, re, sys, unicodedata
import numpy as np
import soundfile as sf

HI_ASR = 'sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12'
EN_ASR = 'sherpa-onnx-whisper-small.en'
LOW = {'hi': 0.72, 'en': 0.72}             # under this mark: on the list to listen to


class Ears:
    def __init__(self, folder, threads=2):
        self.d, self.n, self.r = folder, threads, {}
    def hear(self, x, sr, lang):
        import sherpa_onnx
        if lang not in self.r:
            d = os.path.join(self.d, HI_ASR if lang == 'hi' else EN_ASR)
            self.r[lang] = sherpa_onnx.OfflineRecognizer.from_omnilingual_asr_ctc(model=f'{d}/model.int8.onnx', tokens=f'{d}/tokens.txt', num_threads=self.n) if lang == 'hi' else \
                sherpa_onnx.OfflineRecognizer.from_whisper(encoder=f'{d}/small.en-encoder.int8.onnx', decoder=f'{d}/small.en-decoder.int8.onnx', tokens=f'{d}/small.en-tokens.txt', language='en', task='transcribe', num_threads=self.n)
        s = self.r[lang].create_stream(); s.accept_waveform(sr, x); self.r[lang].decode_stream(s); return s.result.text


def plain(s, lang):
    """The words as they sound, for a comparison: no signs, one spelling for the sounds that are written in two ways."""
    s = unicodedata.normalize('NFD' if lang == 'en' else 'NFC', s.lower())
    if lang == 'en':
        s = re.sub(r'[^a-z ]', '', s.replace('-', ' '))
        for a, b in [('ph', 'f'), ('sh', 's'), ('th', 't'), ('dh', 'd'), ('bh', 'b'), ('kh', 'k'), ('gh', 'g'), ('ch', 'c'), ('v', 'w'), ('ee', 'i'), ('oo', 'u'), ('aa', 'a')]: s = s.replace(a, b)
    else:
        s = unicodedata.normalize('NFD', s); s = s.replace('\u093c', '')
        for a, b in zip('aiugkt', 'अइउगकत'): s = s.replace(a, b)          # (it mixes in single Latin letters)
        for a, b in [('ँ', 'ं'), ('ङ', 'ं'), ('ञ', 'ं'), ('ण', 'न'), ('ष', 'श'), ('ी', 'ि'), ('ू', 'ु'), ('ई', 'इ'), ('ऊ', 'उ'), ('ृ', '्रि'), ('ऋ', 'रि'), ('ये', 'ए')]: s = s.replace(a, b)
        s = re.sub(r'[^\u0900-\u0963\u0970-\u097f ]', '', s)
    return re.sub(r'\s+', '', s)


# the listening program knows 1600 languages and writes some Hindi with Gujarati, Urdu or Latin letters: the words are right, the
# script is not.  Then the bare consonants are compared (all Indian scripts stand in the same order in Unicode)
ROMAN = dict(zip('कखगघचछजझटठडढतथदधनणपफबभमयरलवशषसहञङ', 'k k g g c c j j t t d d t t d d n n p p b b m y r l w s s s h n n'.split()))
URDU = dict(zip('بپتٹجچدڈرڑزسشصضفقکگلمنںوہھیےثحخذطظعغ', 'b p t t j c d d r r j s s s j p k k g l m n n w h  y y s h k j t j  g'.split(' ')))
def bones(s):
    s = unicodedata.normalize('NFD', s.lower())
    s = ''.join(chr(0x900 + (ord(c) & 0x7f)) if 0x980 <= ord(c) < 0xd80 else c for c in s)
    s = ''.join(ROMAN.get(c, URDU.get(c, c if ord(c) < 128 else 'c' if c == 'ć' else '')) for c in s)
    for a, b in [('sh', 's'), ('ch', 'c'), ('th', 't'), ('dh', 'd'), ('bh', 'b'), ('kh', 'k'), ('gh', 'g'), ('ph', 'p'), ('f', 'p'), ('v', 'w'), ('x', 'ks'), ('z', 'j')]: s = s.replace(a, b)
    return re.sub(r'(.)\1+', r'\1', re.sub(r'[^bcdgjklmnprstw]', '', s))
def mark(said, got, lang):
    r = lambda p, q: difflib.SequenceMatcher(None, p, q, autojunk=False).ratio()
    m = r(plain(said, lang), plain(got, lang)); other = [c for c in got if c.isalpha() and not '\u0900' <= c <= '\u097f']
    return max(m, r(bones(said), bones(got)) - 0.05) if lang == 'hi' and len(other) > len(got) * 0.12 else m


def sound(x, sr, phones, pace=1.0):
    """What is wrong with the sound itself, as short words; and its numbers."""
    bad = []; s = len(x) / sr; w = max(1, sr // 50); e = np.sqrt(np.convolve(x * x, np.ones(w) / w, 'same')); on = e > 0.006
    per = s / max(1, phones)
    if per < 0.035 or per > 0.17 + 0.6 / max(1, phones): bad.append(f'length: {s:.1f} s for {phones} sounds')
    q = np.flatnonzero(np.diff(np.r_[1, on.astype(int), 1])); hole = max([(b - a) / sr for a, b in zip(q[::2], q[1::2])] or [0])
    if hole > 1.3: bad.append(f'a hole of {hole:.1f} s')
    loud = 20 * np.log10(np.sqrt(np.mean(x[on] ** 2)) + 1e-9) if on.any() else -99; peak = float(np.abs(x).max()) if len(x) else 0
    if loud < -27 or loud > -14: bad.append(f'loudness {loud:.0f} dB')
    if peak >= 0.999: bad.append('clipped')
    return bad, {'s': round(s, 2), 'hole': round(hole, 2), 'db': round(float(loud), 1), 'peak': round(peak, 2)}


def main():
    a = argparse.ArgumentParser(); a.add_argument('--lines', required=True); a.add_argument('--made', required=True); a.add_argument('--list', required=True)
    a.add_argument('--asr'); a.add_argument('--every', type=int, default=1); a.add_argument('--out', required=True); a.add_argument('--minutes', type=float, default=0); o = a.parse_args()
    import time; t0 = time.time()
    lines = {l['key']: l for l in json.load(open(o.lines, encoding='utf-8'))['lines']}; made = json.load(open(o.list)); ears = Ears(o.asr) if o.asr else None; out = {}; heard = 0
    for i, (k, m) in enumerate(sorted(made.items())):
        l = lines[k]; x, sr = sf.read(os.path.join(o.made, m['lang'], k + '.ogg'), dtype='float32'); bad, n = sound(x, sr, m['n'])
        if m['t'] != sorted(m['t']) or len(m['t']) != len(l['say']) + 1: bad.append('the page marks')
        if ears and i % o.every == 0 and not (o.minutes and time.time() - t0 > o.minutes * 60):
            said = ' '.join(p for p in l['say'] if p); got = ears.hear(x, sr, l['lang']); p = plain(said, l['lang'])
            n['mark'] = round(mark(said, got, l['lang']), 2); n['heard'] = got; heard += 1
            if n['mark'] < (LOW[l['lang']] if len(p) > 12 else 0.45): bad.append(f'heard: {got}')
        out[k] = {**n, 'who': l['who'], 'voice': l['voice'], 'lang': l['lang'], 'text': l['text'], 'bad': bad}
    with open(o.out, 'w', encoding='utf-8') as f: json.dump(out, f, ensure_ascii=False, indent=0)
    wrong = [v for v in out.values() if v['bad']]; marks = {g: [v['mark'] for v in out.values() if 'mark' in v and v['lang'] == g] for g in ('en', 'hi')}
    print(f'{len(out)} recordings checked, {heard} heard again; ' + ', '.join(f'{g}: mark {np.mean(m):.2f} (lowest {min(m):.2f})' for g, m in marks.items() if m) + f'; {len(wrong)} to listen to')
    for v in sorted(wrong, key=lambda v: v.get('mark', 0))[:60]: print(f"  {v['lang']} {v['who']} ({v['voice']}): {v['text'][:90]}  <- {'; '.join(v['bad'])[:160]}")
    # a job stops only for broken sound, never because the listening program did not know a name
    broken = [v for v in wrong if any(not b.startswith('heard') for b in v['bad'])]
    return 1 if len(broken) > max(2, len(out) * 0.02) else 0


if __name__ == '__main__':
    sys.exit(main())
