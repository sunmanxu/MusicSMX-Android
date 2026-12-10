// 1.0.34 验证：海报页封面出图耗时
(() => {
  const coverEl = document.getElementById('pf-cover');
  const img = coverEl ? coverEl.querySelector('img') : null;
  const cur = S.current >= 0 ? S.tracks[S.current] : null;
  const pfOpen = !!(window.pf && window.pf.open);
  return JSON.stringify({
    ms: Math.round(performance.now() - (window.__t0 || performance.now())),
    pfOpen: pfOpen,
    hasImg: !!img,
    srcHead: img ? String(img.src).slice(0, 28) : null,
    naturalW: img ? img.naturalWidth : 0,
    track: cur ? (cur.title + ' / ' + (cur.artist || '')) : null,
    coverField: !!(cur && cur.cover),
  });
})()
