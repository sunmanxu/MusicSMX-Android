// 全量界面体检：越界 / 遮挡 / 过小热区 / 弹窗互斥
const CDP = require('./cdp-lite.js');

const SCAN = `(() => {
  const W = innerWidth, H = innerHeight;
  const bad = [], small = [], cover = [];
  const shown = (el) => {
    const st = getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden' || +st.opacity === 0) return false;
    const b = el.getBoundingClientRect();
    return b.width > 1 && b.height > 1;
  };
  const nodes = document.querySelectorAll('button, input, a, [role="button"]');
  nodes.forEach((el) => {
    if (!shown(el)) return;
    const b = el.getBoundingClientRect();
    if (b.bottom < 0 || b.top > H || b.right < 0 || b.left > W) return;
    const id = el.id ? '#' + el.id : (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/).join('.') : el.tagName);
    if (b.left < -0.6 || b.top < -0.6 || b.right > W + 0.6 || b.bottom > H + 0.6) {
      bad.push({ e: id, r: [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)] });
    }
    if (b.width < 28 || b.height < 28) {
      small.push({ e: id, r: [Math.round(b.width), Math.round(b.height)] });
    }
    // 遮挡：中心点命中不到自己
    const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    if (cx > 0 && cx < W && cy > 0 && cy < H) {
      const hit = document.elementFromPoint(cx, cy);
      if (hit && hit !== el && !el.contains(hit) && !hit.contains(el)) {
        cover.push({ e: id, by: hit.id ? '#' + hit.id : (hit.className && typeof hit.className === 'string' ? '.' + hit.className.trim().split(/\\s+/)[0] : hit.tagName) });
      }
    }
  });
  // 浮层
  const openLayers = [];
  ['.modal', '#settings-modal', '.queue-panel', '#sort-menu', '#context-menu', '#online-track-menu',
   '#lyrics-source-menu', '#audio-device-menu', '#radio-context-menu', '#recycle-context-menu',
   '#import-history-submenu', '#search-panel', '#mb-confirm'].forEach((s) => {
    document.querySelectorAll(s).forEach((el) => { if (shown(el)) openLayers.push(s); });
  });
  return JSON.stringify({
    view: [W, H], scrollW: document.documentElement.scrollWidth,
    outOfBounds: bad, tooSmall: small.slice(0, 12), smallCount: small.length,
    covered: cover.slice(0, 12), coveredCount: cover.length,
    openLayers: [...new Set(openLayers)],
  }, null, 1);
})()`;

(async () => {
  const c = await CDP.open();
  const r = await c.eval(SCAN);
  console.log(r);
  await c.close();
})();
