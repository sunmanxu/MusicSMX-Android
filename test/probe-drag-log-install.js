(() => {
  const m = document.getElementById('input-modal');
  const b = m.querySelector('.modal-box');
  const head = b.querySelector('.modal-head');
  if (!window.__mbDragLog) {
    window.__mbDragLog = [];
    ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'click'].forEach((t) => {
      head.addEventListener(t, (e) => {
        if (window.__mbDragLog.length > 60) return;
        window.__mbDragLog.push({
          t: t, trusted: e.isTrusted,
          target: e.target ? (e.target.tagName + '.' + (typeof e.target.className === 'string' ? e.target.className.slice(0, 20) : '')) : null,
          x: Math.round(e.clientX || 0), y: Math.round(e.clientY || 0),
          startOnly: t === 'pointerdown'
        });
      }, { passive: true });
      // 顺带记录 document 捕获阶段的顺序，看有没有被 stop
      document.addEventListener(t, (e) => {
        if (window.__mbDragLog.length > 60) return;
        window.__mbDragLog.push({ t: 'doc:' + t, trusted: e.isTrusted, phase: 'capture', target: e.target ? e.target.tagName : null });
      }, { capture: true, passive: true });
    });
  }
  window.__mbDragLog.length = 0;
  return JSON.stringify({ installed: true, headRect: (() => { const r = head.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; })() });
})()
