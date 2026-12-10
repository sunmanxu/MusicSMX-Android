// 竖屏全场景体检：一次把主界面 / 播放页 / 各浮层 / 沉浸态 全过一遍，
// 每个场景同时查「按钮越界或被遮挡」和「布局越出视口」。
(async () => {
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
  const nm = (el) => {
    const cls = (typeof el.className === 'string' ? el.className : '').trim().split(/\s+/).slice(0, 1).join('.');
    return (el.id ? '#' + el.id : el.tagName.toLowerCase() + (cls ? '.' + cls : '')) + (el.title ? '「' + el.title + '」' : '');
  };
  const skipDeco = (s) => /poster-bg|pf-ambient|pf-shade|pf-bg-|mb-bg|track-list-spacer/.test(s);

  const auditButtons = () => {
    const out = [];
    document.querySelectorAll('button, [role="button"], input, select').forEach(el => {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return;
      if (cs.pointerEvents === 'none') return;
      const r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) return;
      if (inScroller(el)) return;
      const clipped = r.right > vw + 1 || r.left < -1 || r.bottom > vh + 1 || r.top < -1;
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let covered = '';
      if (!clipped && cx > 0 && cx < vw && cy > 0 && cy < vh) {
        const hit = document.elementFromPoint(cx, cy);
        if (hit && hit !== el && !el.contains(hit) && !hit.contains(el)) covered = nm(hit);
      }
      if (!clipped && !covered) return;
      out.push({ el: nm(el), rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], clip: clipped ? 1 : 0, covered });
    });
    return out;
  };
  const auditOverflow = () => {
    const out = [], seen = {};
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
      if (!over.length || inScroller(el)) return;
      const k = nm(el);
      if (skipDeco(k) || seen[k]) return;
      seen[k] = 1;
      out.push({ el: k, rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], over: over.join(',') });
    });
    return out;
  };
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const snap = (label) => { const b = auditButtons(), o = auditOverflow(); results.push({ label, btn: b.length, over: o.length, btnItems: b.slice(0, 6), overItems: o.slice(0, 6) }); };

  // 兜底清理
  const closeAll = async () => {
    try { if (window.__mbImmersive && window.__mbImmersive.is()) window.__mbImmersive.leave(); } catch (e) {}
    await wait(250);
    document.querySelectorAll('.modal:not([hidden]), .theme-popover:not([hidden])').forEach(m => {
      const c = m.querySelector('.modal-close');
      if (c) c.click(); else m.hidden = true;
    });
    const q = document.getElementById('queue-panel');
    if (q && !q.hidden) document.getElementById('pf-queue').click();
    const cm = document.getElementById('context-menu');
    if (cm && !cm.hidden) cm.hidden = true;
    await wait(300);
  };

  await closeAll();
  snap('主界面');

  // 播放页普通态
  openPlayerFull(); playAt(924);
  await wait(900);
  snap('播放页-普通态');

  // 队列
  document.getElementById('pf-queue').click();
  await wait(600);
  snap('播放页-队列抽屉');
  document.getElementById('pf-queue').click();
  await wait(400);

  // 均衡器
  document.getElementById('pf-eq').click();
  await wait(700);
  snap('播放页-均衡器');
  const eqc = document.querySelector('#eq-modal .modal-close');
  if (eqc) eqc.click();
  await wait(400);

  // 沉浸态
  window.__mbImmersive.enter();
  await wait(900);
  snap('播放页-沉浸态');
  window.__mbImmersive.leave();
  await wait(700);

  // 回主界面
  closePlayerFull();
  await wait(700);

  // 设置
  document.getElementById('btn-settings').click();
  await wait(600);
  snap('主界面-设置面板');
  document.getElementById('btn-settings').click();
  await wait(400);

  // 主题
  document.getElementById('btn-theme').click();
  await wait(500);
  snap('主界面-外观浮层');
  document.getElementById('btn-theme').click();
  await wait(400);

  // 右键菜单
  const row = [...document.querySelectorAll('div.track-row')].find(r => { const rr = r.getBoundingClientRect(); return rr.top > 420 && rr.top < 760; });
  if (row) {
    const rr = row.getBoundingClientRect();
    row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: rr.left + 180, clientY: rr.top + rr.height / 2 }));
    await wait(600);
    snap('主界面-曲目右键菜单');
    const cm = document.getElementById('context-menu');
    if (cm) cm.hidden = true;
    await wait(300);
  }

  await closeAll();
  const bad = results.filter(r => r.btn || r.over);
  return JSON.stringify({ vp: [vw, vh], scenes: results.length, badScenes: bad.map(b => b.label), detail: bad }, null, 1);
})()
