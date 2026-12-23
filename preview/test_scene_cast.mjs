// Who speaks in a scene is there (src/game/scene_cast.js): the rule who is fetched.   node preview/test_scene_cast.mjs
import { missing } from './src/game/scene_cast.js';
let bad = 0; const check = (n, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + n); if (!ok) bad++; };
const P = (id, x, z, post) => ({ id, pos: { x, y: 0, z }, post: post && { x: post[0], y: 0, z: post[1] } }), H = { x: 0, y: 0, z: 0 };
const ids = (l) => missing(l, H).map((p) => p.id).join(',');
check('Vidura, still at his house 162 m away, comes to the king', ids([P('king', 2, 3), P('vidura', 100, -128)]) === 'vidura');
check('a wide scene in the arena stays as it is', ids([P('kripa', 20, 0), P('arjuna', 87, 0), P('karna', -65, 10)]) === '');
check('all far away: the scene plays over there', ids([P('a', 900, 0), P('b', 905, 0)]) === '');
check('the one on his round comes back to his post', ids([P('king', 2, 3), P('duryodhana', 0, 17, [0, 2])]) === 'duryodhana');
check('the one on his round who stands at his post stays', ids([P('duryodhana', 0, 3, [0, 2])]) === '');
check('alone on his round: he comes back too', ids([P('duryodhana', 0, 17, [0, 2])]) === 'duryodhana');
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
