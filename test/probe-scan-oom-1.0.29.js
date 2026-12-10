// 1.0.29 OOM 修复验证：全量 scan（mb.scan 直接返回 tracks 数组，不是 {tracks}）
(async () => {
  const t0 = Date.now();
  const root = S.tracks[0] && S.tracks[0].root ? S.tracks[0].root : null;
  if (!root) return JSON.stringify({ ok: false, why: 'no root' });

  const before = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1;
  let arr = null, err = null;
  try {
    arr = await mb.scan([root], true);
  } catch (e) {
    err = String((e && e.message) || e);
  }
  const after = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1;
  const tr = Array.isArray(arr) ? arr : [];
  let bytes = 0;
  try { bytes = tr.length ? JSON.stringify(tr).length : 0; } catch (e) { bytes = -1; }

  return JSON.stringify({
    ok: !err,
    err: err,
    ms: Date.now() - t0,
    count: tr.length,
    withCoverField: tr.filter(t => t.cover !== undefined && t.cover !== null).length,
    payloadKB: Math.round(bytes / 1024),
    heapBeforeMB: before,
    heapAfterMB: after,
    sample: tr[0] ? { title: tr[0].title, artist: tr[0].artist, album: tr[0].album, cover: tr[0].cover } : null,
  }, null, 1);
})()
