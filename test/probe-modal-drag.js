(() => {
  const m = document.getElementById('input-modal');
  const b = m.querySelector('.modal-box');
  const head = b.querySelector('.modal-head');
  const cs = head ? getComputedStyle(head) : null;
  const report = { modalHidden: m.hidden, hasHead: !!head, dragFlag: b.dataset.mbDraggable || '' };
  if (head) {
    const r = head.getBoundingClientRect();
    report.headRect = [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)];
    report.headTouchAction = cs.touchAction;
    report.headPointerEvents = cs.pointerEvents;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const hit = document.elementFromPoint(cx, cy);
    report.hitAtHeadCenter = hit ? (hit.tagName + '.' + (typeof hit.className === 'string' ? hit.className : '') + ' inHead=' + head.contains(hit)) : null;
    report.hitSelf = hit === head;
    report.headPEcomputed = cs.pointerEvents;
  }
  // 手动派发一次 pointerdown，看是否被接手（用 translate 是否变化当信号）
  return JSON.stringify(report, null, 1);
})()
