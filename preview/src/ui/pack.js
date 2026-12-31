// A save made small (docs/design/28-endings.md 5.3, part 10 point 4).  The browser's store holds about 5.2 million letters; a late save
// has about 170,000, its picture with it, and a player with all chapter saves, the autosaves and their copies has filled more than half of it.
// So the second game beside the story, and the story kept while he plays it, are packed: the same text in about a sixth of the letters.
//   pack(text)   -> a string that begins with MARK (LZSS over the letters, 15 bits in each letter of the result, no half pairs)
//   unpack(str)  -> the text; a string without MARK comes back as it is; null when it is damaged
// Plain and quick: 170,000 letters in some 10 ms on a computer.  Pure.
const MARK = '\u0001rp1:';
const MIN = 4, WINDOW = 131071, CHAIN = 24;
export const isPacked = (s) => typeof s === 'string' && s.startsWith(MARK);

export function pack(text) {
  const n = text.length, head = new Int32Array(65536).fill(-1), prev = new Int32Array(n), out = [];
  let acc = 0, left = 15, page = 0x12;          // (page: the 128 letters the last foreign letter came from; Hindi is one page)
  const put = (v, bits) => { while (bits > 0) { const k = Math.min(bits, left); acc = (acc << k) | ((v >>> (bits - k)) & ((1 << k) - 1)); left -= k; bits -= k; if (!left) { out.push(acc + 32); acc = 0; left = 15; } } };
  const gamma = (v) => { const b = 31 - Math.clz32(v); put(b, 5); if (b) put(v & ((1 << b) - 1), b); };          // v >= 1
  const hash = (i) => (Math.imul(text.charCodeAt(i) | (text.charCodeAt(i + 1) << 16), 0x9e3779b1) ^ Math.imul(text.charCodeAt(i + 2) | (text.charCodeAt(i + 3) << 16), 0x85ebca6b)) >>> 16;
  const note = (i) => { if (i + MIN <= n) { const h = hash(i); prev[i] = head[h]; head[h] = i; } };
  gamma(n + 1);
  for (let i = 0; i < n;) {
    let best = 0, from = 0;
    if (i + MIN <= n) for (let j = head[hash(i)], k = 0; j >= 0 && i - j <= WINDOW && k < CHAIN; j = prev[j], k++) {
      if (best && text.charCodeAt(j + best) !== text.charCodeAt(i + best)) continue;
      let l = 0; while (i + l < n && l < 4096 && text.charCodeAt(j + l) === text.charCodeAt(i + l)) l++;
      if (l > best) { best = l; from = i - j; }
    }
    if (best >= MIN) { put(1, 1); gamma(best - MIN + 1); gamma(from); for (let k = 0; k < best; k++) note(i + k); i += best; continue; }
    const c = text.charCodeAt(i); put(0, 1);
    if (c < 128) { put(0, 1); put(c, 7); } else if (c >> 7 === page) { put(2, 2); put(c & 127, 7); } else { put(3, 2); put(c, 16); page = c >> 7; }
    note(i); i++;
  }
  if (left < 15) out.push((acc << left) + 32);
  let s = MARK; for (let i = 0; i < out.length; i += 8192) s += String.fromCharCode.apply(null, out.slice(i, i + 8192));
  return s;
}

export function unpack(str) {
  if (!isPacked(str)) return str;
  let at = MARK.length, acc = 0, have = 0;
  const get = (bits) => { let v = 0; while (bits > 0) { if (!have) { if (at >= str.length) throw new Error('cut off'); acc = str.charCodeAt(at++) - 32; have = 15; } const k = Math.min(bits, have); v = (v << k) | ((acc >>> (have - k)) & ((1 << k) - 1)); have -= k; bits -= k; } return v >>> 0; };
  const gamma = () => { const b = get(5); return b ? ((1 << b) | get(b)) >>> 0 : 1; };
  try {
    const n = gamma() - 1; if (n > 64e6) return null;
    const u = new Uint16Array(n); let i = 0, page = 0x12;
    while (i < n) {
      if (get(1)) { const l = gamma() + MIN - 1, d = gamma(); if (d > i || i + l > n) return null; for (let k = 0; k < l; k++, i++) u[i] = u[i - d]; } else if (!get(1)) u[i++] = get(7);
      else if (!get(1)) u[i++] = (page << 7) | get(7); else { const c = get(16); page = c >> 7; u[i++] = c; }
    }
    let s = ''; for (let k = 0; k < n; k += 8192) s += String.fromCharCode.apply(null, u.subarray(k, k + 8192));
    return s;
  } catch { return null; }
}
