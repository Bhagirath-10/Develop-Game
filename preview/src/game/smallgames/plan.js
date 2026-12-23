// Which small game a place of the missions gets.  A mission file says only "wheel_fitting", "tracking", "wrestling",
// "forge", "dice", "chariot_race" (calming the team) or the conch; what the man really does is in params.variant,
// params.mode, params.task and, where the file gives none of them, in PLACES below (mission/objective, as MG_TITLES).
//
// A plan is { round(i): the parts of round i }; a part is { play, scene, ... }: play = the game (index.js GAMES), scene = its
// picture.  A round is won when all its parts are done well.
const one = (...parts) => () => parts;
const FIT = { play: 'heave', scene: 'fit' }, PIN = { play: 'beat', scene: 'pin' };
const turns = (...rounds) => (i) => [rounds[i % rounds.length]];

const PLACES = {
  'side_act_raivataka_road_race/wheel': one({ play: 'heave', scene: 'leg' }),
  'side_job_water_after_sunset/lift': one({ play: 'heave', scene: 'leg', axle: true, night: true }),
  'side_job_water_after_sunset/listen': one({ play: 'pick', theme: 'voice' }),
  'side_job_wheels_before_dawn/pin': one(PIN),
  'side_job_wheels_before_dawn/rub': one({ play: 'steady', scene: 'oil' }),
  'side_job_wheels_before_dawn/tracks': one({ play: 'pick', theme: 'child' }),
  'side_job_suta_driver/refit': one(PIN),
  'side_re_deer_on_the_field/strap': one({ play: 'hush', scene: 'deer' }),
  'side_w_last_deer/read': one({ play: 'pick', theme: 'doe' }),
  'side_w_last_deer/sink': one({ play: 'pick', theme: 'step' }),
  'side_w_two_bowls/prints': one({ play: 'pick', theme: 'runaway' }),
  'ch01_ekalavya/track_dog': one({ play: 'pick', theme: 'dog' }),
  'ch08_the_nishada_king/track_cart': one({ play: 'pick', theme: 'ruts' }),
  'ch13_deed_envoys_road_scout/tracks': one({ play: 'pick', theme: 'men' }),
  'ch16_the_search_at_the_lake_p/track': one({ play: 'pick', theme: 'mace' }),
};
const VARIANTS = {
  yoke_pin: one({ play: 'beat', scene: 'yoke' }), axle_pin: one(PIN), dry_axle: turns(FIT, { play: 'steady', scene: 'oil' }, PIN),
  cut_traces: one({ play: 'hush', scene: 'horse' }), rope_on_rim: one({ play: 'hush', scene: 'rope' }),
  lever_out: one({ play: 'heave', scene: 'mud' }), lift_out: one({ play: 'heave', scene: 'mud', call: true }),
  hold_steady: one({ play: 'steady', scene: 'leg' }), halter: one({ play: 'steady', scene: 'mare' }), calm_team: one({ play: 'steady', scene: 'team' }),
  bull_horns: one({ play: 'grapple', scene: 'bull' }), pre_race_check: one({ play: 'pick', theme: 'check' }), yoke_and_pins: one({ play: 'pick', theme: 'check' }),
  muffle: one({ play: 'steady', scene: 'cloth' }), sound_the_ford: one({ play: 'pick', theme: 'ford' }), conch_breath: one({ play: 'steady', scene: 'conch' }),
  watch_hands: one({ play: 'hands' }), check_pins_and_yoke: one({ play: 'pick', theme: 'check' }), find_loose_pin: one({ play: 'pick', theme: 'check' }),
};
const KINDS = {
  lift_heavy: one({ play: 'heave', scene: 'mud' }),
  wheel_fitting: turns(FIT, PIN), wrestling: one({ play: 'grapple', scene: 'men' }), dice: one({ play: 'dice' }),
  forge: one({ play: 'heave', scene: 'iron' }, { play: 'beat', scene: 'iron' }), chariot_race: one({ play: 'steady', scene: 'team' }),
};
const track = (p) => (Array.isArray(p.clues) ? 'field' : /cow|cattle/.test(p.animal || '') ? 'cow' : /rut/.test(p.trail || '') || Array.isArray(p.signs) ? 'ruts'
  : /foot/.test(p.trail || '') ? 'lone' : 'deer');

export function planOf(minigame, p, place) {
  if (PLACES[place]) return PLACES[place];
  const v = VARIANTS[p.variant] || VARIANTS[p.mode] || VARIANTS[p.task]; if (v) return v;
  if (minigame === 'tracking') return one({ play: 'pick', theme: track(p) });
  if (minigame === 'forge' && !p.pieces) return one({ play: 'steady', scene: 'embers' });       // breath on embers, not iron
  return KINDS[minigame] || one({ play: 'heave', scene: 'fit' });
}
