// The button a lesson asks for glows until it was used once: words over the enemy say what to do, the glow shows where.
//   glow(controls, 'dodge')   lights the touch button that has this meaning now (src/ui/controls.js meaning); called
//                             again and again while the lesson waits: a glow nobody asks for any more goes by itself
//   glow(controls, null)      it was used: out
//   glowEl(element, on)       the same light on a button of the mission (the archery lesson's Draw)
// Only on a touch screen, where there is a button to light.  Reduced motion: a steady ring in place of the pulse.
const CSS = `
.btn-glow { opacity: 1 !important; border-color: #ffd98a !important; animation: btnglow 1.1s ease-in-out infinite !important; }
@keyframes btnglow { 0%, 100% { box-shadow: 0 0 0 2px rgba(255, 205, 105, 0.95), 0 0 10px 3px rgba(255, 190, 80, 0.5); } 50% { box-shadow: 0 0 0 5px rgba(255, 205, 105, 0.75), 0 0 26px 10px rgba(255, 190, 80, 0.8); } }
body.calm .btn-glow { animation: none !important; box-shadow: 0 0 0 4px rgba(255, 205, 105, 0.95); }
`;
const KEEP = 12;               // updates of the controls (ten a second) a glow lives without being asked for again
function css() { if (document.getElementById('btn-glow-css')) return; const s = document.createElement('style'); s.id = 'btn-glow-css'; s.textContent = CSS; document.head.appendChild(s); }

export function glowEl(e, on) { if (!e) return; if (on) css(); e.classList.toggle('btn-glow', !!on); }
export function glow(ui, act) {
  if (!ui || !ui.btn) return;
  ui.glowAct = ui.isTouch ? act : null; ui.glowLeft = act ? KEEP : 0; paint(ui);
}
// ten times a second (controls.js update): the meaning of the buttons may have changed, and an old glow goes out
export function glowTick(ui) { if (!ui.glowAct) return; if (--ui.glowLeft <= 0) ui.glowAct = null; paint(ui); }
function paint(ui) { for (const [name, b] of Object.entries(ui.btn)) glowEl(b, !!ui.glowAct && b.classList.contains('on') && (ui.meaning?.[name] || name) === ui.glowAct); }
