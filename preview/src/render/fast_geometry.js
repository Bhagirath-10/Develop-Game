// The places, stalls and huts are put together from hundreds of small three.js shapes, each turned into its place corner by corner; three.js does that through a vector and a check for
// every number.  The same sums in plain numbers for the usual case (three floats a corner), to the last bit the same: a third of the time.  Loaded once, before anything is built (main.js).
import * as THREE from 'three';
const B = THREE.BufferAttribute.prototype, plain = (a) => a.itemSize === 3 && !a.normalized && a.array instanceof Float32Array;
const slowMatrix = B.applyMatrix4, slowNormal = B.applyNormalMatrix;
B.applyMatrix4 = function applyMatrix4(m) {
  if (!plain(this)) return slowMatrix.call(this, m); const a = this.array, e = m.elements, n = this.count * 3;
  for (let i = 0; i < n; i += 3) {
    const x = a[i], y = a[i + 1], z = a[i + 2], w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
    a[i] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w; a[i + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w; a[i + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
  }
  return this;
};
B.applyNormalMatrix = function applyNormalMatrix(m) {
  if (!plain(this)) return slowNormal.call(this, m); const a = this.array, e = m.elements, n = this.count * 3;
  for (let i = 0; i < n; i += 3) {
    const x = a[i], y = a[i + 1], z = a[i + 2], p = e[0] * x + e[3] * y + e[6] * z, q = e[1] * x + e[4] * y + e[7] * z, r = e[2] * x + e[5] * y + e[8] * z, k = 1 / (Math.sqrt(p * p + q * q + r * r) || 1);
    a[i] = p * k; a[i + 1] = q * k; a[i + 2] = r * k;
  }
  return this;
};
