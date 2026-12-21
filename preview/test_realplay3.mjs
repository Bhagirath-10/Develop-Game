// The later story on a phone (wave 7, "realplay3"): test_realplay.mjs's part "later" on its own, its pictures in
// preview/out/realplay3/ (the CI job of this key keeps them).  Chapters 2, 7 and 14 on an 800 x 360 phone and 4, 10 and
// 17 on a 640 x 360 one, each from the Chapters screen: the Travel button, the marker, the start card, the talk, the
// answers tapped, a fight by taps on Strike, a chariot driven with the stick; then Kirti, a witness, the Guide's modes
// and the world after the end.
//   node preview/test_realplay3.mjs          (after: npm run build)      LATER_CH=2,10 (some chapters only)
process.env.REALPLAY_PARTS = process.env.REALPLAY_PARTS || 'later';
process.env.REALPLAY_OUT = process.env.REALPLAY_OUT || 'realplay3';
await import('./test_realplay.mjs');
