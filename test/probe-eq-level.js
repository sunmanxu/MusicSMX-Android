// 1.0.35 验证：读 analyser 的能量（peak / rms），判断均衡器开着的状态下到底有没有声音输出
(() => {
  const an = window.__eqAn;
  if (!an) return 'no analyser';
  const buf = window.__eqBuf || new Uint8Array(an.fftSize);
  an.getByteTimeDomainData(buf);
  let peak = 0, sum = 0;
  for (let i = 0; i < buf.length; i++) {
    const v = (buf[i] - 128) / 128;
    peak = Math.max(peak, Math.abs(v));
    sum += v * v;
  }
  return JSON.stringify({
    peak: Number(peak.toFixed(4)),
    rms: Number(Math.sqrt(sum / buf.length).toFixed(4)),
    ctx: eq.ctx ? eq.ctx.state : null,
    on: eq.on,
    paused: audio.paused,
    vol: audio.volume,
    muted: audio.muted,
    t: Math.round(audio.currentTime),
  });
})()
