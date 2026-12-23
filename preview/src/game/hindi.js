// Hindi grammar for names put into a sentence: before पर, के, में, से, तक, की, को, वाले a masculine name in -आ stands in
// its oblique form: "धनुर्विद्या का मैदान" + "के पास" -> "धनुर्विद्या के मैदान के पास", "अखाड़ा" -> "अखाड़े".
const ENDS = { अखाड़ा: 'अखाड़े', डेरा: 'डेरे', बाड़ा: 'बाड़े', किनारा: 'किनारे', परकोटा: 'परकोटे', मेला: 'मेले', खंभा: 'खंभे', कुआँ: 'कुएँ', घेरा: 'घेरे', पिछवाड़ा: 'पिछवाड़े', नगाड़ा: 'नगाड़े', गलियारा: 'गलियारे', दर्रा: 'दर्रे', मुहाना: 'मुहाने', पुरवा: 'पुरवे', बग़ीचा: 'बग़ीचे', टीला: 'टीले', चौराहा: 'चौराहे', रास्ता: 'रास्ते', अड्डा: 'अड्डे' };
// adjectives and "का", "वाला" that go with such a noun
const WITH = { का: 'के', वाला: 'वाले', बड़ा: 'बड़े', पुराना: 'पुराने', पिछला: 'पिछले', दूसरा: 'दूसरे', ऊँचा: 'ऊँचे', रेतीला: 'रेतीले', दायाँ: 'दाएँ', छोटा: 'छोटे', नया: 'नए' };
export function oblique(name) {
  const s = String(name ?? ''); if (/^जहाँ /.test(s)) return s;               // (a whole sentence as a name)
  const [head, ...rest] = s.split(','); const w = head.split(' ');
  w.forEach((x, i) => {
    if (WITH[x]) w[i] = WITH[x];
    else if (i === w.length - 1) { const p = x.split('-'), l = p.length - 1; if (ENDS[p[l]]) { p[l] = ENDS[p[l]]; w[i] = p.join('-'); } }
  });
  return [w.join(' '), ...rest].join(',');
}
const POST = '(?= (?:पर|के|में|से|तक|की|को|वाले|वाली|वाला))';
// a line with {place} in it: the oblique form where a postposition follows
export const withPlace = (line, place, key = 'place') => String(line ?? '').replace(new RegExp(`\\{${key}\\}${POST}`, 'g'), oblique(place));
