// Accessibility basics and the aim assist (doc 18 HUD8, MO8), from Settings (settings.js applyCss calls applyAccess):
//   Large text         the HUD's type scale a step up (both languages), the menus' rows and notes too
//   Less motion        no camera sway or widening when running (main.js tune), no hit flash, no blinking or pulsing
//                      marks (CSS animations end at once), the radar's watch circle steady
//   Colour-safe marks  the marks that differed by colour alone get a shape too (radar_kinds.js drawBlip: the objective a
//                      diamond, a person a triangle, a foe a cross), in a palette safe for red-green colour blindness;
//                      the compass strip's places get shapes too
//   Tap, not hold      the touch buttons that are held become taps (controls.js): Block and Draw stay on until tapped
//                      again, a double tap of Strike is the heavy blow, of the weapon button the wheel, of the whistle the
//                      chariot; the satchel opens on a tap; a hostile talk row is tapped twice (social.js)
//   Aim assist         Off / Low / High (bow.js, melee.js, hero.js): see AIM
// The state is one small object the game's modules read (`access`), so nothing else needs the settings.
export const access = { aim: 'high', taps: false, calm: false, big: false, marks: false };

// The bow's aim assist on touch and a pad (doc 18 MO8): while aiming, the view turns gently toward a foe near the
// reticle (within `cone` degrees, up to 40 m), at `rate` of the gap a second and never faster than `max` degrees a
// second; outside the cone nothing pulls.  High also bends the arrow onto a foe within `magnet` degrees of the
// reticle (the arrow's drop allowed for).  `lock`: the metres the phone's fight locks on by itself (Off: only a tap on
// a foe or the Target button).  Never a turn the player did not start toward: it only helps a near aim.
export const AIM = {
  off: null,
  low: { cone: 6, rate: 2.5, max: 18, magnet: 0, lock: 6 },
  high: { cone: 10, rate: 5, max: 40, magnet: 2.5, lock: 8 },
};
export const aimAssist = () => AIM[access.aim] || null;

const CSS = `
body.big-text #game-ui, body.big-text #hero-ui { --hud-fs: 17px; --hud-fs-s: 15px; --hud-fs-l: 19px; }
body.big-text #game-ui.hi, body.big-text #hero-ui.hi { --hud-fs: 19px; --hud-fs-s: 16px; --hud-fs-l: 21px; }
body.big-text #hero-ui .hc-btn { font-size: 12px; } body.big-text #hero-ui.hi .hc-btn { font-size: 14px; }
body.big-text #game-ui .g-feedline, body.big-text #game-ui .g-toastline, body.big-text #game-ui .g-hint { font-size: var(--hud-fs-l); }
body.big-text .set-label { font-size: 18px; } body.big-text .set-note { font-size: 16px; } body.big-text .set-ctl b { font-size: 17px; }
body.big-text .mm-item small { font-size: 15px; } body.big-text .jr-sum, body.big-text .jr-objs li, body.big-text .jr-log li { font-size: 17px; }
body.big-text .ch-item .tt { font-size: 17px; } body.big-text .set-group { font-size: 14px; }
body.big-text .g-heat b { font-size: 15px; }
body.calm *, body.calm *::before, body.calm *::after { animation-duration: 0.001s !important; animation-iteration-count: 1 !important; animation-delay: 0s !important; transition-duration: 0.001s !important; transition-delay: 0s !important; }
body.calm .hc-flash { display: none !important; }
body.cb-marks .hm-strip i.pl { background: #f0e442; } body.cb-marks .hm-strip i.pl.side { border-radius: 1px; background: #56b4e9; }
body.cb-marks .hm-strip i.pl.event { border-radius: 0; transform: translateX(-50%) rotate(45deg); background: #d55e00; }
body.cb-marks .hc-mark { border-radius: 50%; border-style: dashed; }
body.cb-marks .g-heat i.f { background-image: repeating-linear-gradient(90deg, transparent 0 3px, rgba(0,0,0,0.35) 3px 4px), var(--drum, none); }
`;

// the settings -> the state above and the classes on <body> (from settings.js applyCss)
export function applyAccess(s) {
  access.aim = ['off', 'low', 'high'].includes(s.aim_assist) ? s.aim_assist : 'high';
  access.taps = !!s.hold_to_toggle; access.calm = !!s.reduce_motion; access.big = !!s.big_text; access.marks = !!s.color_marks;
  if (typeof document === 'undefined') return;
  if (!document.getElementById('access-css')) { const st = document.createElement('style'); st.id = 'access-css'; st.textContent = CSS; document.head.appendChild(st); }
  const b = document.body.classList;
  b.toggle('big-text', access.big); b.toggle('calm', access.calm); b.toggle('cb-marks', access.marks); b.toggle('tap-holds', access.taps);
}
