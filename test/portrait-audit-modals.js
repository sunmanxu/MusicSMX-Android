// 竖屏：把所有浮层逐个亮出来做越界体检（只是量布局盒，不触发任何业务动作，测完逐个还原 hidden）
(async () => {
  const vw = innerWidth, vh = innerHeight;
  const inScroller = (el) => {
    let p = el.parentElement;
    while (p && p !== document.body) {
      const cs = getComputedStyle(p);
      if (/(auto|scroll|hidden|clip)/.test(cs.overflowY) || /(auto|scroll|hidden|clip)/.test(cs.overflowX)) return true;
      p = p.parentElement;
    }
    return false;
  };
  const skipDeco = (sel) => /poster-bg|pf-ambient|pf-shade|mb-bg|pf-bg-/.test(sel);
  const audit = () => {
    const items = [], seen = {};
    document.querySelectorAll('body *').forEach(el => {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      const over = [];
      if (r.right > vw + 1) over.push('R+' + Math.round(r.right - vw));
      if (r.left < -1) over.push('L' + Math.round(r.left));
      if (r.bottom > vh + 1) over.push('B+' + Math.round(r.bottom - vh));
      if (r.top < -1) over.push('T' + Math.round(r.top));
      if (!over.length) return;
      if (inScroller(el)) return;
      const cls = (typeof el.className === 'string' ? el.className : '').trim().split(/\s+/).slice(0, 2).join('.');
      const sel = (el.id ? '#' + el.id : el.tagName.toLowerCase() + (cls ? '.' + cls : ''));
      if (skipDeco(sel)) return;
      if (seen[sel]) { seen[sel].n++; return; }
      seen[sel] = 1;
      items.push({ sel, rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], over: over.join(',') });
    });
    return items;
  };
  const ids = [];
  document.querySelectorAll('.modal, .theme-popover, .queue-panel, .lyrics-panel').forEach(m => { if (m.id) ids.push(m.id); });
  const out = {};
  for (const id of ids) {
    const el = document.getElementById(id);
    if (!el) continue;
    const prev = el.hidden;
    el.hidden = false;
    const prevDisplay = el.style.display;
    el.style.display = 'flex';
    await new Promise(r => setTimeout(r, 90));
    const a = audit();
    out[id] = a.length ? { n: a.length, items: a.slice(0, 5) } : 'OK';
    el.hidden = prev;
    el.style.display = prevDisplay;
    await new Promise(r => setTimeout(r, 40));
  }
  const bad = Object.keys(out).filter(k => out[k] !== 'OK');
  return JSON.stringify({ vp: [vw, vh], tested: ids.length, bad, out }, null, 1);
})()
