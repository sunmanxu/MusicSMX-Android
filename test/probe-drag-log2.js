(() => {
  const desc = (el) => {
    if (!el || !el.tagName) return String(el);
    const path = [];
    let n = el;
    for (let i = 0; i < 4 && n && n.tagName; i++) {
      path.push(n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') +
        ((typeof n.className === 'string' && n.className) ? '.' + n.className.trim().split(/\s+/).slice(0, 2).join('.') : ''));
      n = n.parentElement;
    }
    return path.join(' < ');
  };
  window.__mbDragLog2 = [];
  const rec = (phase) => (e) => {
    if (window.__mbDragLog2.length > 30) return;
    window.__mbDragLog2.push({
      phase: phase, t: e.type, trusted: e.isTrusted,
      target: desc(e.target),
      xy: [Math.round(e.clientX || 0), Math.round(e.clientY || 0)],
      touchAction: e.target && e.target.nodeType === 1 ? getComputedStyle(e.target).touchAction : null,
      fromPoint: (function () {
        if (!e.clientX) return null;
        const h = document.elementFromPoint(e.clientX, e.clientY);
        return h ? desc(h) : null;
      })()
    });
  };
  ['pointerdown', 'pointercancel'].forEach((t) => {
    document.addEventListener(t, rec('capture'), { capture: true, passive: true });
    document.addEventListener(t, rec('bubble'), { passive: true });
  });
  const head = document.querySelector('#input-modal .modal-head');
  const r = head.getBoundingClientRect();
  const inHead = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return JSON.stringify({
    headRect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
    centerHit: desc(inHead),
    centerInsideHead: head.contains(inHead) || inHead === head
  }, null, 1);
})()
