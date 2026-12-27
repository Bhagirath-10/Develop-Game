// Who dies again and again at the same place gets a little help, and nobody tells him: from the second loss at a checkpoint the blows
// take three quarters, from the third on six tenths.  Not on Hard, and gone at the next checkpoint.  (A slow thumb lost "Hold the
// line", chapter 14, four times of four; "Skip this part" is there too, but most people want to win.)
export function mercy(fails, hard = false) { return hard || !(fails >= 2) ? 1 : fails === 2 ? 0.75 : 0.6; }
// how often he lost since this checkpoint (the mission's own log; the card's "Skip" counts the same)
export function lostHere(runner, ctx) { return runner && runner.log && ctx && ctx.def ? runner.log.failsAt(ctx.def.id, ctx.checkpointStage ?? ctx.def.start_stage) : 0; }
