(async () => {
  // 用 cursor:pointer 当「可点元素」判据 —— 比只查 button 标签全得多（列表项、菜单项都是 div）
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const desc = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') +
    ((typeof el.className === 'string' && el.className) ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');

  function clickables(scope) {
    const list = [];
    for (const el of (scope || document).querySelectorAll('*')) {
      if (el === document.body || el === document.documentElement) continue;
      const cs = getComputedStyle(el);
      if (cs.cursor !== 'pointer') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) < 0.05) continue;
      // 只保留最内层：父级和子级同时 pointer 时，点事件一般落在最内层
      if (list.some((o) => o.el.contains(el))) continue;
      list.push({ el });
    }
    return list;
  }

  function scan(scope) {
    const items = clickables(scope);
    const bad = [], ok = [];
    for (const { el } of items) {
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) { bad.push({ el: desc(el), why: '中心在视口外' }); continue; }
      const hit = document.elementFromPoint(x, y);
      if (hit && (hit === el || el.contains(hit))) { ok.push(desc(el)); continue; }
      bad.push({ el: desc(el), why: '被遮挡', coveredBy: hit ? desc(hit) : null, pe: hit ? getComputedStyle(hit).pointerEvents : null });
    }
    return { clickable: items.length, ok: ok.length, blocked: bad.length, bad };
  }

  function box(id) {
    const el = document.getElementById(id);
    if (!el) return 'NO_EL';
    if (el.hidden) return 'HIDDEN';
    const r = el.getBoundingClientRect();
    return {
      rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
      inViewport: r.top >= -1 && r.left >= -1 && r.bottom <= innerHeight + 2 && r.right <= innerWidth + 2,
      pos: getComputedStyle(el).position
    };
  }

  const out = {};
  out.main = { scan: scan(document) };

  document.getElementById('btn-sort').click();
  await sleep(320);
  out.sortMenu = { box: box('sort-menu'), scan: scan(document.getElementById('sort-menu')) };
  document.getElementById('btn-sort').click();
  await sleep(200);

  document.getElementById('btn-settings').click();
  await sleep(420);
  out.settings = { box: box('settings-modal'), scan: scan(document.getElementById('settings-modal')) };
  document.getElementById('settings-modal').hidden = true;
  await sleep(200);

  document.getElementById('btn-queue').click();
  await sleep(450);
  out.queuePanel = { box: box('queue-panel'), scan: scan(document.getElementById('queue-panel')) };
  document.getElementById('btn-queue').click();
  await sleep(350);

  document.getElementById('btn-lyrics').click();
  await sleep(500);
  out.lyricsPanel = { box: box('lyrics-panel'), scan: scan(document.getElementById('lyrics-panel')) };
  out.lyricsPanelCloseState = (document.getElementById('lyrics-panel') || {}).hidden;
  document.getElementById('btn-lyrics-close').click();
  await sleep(300);

  return JSON.stringify({ viewport: [innerWidth, innerHeight], ...out }, null, 1);
})()
