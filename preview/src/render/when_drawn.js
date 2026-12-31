// Calls `then` when the graphics card has finished what it was given up to now, and never holds the page for it: a flag is put behind the work and looked at now and then.
// After `most` ms it is called in any case, and a card without such a flag (or one that was lost) gets `least` ms.
export function whenDrawn(gl, then, { every = 30, least = 120, most = 5000, later = setTimeout, now = () => performance.now() } = {}) {
  let flag = null; try { flag = gl && gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null; if (flag) gl.flush(); } catch { flag = null; }
  if (!flag) { later(then, least); return; } const t0 = now();
  const look = () => { let done = true; try { done = gl.isContextLost() || gl.getSyncParameter(flag, gl.SYNC_STATUS) === gl.SIGNALED; } catch { /* as if it were done */ } if (!done && now() - t0 < most) { later(look, every); return; } try { gl.deleteSync(flag); } catch { /* gone with the card */ } then(); };
  later(look, every);
}
