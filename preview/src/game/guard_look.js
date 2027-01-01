// A guard at a door looks out of it, often straight at the open ground the player must cross, half of the time: no careful player came nearer than
// 20 m.  He then looks along the wall instead: of his four looks one falls on the way, three leave it free.  base, back: yaws; back: to the player
export const outOfHisWay = (base, back) => { const d = Math.atan2(Math.sin(base - back), Math.cos(base - back)); return Math.abs(d) < 1.31 ? back + (d < 0 ? -1.92 : 1.92) : base; };
