// 1.0.35 验证：均衡器接进音频链之后，是否还有实际音频输出（在链尾挂 analyser 测能量）
(() => {
  if (!eq || !eq.ctx || !eq.filters || !eq.filters.length) return 'eq chain not built';
  const an = eq.ctx.createAnalyser();
  an.fftSize = 2048;
  eq.filters[eq.filters.length - 1].connect(an);   // 旁路，不影响 destination
  window.__eqAn = an;
  window.__eqBuf = new Uint8Array(an.fftSize);
  return JSON.stringify({ ctx: eq.ctx.state, chain: eq.chainOn, on: eq.on });
})()
