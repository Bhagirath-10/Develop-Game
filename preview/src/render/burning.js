// What burns and is not a fixed place of the world: a torch in a hand, the lamp a townsman carries, a hearth before a
// cook, a mission's camp fire.  Who makes the flame says so here; the night's light (lamps.js) asks where each one is.
// Weak: a flame that is thrown away is forgotten.
const list = new Set();
// kind: 'hand' (a small lamp), 'torch', 'hearth', 'fire' (a camp fire).  Returns the object
export function burns(o, kind) { if (typeof WeakRef !== 'undefined') list.add({ ref: new WeakRef(o), kind }); return o; }
// the ones in the scene now
export function burning(scene) {
  const out = [];
  for (const x of list) {
    const o = x.ref.deref(); if (!o) { list.delete(x); continue; }
    let p = o; while (p.parent) p = p.parent; if (p === scene) out.push({ o, kind: x.kind });
  }
  return out;
}

// Flat colours that no light reaches (smoke, blown leaves) must not glow at night: their material is told here, and its
// colour follows the light of the hour
const flat = new Set(); let light = 1;
export function dull(m) { const c = m.color.clone(); if (typeof WeakRef !== 'undefined') flat.add({ ref: new WeakRef(m), c }); m.color.multiplyScalar(light); return m; }
export function setDull(k) { if (Math.abs(k - light) < 0.004) return; light = k; for (const x of flat) { const m = x.ref.deref(); if (m) m.color.copy(x.c).multiplyScalar(k); else flat.delete(x); } }
