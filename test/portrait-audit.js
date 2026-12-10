// 竖屏越界审计 v2：跳过"被滚动容器裁切的正常内容"（虚拟列表的行本来就该在视口外），
// 只报真正"该完整显示却超出视口"的元素。
(() => {
  const vw = innerWidth, vh = innerHeight;
  const inScroller = (el) => {
    let p = el.parentElement;
    while (p && p !== document.body) {
      const cs = getComputedStyle(p);
      if (/(auto|scroll)/.test(cs.overflowY) || /(auto|scroll)/.test(cs.overflowX) || /(hidden|clip)/.test(cs.overflowY)) return true;
      p = p.parentElement;
    }
    return false;
  };
  const items = [];
  const seen = {};
  document.querySelectorAll('body *').forEach(el => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    if (parseFloat(cs.opacity) === 0) return;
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
    if (seen[sel]) { seen[sel].n++; return; }
    const rec = { sel, rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], over: over.join(','), n: 1 };
    seen[sel] = rec;
    items.push(rec);
  });
  return JSON.stringify({ vp: [vw, vh], count: items.length, items: items.slice(0, 18) });
})()
