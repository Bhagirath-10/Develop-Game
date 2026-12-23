// A slow phone: the houses on a story place's open ground are not taken off for ten minutes of the game (land/land.js
// clearTile, ?slowclear=600).  The missions that begin on such ground are won all the same by the honest player: what they
// need is never left in a house or a stall (game/settled.js).  Found with it: the jars at the storehouse, a car at the
// stables and the princes' carts stood in walls, and nobody could get to them.
//   node test_clearing.mjs        CLEARING_S=600  how long       CLEARING_ONLY=ch04_horses_for,...
const E = process.env, only = (E.CLEARING_ONLY || 'ch04_purochanas_mule_car,ch04_horses_for_varanavata,ch04_escort_to_varanavata');
Object.assign(E, { REVIEW_PARTS: 'clock', REVIEW_CH: E.REVIEW_CH || '4', REVIEW_ONLY: only, REVIEW_SLOWCLEAR: E.CLEARING_S || '600', REVIEW_MIN: E.REVIEW_MIN || '20' });
await import('./test_review1.mjs');
