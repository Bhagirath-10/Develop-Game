// Worker: makes the sound buffers of src/audio/synth.js off the page's main thread (src/audio/audio.js asks for them
// at the first gesture).  Bundled on its own by `npm run build` (synth.worker.gen.txt), started from a Blob in app.js.
// in:  { id, name, i }   name: a RECIPES name, 'tanpura' (the drone loop) or 'impulse' (the reverb's impulse response)
// out: { id, chans: [Float32Array ...], rate } (transferred) or { id, error }
import { SR, withRate, tanpuraJobs, impulse } from '../audio/synth.js';
import { RECIPES } from '../audio/recipes.js';

self.onmessage = ({ data }) => {
  const { id, name, i } = data;
  try {
    let chans, rate = SR;
    if (name === 'tanpura') { let out = null; for (const j of tanpuraJobs()) out = j(); chans = out; }
    else if (name === 'impulse') chans = impulse(i || 1.3);
    else { const R = RECIPES[name]; rate = R.rate || SR; chans = withRate(rate, () => R.make(i)); }
    const bufs = [...new Set(chans.map((c) => c.buffer))];
    self.postMessage({ id, chans, rate }, bufs);
  } catch (e) {
    self.postMessage({ id, error: String((e && e.message) || e) });
  }
};
