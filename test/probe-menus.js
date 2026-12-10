(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rect = (id) => {
    const e = document.getElementById(id);
    if (!e) return 'NO_EL';
    const r = e.getBoundingClientRect();
    return {
      hidden: !!e.hidden,
      rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
      inViewport: r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1
    };
  };
  const out = {};
  document.getElementById('btn-queue').click();   // 先收掉抽屉
  await sleep(400);

  // 1) 排序菜单 → 点「导入本地歌单」拉出二级子菜单
  document.getElementById('btn-sort').click();
  await sleep(320);
  out.sortMenu = rect('sort-menu');
  const imp = document.getElementById('sort-import-qqmusic');
  if (imp) { imp.click(); await sleep(300); }
  out.importSubmenu = rect('import-history-submenu');
  document.getElementById('btn-sort').click();
  await sleep(250);

  // 2) 列表行右键 / 长按菜单
  const row = document.querySelector('.track-row');
  if (row) {
    const r = row.getBoundingClientRect();
    row.dispatchEvent(new MouseEvent('contextmenu', {
      bubbles: true, cancelable: true, clientX: r.left + 60, clientY: r.top + 10
    }));
    await sleep(320);
    out.contextMenu = rect('context-menu');
    const cm = document.getElementById('context-menu');
    out.contextMenuItems = cm ? [...cm.querySelectorAll('button, .ctx-item, [data-cmd]')].slice(0, 8).map(e => (e.textContent || '').trim().slice(0, 8)) : null;
    document.body.click();
    await sleep(250);
  }

  // 3) 工具菜单（批量）里是否还有子菜单
  document.getElementById('btn-batch').click();
  await sleep(300);
  out.batchMenu = rect('batch-menu');
  out.batchItems = (() => {
    const m = document.getElementById('batch-menu');
    return m ? [...m.querySelectorAll('button, .menu-item, .batch-item')].slice(0, 10).map(e => (e.textContent || '').trim().slice(0, 10)) : null;
  })();
  document.getElementById('btn-batch').click();
  await sleep(250);

  return JSON.stringify({ viewport: [innerWidth, innerHeight], ...out }, null, 1);
})()
