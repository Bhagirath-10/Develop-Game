// For the tests: the buttons of the fail card and the answers sleep for a moment as they come up (src/ui/deaf.js).  A raw tap, a
// key or a click by script in that moment is lost without a word: wait here first.  Playwright's own click and tap wait by
// themselves.  It throws when the button does not wake, so no test goes on as if it had pressed, and says what the page was doing:
// the box, its buttons, how many are asleep, and the frames drawn meanwhile (a machine that draws one picture for a minute lets no
// clock of the page run; the look is taken in the page itself, so a button awake at the first free moment counts as awake).
const MOST_S = process.env.CI ? 90 : 5;
export const ANSWER = '#game-ui .g-choices.on .g-choice', RETRY = '.g-screen.on.sf [data-action="retry"]';
export async function awake(page, sel = ANSWER) {
  const t0 = Date.now(), lost = (r) => new Promise((ok) => setTimeout(() => ok(r), (MOST_S + 240) * 1000).unref());
  const r = await Promise.race([lost({ no: 'the page did not answer at all' }), page.evaluate(([sel, most]) => new Promise((done) => {
    const t = performance.now(), p = window.__preview, drawn = p && p.drawn; let frames = 0, longest = 0, last = t, over = false;
    const frame = () => { if (over) return; const n = performance.now(); frames++; longest = Math.max(longest, n - last); last = n; requestAnimationFrame(frame); }; requestAnimationFrame(frame);
    const look = () => {
      const all = [...document.querySelectorAll(sel)], ok = all.some((b) => !b.disabled && b.getClientRects().length > 0), ms = performance.now() - t;
      if (!ok && ms < most) { setTimeout(look, 30); return; }
      over = true; const box = document.querySelector('#game-ui .g-choices'), card = document.querySelector('.g-screen .sfc'), up = all[0] && (all[0].closest('.g-choices, .sfc'));
      done({ ok, ms: Math.round(ms), buttons: all.length, asleep: all.filter((b) => b.disabled).length, answers_box: box ? (box.classList.contains('on') ? 'on' : 'off') : 'none', fail_card: !!card, opacity: up ? Number(getComputedStyle(up).opacity) : null,
        frames, drawn: p ? p.drawn - drawn : null, longest_ms: Math.round(Math.max(longest, performance.now() - last)) });
    }; look();
  }), [sel, MOST_S * 1000]).catch((e) => ({ no: String(e).slice(0, 200) }))]);
  const s = (Date.now() - t0) / 1000, say = JSON.stringify({ ...r, waited_s: Math.round(s * 10) / 10 });
  if (!r.ok) throw new Error(`the button ${sel} did not wake in ${MOST_S} s: ${say}`);
  if (s > 3) console.log(`INFO slow to wake: ${sel} ${say}`);
}
// the n-th answer by its key, once it is awake
export async function answer(page, n) { await awake(page); await page.keyboard.press(`Digit${n}`); }
