// How much of a turn is made in a frame of dt seconds, the same each second at any frame rate (doc 21 H2: the rules
// must not change with the frame rate).  k60: the share turned each frame at 60 frames a second.
export const turnK = (dt, k60 = 0.15) => 1 - Math.pow(1 - k60, Math.min(0.25, dt ?? 1 / 60) * 60);
