"""Text to speech for the game's lines: Kokoro-82M (open weights, Apache-2.0) run with onnxruntime on the processor.

The engine: hexgrad/Kokoro-82M v1.0 as an ONNX file, from the release "tts-models" of k2-fsa/sherpa-onnx (Apache-2.0), read here
by onnxruntime itself (MIT), so that a voice can be mixed and a name said right.  What it needs is written in requirements.txt.

A voice here is a mix (game/characters/voices.json, "voices"):
  tone   whose sound: {"hm_omega": 0.6, "am_onyx": 0.4}    the first half of Kokoro's style numbers
  manner whose way of speaking (melody, length of the sounds); the Hindi voices, so that English sounds Indian too
  size   the size of the speaker: 1 as recorded, under 1 a bigger, deeper body, over 1 a smaller one (a child about 1.2):
         the finished sound is played slower or faster, and the engine speaks faster or slower for it, so the pace stays
  pace   how fast he speaks (1 normal)
No voice is a copy of a person: Kokoro clones nobody (it has no such part), and each voice here is a mix of several.

The names of the epic: game/characters/say_names.json writes each in Devanagari, and in an English line the name is said the
way Hindi says it.
"""
import json, os, re
from pathlib import Path

import numpy as np

SR = 24000
ROOT = Path(__file__).resolve().parents[2]
IDS = ('af_alloy af_aoede af_bella af_heart af_jessica af_kore af_nicole af_nova af_river af_sarah af_sky am_adam am_echo am_eric am_fenrir '
       'am_liam am_michael am_onyx am_puck am_santa bf_alice bf_emma bf_isabella bf_lily bm_daniel bm_fable bm_george bm_lewis ef_dora em_alex '
       'ff_siwis hf_alpha hf_beta hm_omega hm_psi').split()          # the order of voices.bin (the others are not used)


def aside_free(text):
    """What is said aloud: stage directions in brackets are for the reader only."""
    t = re.sub(r'\([^()]*\)|\[[^\[\]]*\]', ' ', str(text or ''))
    t = re.sub(r'^[^()]*\)|\([^()]*$', ' ', t)          # (a bracket that a page of the subtitle cut in two)
    t = re.sub(r'\s+([,.!?;:।…])', r'\1', t)
    return re.sub(r'\s+', ' ', t).strip(' ,;:—–-') if re.search(r'\w', t) else ''


class Speaker:
    def __init__(self, model_dir, names=None, threads=0, accent='medium'):
        import onnxruntime as ort
        d = Path(model_dir)
        self.vocab = {}
        for line in (d / 'tokens.txt').read_text(encoding='utf-8').splitlines():
            if line.strip():
                s, i = line.rsplit(' ', 1)
                self.vocab[s if s else ' '] = int(i)
        self.styles = np.fromfile(d / 'voices.bin', dtype=np.float32).reshape(-1, 510, 256)
        o = ort.SessionOptions()
        if threads:
            o.intra_op_num_threads = threads
        self.net = ort.InferenceSession(str(d / 'model.onnx'), o, providers=['CPUExecutionProvider'])
        n = names or load_names()
        self.names = {k.lower(): v for k, v in n['names'].items()}
        self.hi_words = n.get('hindi', {})
        self.sanskrit = n.get('endings', 'sanskrit') == 'sanskrit'
        self.how = accent
        self._hi = self._en = None
        self._name_ph = {}

    # ------------------------------------------------------------ letters to sounds
    def hindi(self, text):
        if self._hi is None:
            from misaki.espeak import EspeakG2P
            self._hi = EspeakG2P('hi')
        for a, b in self.hi_words.items():
            text = text.replace(a, b)
        return tidy_hindi(self._hi(text)[0])

    def english(self, text):
        if self._en is None:
            from misaki import en, espeak
            self._en = en.G2P(trf=False, british=False, fallback=espeak.EspeakFallback(british=False))
        return self._en(text)[0]

    # an epic name in an English line: as Hindi says its Devanagari spelling (say_names.json); None: an ordinary word
    def name_sound(self, word):
        w = word.lower()
        if w in self._name_ph:
            return self._name_ph[w]
        many = ''
        hi = self.names.get(w)
        if hi is None and w.endswith('s') and w[:-1] in self.names:
            hi, w, many = self.names[w[:-1]], w[:-1], 'z'
        ph = None
        if hi:
            ph = hi.strip('/') if hi.startswith('/') else self.hindi(hi)
            if self.sanskrit and not hi.startswith('/') and w.endswith('a') and not re.search(r'[aəɑ]ː?$', ph):
                ph += 'ə'
            ph = ph.replace('ɾ', 'ʀ') + many          # (ʀ: misaki makes an American t of a ɾ; put back in accented())
        self._name_ph[word.lower()] = ph
        return ph

    def sounds(self, text, lang):
        t = aside_free(text)
        if not t:
            return ''
        t = t.replace('’', "'").replace('‘', "'")
        if lang == 'hi':
            return self.hindi(re.sub(r'\s*[।॥]', '.', t))
        t = re.sub(r'\b([a-z])-(?=\1)', '', t, flags=re.I)          # ("N-namaskara": a lone letter would be read by its name)
        put = lambda m: f'[{m.group(1)}](/{self.name_sound(m.group(1))}/)' if self.name_sound(m.group(1)) else m.group(1)
        return accented(self.english(re.sub(r'([A-Za-zĀ-ž]+)', put, t)), self.how)

    # ------------------------------------------------------------ sounds to a recording
    def style(self, mix, n):
        return sum(w * self.styles[IDS.index(k), min(n, 509)] for k, w in mix.items()) / sum(mix.values())

    def speak(self, text, lang, voice, pace=1.0):
        """One line as mono float samples at 24 kHz (empty: nothing to say)."""
        ph = self.sounds(text, lang)
        ids = [self.vocab[c] for c in ph if c in self.vocab]
        if not ids:
            return np.zeros(0, np.float32), ph
        ids = ids[:508]
        s = np.concatenate([self.style(voice['tone'], len(ids))[:128], self.style(voice.get('manner', voice['tone']), len(ids))[128:]]).astype(np.float32)[None]
        size = voice.get('size', 1.0)
        speed = np.array([pace * voice.get('pace', 1.0) / size], np.float32)
        feeds = dict(zip([i.name for i in self.net.get_inputs()], [np.array([[0, *ids, 0]], np.int64), s, speed]))
        out = self.net.run(None, feeds)[0].reshape(-1)
        return tidy(resize(out, size)), ph


def resize(x, size):
    """Played `size` times faster (a smaller speaker): band-limited resampling by the FFT."""
    if abs(size - 1) < 1e-3 or not len(x):
        return x
    n = len(x); m = int(round(n / size))
    f = np.fft.rfft(x)
    g = np.zeros(m // 2 + 1, complex); k = min(len(f), len(g)); g[:k] = f[:k]
    return (np.fft.irfft(g, m) * (m / n)).astype(np.float32)


def tidy(x):
    """Silence at both ends cut to a breath, the same loudness for every line, no click at the ends."""
    if not len(x):
        return x
    w = SR // 100
    e = np.sqrt(np.convolve(x * x, np.ones(w) / w, 'same')); on = np.flatnonzero(e > max(0.004, e.max() * 0.02))
    if not len(on):
        return x[:0]
    a, b = max(0, on[0] - int(0.03 * SR)), min(len(x), on[-1] + int(0.12 * SR)); x = x[a:b].copy(); e = e[a:b]
    loud = np.sqrt(np.mean(x[e > e.max() * 0.1] ** 2))
    x *= 0.1 / max(loud, 1e-4)                      # about -20 dBFS while he speaks
    peak = np.abs(x).max()
    if peak > 0.89:                                  # soft knee over -3 dB: never clipped
        k = 0.7; over = np.abs(x) > k
        x[over] = np.sign(x[over]) * (k + (0.89 - k) * np.tanh((np.abs(x[over]) - k) / (0.89 - k)))
    f = int(0.008 * SR); r = np.linspace(0, 1, f); x[:f] *= r; x[-f:] *= r[::-1]
    return x.astype(np.float32)


def tidy_hindi(ph):
    # (the sounds of ड़ and ढ़ come from espeak as "r." and "r.h", with a point that looks like the end of a sentence.  It is none:
    # the engine learned Hindi from just this writing.  With the proper sign, one flapped r, a machine that listens heard
    # लनके and सनक for लड़के and सड़क; with "r." it heard them right.)
    return ph


# English as an Indian speaker says it, in sounds the engine knows from Hindi: one sound for v and w, t and d with the tongue
# back, long e and o without the glide, a tapped r.  "light" keeps the English sounds: only the voice and its melody are Indian.
FULL = [('T', 't'), ('ð', 'd̪'), ('t', 'ʈ'), ('d', 'ɖ'), ('ɖ̪', 'd'), ('θ', 'tʰ'), ('w', 'ʋ'), ('v', 'ʋ'), ('A', 'eː'), ('O', 'oː'), ('ᵊ', 'ə')]
MEDIUM = [('T', 't'), ('A', 'eː'), ('O', 'oː')]          # (the English v and w stay: with one sound for both a machine that listens heard "vaughter" for water)


def accented(ph, how):
    for a, b in {'full': FULL, 'medium': MEDIUM}.get(how, []):
        ph = ph.replace(a, b)
    if how in ('full', 'medium'):
        ph = re.sub(r'ɹ(?=[ˈˌ]?[aeiouæɑɐəɛɜɪʊʌɔIAOWYQ])', 'ɾ', ph)
    return ph.replace('ʀ', 'ɾ')          # the names' own r


def load_names():
    return json.loads((ROOT / 'game/characters/say_names.json').read_text(encoding='utf-8'))
