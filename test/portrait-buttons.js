// 竖屏按钮体检：可见的可点元素逐个查
//   ① 有没有越出视口（被裁掉一半/完全在外面）
//   ② 中心点是否被别的元素盖住（点了没反应那种）
// 在滚动容器里的（虚拟列表的行内按钮）跳过 —— 那是正常滚动内容。
(() => {
  const vw = innerWidth, vh = innerHeight;
  const inScroller = (el) => {
    let p = el.parentElement;
    while (p && p !== document.body) {
      const cs = getComputedStyle(p);
      if (/(auto|scroll)/.test(cs.overflowY) || /(auto|scroll)/.test(cs.overflowX)) return true;
      p = p.parentElement;
    }
    return false;
  };
  const name = (el) => {
    const cls = (typeof el.className === 'string' ? el.className : '').trim().split(/\s+/).slice(0, 2).join('.');
    return (el.id ? '#' + el.id : el.tagName.toLowerCase() + (cls ? '.' + cls : '')) + (el.title ? '「' + el.title + '」' : '');
  };
  const out = [];
  document.querySelectorAll('button, [role="button"], input, select, .ctl, .nav-item').forEach(el => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return;
    if (cs.pointerEvents === 'none') return;
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return;
    if (inScroller(el)) return;
    const clipped = r.right > vw + 1 || r.left < -1 || r.bottom > vh + 1 || r.top < -1;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let coveredBy = '';
    if (!clipped && cx > 0 && cx < vw && cy > 0 && cy < vh) {
      const hit = document.elementFromPoint(cx, cy);
      if (hit && hit !== el && !el.contains(hit) && !hit.contains(el)) coveredBy = name(hit);
    }
    if (!clipped && !coveredBy) return;
    out.push({ el: name(el), rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], clipped: clipped ? 1 : 0, coveredBy });
  });
  return JSON.stringify({ vp: [vw, vh], bad: out.length, items: out.slice(0, 20) });
})()
