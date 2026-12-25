// For the tests: the buttons of the fail card and the answers sleep for a moment as they come up (src/ui/deaf.js).  A raw tap, a
// key or a click by script in that moment is lost without a word: wait here first.  Playwright's own click and tap wait by
// themselves.  It throws when the button does not wake, so no test goes on as if it had pressed.
const SLOW = process.env.CI ? 3 : 1;
export const ANSWER = '#game-ui .g-choices.on .g-choice', RETRY = '.g-screen.on.sf [data-action="retry"]';
export async function awake(page, sel = ANSWER) {
  await page.waitForSelector(`${sel}:enabled`, { timeout: 5000 * SLOW }).catch(() => { throw new Error(`the button ${sel} did not wake in ${5 * SLOW} s`); });
}
