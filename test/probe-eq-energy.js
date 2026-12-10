// 1.0.35 关键验证：crossOrigin=anonymous 生效后，EQ 接进 Web Audio 是否还有真实音频输出
// 期望：peak > 0.02 且 rms > 0.005；若仍是 peak:0 说明仍被 CORS 静音
(async () => {
  ensureEqOn();
  await new Promise(r => setTimeout(r, 500));
  if (!eq || !eq.filters || !eq.filters.length) return JSON.stringify({ err: 'no filters' });
  const tail = eq.filters[eq.filters.length - 1];
  const an = eq.ctx.createAnalyser();
  an.fftSize = 2048;
  tail.connect(an);
  const buf = new Uint8Array(an.fftSize);
  let peak = 0, rms = 0;
  for (let i = 0; i < 24; i++) {
    await new Promise(r => setTimeout(r, 60));
    an.getByteTimeDomainData(buf);
    let s = 0;
    for (let k = 0; k < buf.length; k++) {
      const x = (buf[k] - 128) / 128;
      s += x * x;
      const a = Math.abs(x);
      if (a > peak) peak = a;
    }
    rms = Math.sqrt(s / buf.length);
  }
  window.__eqAn = an; window.__eqBuf = buf;
  return JSON.stringify({
    ctx: eq.ctx.state, on: eq.on, chain: eq.chainOn,
    paused: audio.paused, t: +audio.currentTime.toFixed(1), vol: audio.volume,
    co: audio.crossOrigin, peak: +peak.toFixed(3), rms: +rms.toFixed(4)
  });
})()
