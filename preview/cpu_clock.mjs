// For the checks without a browser that ask how much work something is: performance.now() counts this process's own processor
// time, not the clock on the wall.  On a machine that runs ten other checks the wall clock said 0.41 ms for 0.1 ms of work, and
// the search for the gold line gave up (radar.js MOST_MS) that never does alone.  The limits of the checks are unchanged.
// Import it first:   import './cpu_clock.mjs';
const from = process.cpuUsage();
performance.now = () => { const u = process.cpuUsage(from); return (u.user + u.system) / 1000; };
