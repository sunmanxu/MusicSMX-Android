// 1.0.35 第三版：确认进/出沉浸真的走了 View Transition（快照补间），而不是 CSS 过渡
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  if (!pf.open) openPlayerFull();
  pfWake();
  await sleep(900);

  let calls = 0;
  if (!window.__vtHooked && typeof document.startViewTransition === 'function') {
    const orig = document.startViewTransition.bind(document);
    document.startViewTransition = function (cb) { calls++; return orig(cb); };
    window.__vtHooked = true;
  }

  const anims = () => document.getAnimations()
    .map((a) => {
      const eff = a.effect;
      const pseudo = eff && eff.pseudoElement ? eff.pseudoElement : '';
      const dur = eff ? Math.round((eff.getTiming().duration || 0)) : 0;
      return pseudo + (dur ? '@' + dur : '');
    })
    .filter((s) => s.indexOf('view-transition') >= 0);

  const out = { callsBefore: calls };
  pfSleep();
  await sleep(90);
  out.inAnim = anims();
  await sleep(600);
  out.inSettledCls = document.querySelector('#player-full').className;

  pfWake();
  await sleep(90);
  out.outAnim = anims();
  await sleep(600);
  out.finalCls = document.querySelector('#player-full').className;
  out.callsAfter = calls;
  return JSON.stringify(out);
})()
