// Whose time it is: the chapter of the story mission that runs (also one played again later), else the chapter the
// story has come to.  What looks different in the war asks here (the council tents, the camps).
export function storyChapter(g) {
  if (!g) return 1;
  const d = g.runner && g.runner.state !== 'idle' ? g.def : null;
  return (d && /^(story|prep|deed)$/.test(d.kind) && d.chapter) || (g.progress && g.progress.chapter) || 1;
}
