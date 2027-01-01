// The air a mission asks for (set_weather): a nearer haze and its light, nothing else; no particles, no new shader, no
// more draws.  dust_storm is yellow and near, storm_far is grey, forest_fire brown.  Every other name is clear air: the
// plain 'dust' of the battles of chapters 15 and 16 too, their fights were tuned with a clear view.
// col: the haze's colour by day; near: how much of a thing at 60 m the haze hides (0..1); sky: how much of the sky at the
// horizon; glow, sun: what is left of the glow toward the sun and of the sunlight; gain: the tone of the whole picture (the sky
// high up too: over a wood on fire it was as blue as on a clear day), by night none of it
export const AIR = {
  dust_storm: { col: [0.80, 0.60, 0.34], near: 0.62, sky: 1.6, glow: 0.12, sun: 0.5, gain: [1.05, 0.99, 0.86] },
  forest_fire: { col: [0.37, 0.26, 0.17], near: 0.17, sky: 1.5, glow: 0.35, sun: 0.5, gain: [1.04, 0.97, 0.84] },
  storm_far: { col: [0.40, 0.44, 0.50], near: 0.06, sky: 0.95, glow: 0.35, sun: 0.7, gain: [0.97, 0.95, 0.90] },
  // a night in which the player has much to do away from any torch (the flood): the whole picture lifted, so that he sees himself on a phone
  bright_night: { col: [0.10, 0.13, 0.20], near: 0.03, sky: 0.8, glow: 1, sun: 1.15, lift: 1.55, gain: [1, 1, 1] },
};
export const airOf = (name) => (Object.hasOwn(AIR, name || '') ? name : null);
const EASE_S = 3;                       // it rises and falls in so many seconds
const mix = (a, b, k) => a + (b - a) * k;
// the numbers of a time of the day with this air in it (k 0..1); by night the haze is as dark as the night's own
export function airOver(t, name, k) {
  const A = AIR[name]; if (!A || !(k > 0)) return t;
  const dim = Math.min(1, Math.max(...t.fog) / 0.7), d = -Math.log(1 - A.near) / 60;
  return { ...t, fog: t.fog.map((v, i) => mix(v, A.col[i] * dim, k)), fogD: mix(t.fogD, Math.max(d, t.fogD), k), skyHaze: mix(t.skyHaze, Math.max(A.sky, t.skyHaze), k), glow: mix(t.glow, t.glow * A.glow, k), sunI: mix(t.sunI, t.sunI * A.sun, k), ...(A.lift && t.night ? { exposure: mix(t.exposure, t.exposure * mix(1, A.lift, t.night), k) } : {}), ...(t.grade ? { grade: { ...t.grade, gain: t.grade.gain.map((v, i) => v * mix(1, A.gain[i], k * (1 - (t.night || 0)))) } } : {}) };
}
// which air is shown, and how far it has risen
export class Air {
  constructor() { this.name = null; this.want = null; this.k = 0; }
  // at once: the screen is dark or another story begins
  set(name, now = false) { this.want = airOf(name); if (now) { this.name = this.want; this.k = this.want ? 1 : 0; return true; } return false; }
  // every frame; true: the light has changed
  tick(dt) {
    if (this.name === this.want && this.k === (this.want ? 1 : 0)) return false;
    if (this.name !== this.want && this.k <= 0) { this.name = this.want; }
    const up = this.name === this.want && this.want; this.k = Math.min(1, Math.max(0, this.k + (up ? 1 : -1) * Math.min(dt, 0.1) / EASE_S));
    if (this.k <= 0 && !this.want) this.name = null;
    return true;
  }
}
