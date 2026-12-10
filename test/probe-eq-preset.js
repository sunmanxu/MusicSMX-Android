// 1.0.35 验证：切预设是否真的改变频响（flat vs bass，比较 25~90Hz 与 700~1500Hz 的平均频谱能量）
(async () => {
  const sel = document.querySelector('#eq-preset');
  if (!sel) return JSON.stringify({ err: 'no preset select' });
  let an = window.__eqAn;
  if (!an) {
    an = eq.ctx.createAnalyser();
    an.fftSize = 2048;
    eq.filters[eq.filters.length - 1].connect(an);
    window.__eqAn = an;
  }
  const fd = new Uint8Array(an.frequencyBinCount);
  const binOf = (f) => Math.round(f * an.fftSize / eq.ctx.sampleRate);
  async function measure() {
    let b = 0, m = 0;
    for (let i = 0; i < 8; i++) {
      await new Promise(r => setTimeout(r, 90));
      an.getByteFrequencyData(fd);
      let sb = 0, nb = 0, sm = 0, nm = 0;
      for (let k = binOf(25); k <= binOf(90); k++) { sb += fd[k]; nb++; }
      for (let k = binOf(700); k <= binOf(1500); k++) { sm += fd[k]; nm++; }
      b += sb / nb; m += sm / nm;
    }
    return { bass: +(b / 8).toFixed(1), mid: +(m / 8).toFixed(1) };
  }
  sel.value = 'flat'; sel.dispatchEvent(new Event('change'));
  await new Promise(r => setTimeout(r, 700));
  const flat = await measure();
  sel.value = 'bass'; sel.dispatchEvent(new Event('change'));
  await new Promise(r => setTimeout(r, 700));
  const bass = await measure();
  const out = {
    preset: eq.preset, gains: eq.gains,
    flat, bass,
    bassDelta: +(bass.bass - flat.bass).toFixed(1),
    midDelta: +(bass.mid - flat.mid).toFixed(1)
  };
  sel.value = 'flat'; sel.dispatchEvent(new Event('change'));
  return JSON.stringify(out);
})()
