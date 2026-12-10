// 1.0.34 验证：选一首已经有本地封面文件的歌，播放并打开海报页，看封面是不是秒出
(() => {
  function keyOf(a, t) {
    const s = String(a || '') + ' - ' + String(t || '');
    return s.toLowerCase().replace(/[\\/:*?"<>|]/g, '_').trim();
  }
  let idx = -1;
  for (let i = 0; i < S.tracks.length; i++) {
    const t = S.tracks[i];
    if (!t || !t.path || t.isPlaceholder || !t.title) continue;
    if (S.localCoverFiles.has(keyOf(t.artist, t.title))) { idx = i; break; }
  }
  if (idx < 0) return 'no cached track found';
  const t = S.tracks[idx];
  window.__t0 = performance.now();
  playAt(idx, 0);
  try { openPlayerFull(); } catch (e) {}
  return JSON.stringify({ idx: idx, title: t.title, artist: t.artist });
})()
