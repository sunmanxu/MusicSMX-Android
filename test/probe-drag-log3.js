// 1.0.33 调试：记录 .modal-box 上的真实触摸/指针事件序列
(() => {
  window.__mbLog3 = [];
  const push = (o) => { if (window.__mbLog3.length < 60) window.__mbLog3.push(o); };
  const desc = (el) => {
    if (!el || !el.tagName) return String(el);
    const cls = (el.className && typeof el.className === 'string') ? '.' + el.className.trim().split(/\s+/).join('.') : '';
    return el.tagName.toLowerCase() + cls;
  };
  const opts = { capture: true, passive: true };
  ['pointerdown','pointermove','pointerup','pointercancel','touchstart','touchmove','touchend','touchcancel'].forEach((t) => {
    document.addEventListener(t, (e) => {
      if (t === 'pointermove' || t === 'touchmove') {
        const seen = window.__mbLog3.filter(x => x.t === t).length;
        if (seen > 5) return;
      }
      push({
        t,
        tg: desc(e.target),
        x: Math.round(e.clientX != null ? e.clientX : (e.touches && e.touches[0] ? e.touches[0].clientX : -1)),
        y: Math.round(e.clientY != null ? e.clientY : (e.touches && e.touches[0] ? e.touches[0].clientY : -1)),
        btn: e.buttons,
      });
    }, opts);
  });
  return 'installed3';
})()
