(() => {
  const m = document.getElementById('input-modal');
  const b = m.querySelector('.modal-box');
  const head = b.querySelector('.modal-head');
  const r = head.getBoundingClientRect();
  const x0 = r.left + r.width / 2, y0 = r.top + r.height / 2;
  const mk = (type, x, y) => new PointerEvent(type, {
    bubbles: true, cancelable: true, composed: true,
    pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1, clientX: x, clientY: y
  });
  const before = b.getBoundingClientRect();
  head.dispatchEvent(mk('pointerdown', x0, y0));
  head.dispatchEvent(mk('pointermove', x0 - 120, y0 + 80));
  head.dispatchEvent(mk('pointerup', x0 - 120, y0 + 80));
  const after = b.getBoundingClientRect();
  return JSON.stringify({
    headRect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
    beforeLeftTop: [Math.round(before.left), Math.round(before.top)],
    afterLeftTop: [Math.round(after.left), Math.round(after.top)],
    translate: b.style.translate || '(empty)',
    changed: Math.round(before.left) !== Math.round(after.left) || Math.round(before.top) !== Math.round(after.top)
  }, null, 1);
})()
