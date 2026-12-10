(() => {
  const info = (sel) => {
    const e = document.querySelector(sel);
    if (!e) return 'MISSING';
    const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    const hit = (r.width > 0 && r.height > 0) ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null;
    return {
      rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
      display: cs.display, visibility: cs.visibility, opacity: cs.opacity, pointerEvents: cs.pointerEvents,
      hit: hit ? (hit.tagName + '.' + (typeof hit.className === 'string' ? hit.className : '') + ' self=' + (hit === e || e.contains(hit))) : null
    };
  };
  return JSON.stringify({
    pfOpen: pf.open,
    pfClass: document.getElementById('player-full').className,
    rail: info('.pf-spacing-panel'),
    loPlus: info('.lyric-offset.vertical [data-lo="1"]'),
    loVal: info('.lyric-offset.vertical [data-lo-val]'),
    spacing: info('#pf-spacing-single'),
    spacingPanelCls: (document.querySelector('.pf-spacing-panel') || {}).className,
    loValText: (document.querySelector('.lyric-offset.vertical [data-lo-val]') || {}).textContent,
    spacingValText: (document.getElementById('pf-spacing-single-val') || {}).textContent
  }, null, 1);
})()
