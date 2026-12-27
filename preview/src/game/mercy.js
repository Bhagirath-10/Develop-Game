// Who dies again and again at the same place gets a little help, and nobody tells him.  From the second loss at a checkpoint on
// Normal the foes fight there as on Easy: one at a time, a longer raised arm, lighter blows; on Easy, where they do that anyway, the
// blows take three quarters, from the third loss six tenths.  Never on Hard, and gone at the next checkpoint.  (A slow thumb lost
// "Hold the line", chapter 14, four times of four: two men in turn left him no time to strike at all, one to three blows a try.
// "Skip this part" is there too, but most people want to win.)
export function softer(diff, fails) { return diff === 'normal' && fails >= 2 ? 'easy' : diff; }
export function mercy(fails, diff = 'easy') { return diff !== 'easy' || !(fails >= 2) ? 1 : fails === 2 ? 0.75 : 0.6; }
// how often he lost since this checkpoint (the mission's own log; the card's "Skip" counts the same)
export function lostHere(runner, ctx) { return runner && runner.log && ctx && ctx.def ? runner.log.failsAt(ctx.def.id, ctx.checkpointStage ?? ctx.def.start_stage) : 0; }
