// Did the robot play each mission to its end?  A test that looks at something else on the way (bodies in bodies, test_solid.mjs)
// said PASS too when a mission stopped half way: what comes after that place nobody had looked at.
//   out: { <mission>: { status, stage, why } or { error } }      gives one line for each that did not end "passed"; a list with no mission in it is one too
export const notPlayedOut = (out) => { const all = Object.entries(out); return all.length ? all.filter(([, m]) => !m || m.status !== 'passed').map(([id, m]) => `${id}/${(m && m.stage) || 'before its first stage'}: ${(m && (m.error || m.status)) || 'nothing is known of it'}${m && m.why ? ` (${m.why})` : ''}`) : ['no mission was played']; };
