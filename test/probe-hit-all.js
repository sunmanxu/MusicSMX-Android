(() => {
  // 全量「按钮能不能被点到」自检：对每个可见可交互元素取中心点做 elementFromPoint，
  // 命中的元素必须是自己或自己的后代，否则说明被别的浮层盖住了（1.0.31 的 pf-top 就是这么抓到的）。
  const SEL = 'button, a[href], input, select, textarea, [role="button"], [tabindex]:not([tabindex="-1"])';
  const all = [...document.querySelectorAll(SEL)];
  const bad = [], okList = [];
  const seen = new Set();

  function describe(el) {
    const id = el.id ? '#' + el.id : '';
    const cls = (typeof el.className === 'string' && el.className)
      ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    return el.tagName.toLowerCase() + id + cls;
  }

  for (const el of all) {
    if (seen.has(el)) continue;
    seen.add(el);
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;                 // 不可见 / 没尺寸
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue; // 完全在视口外
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) < 0.05) continue;
    if (el.disabled) continue;

    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const hit = document.elementFromPoint(x, y);
    if (!hit) { bad.push({ el: describe(el), why: 'elementFromPoint=null' }); continue; }
    const selfHit = hit === el || el.contains(hit);
    if (selfHit) { okList.push(describe(el)); continue; }

    // 被别的元素挡住：把挡住它的那条链记下来，便于判断是谁的问题
    bad.push({
      el: describe(el),
      why: '被遮挡',
      coveredBy: describe(hit),
      coveredByPE: getComputedStyle(hit).pointerEvents,
      rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]
    });
  }

  return JSON.stringify({
    viewport: [innerWidth, innerHeight],
    total: all.length,
    clickable: okList.length,
    blocked: bad.length,
    blockedList: bad,
    context: {
      pfOpen: document.getElementById('player-full').className,
      drawer: (document.getElementById('playlist-drawer') || {}).className,
      lyricsPanel: (document.getElementById('lyrics-panel') || {}).hidden
    }
  }, null, 1);
})()
