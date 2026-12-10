// 1.0.33 调试：比对触摸的 screenY（物理）与 clientY（CSS），并记录 visualViewport
(() => {
  window.__mbLog4 = [];
  const push = (o) => { if (window.__mbLog4.length < 40) window.__mbLog4.push(o); };
  const snap = (e, t) => {
    const tp = e.touches && e.touches[0] ? e.touches[0] : null;
    push({
      t,
      sx: tp ? Math.round(tp.screenX) : null,
      sy: tp ? Math.round(tp.screenY) : null,
      cx: tp ? Math.round(tp.clientX) : null,
      cy: tp ? Math.round(tp.clientY) : null,
      vy: tp ? Math.round(tp.pageY) : null,
      vvTop: window.visualViewport ? Math.round(visualViewport.offsetTop) : null,
      vvH: window.visualViewport ? Math.round(visualViewport.height) : null,
      scTop: Math.round(document.documentElement.scrollTop || document.body.scrollTop || 0),
      tg: e.target && e.target.className ? String(e.target.className).slice(0, 30) : (e.target && e.target.tagName),
    });
  };
  document.addEventListener('touchstart', (e) => snap(e, 'td'), { capture: true, passive: true });
  document.addEventListener('touchmove', (e) => {
    if (window.__mbLog4.filter(x => x.t === 'tm').length > 2) return;
    snap(e, 'tm');
  }, { capture: true, passive: true });
  document.addEventListener('pointerdown', (e) => {
    const h = document.querySelector('#input-modal .modal-head');
    const r = h ? h.getBoundingClientRect() : null;
    push({ t: 'pd', cx: Math.round(e.clientX), cy: Math.round(e.clientY), sy: Math.round(e.screenY),
      headY: r ? Math.round(r.top) : null, headX: r ? Math.round(r.left) : null,
      vvTop: window.visualViewport ? Math.round(visualViewport.offsetTop) : null });
  }, { capture: true });
  return 'installed4';
})()
