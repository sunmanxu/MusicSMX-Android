// 1.0.35：验证「进沉浸」是不是渐变而不是一步跳（每 50ms 采一次封面宽 / 歌词高 / 顶栏透明度）
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  if (!pf.open) openPlayerFull();
  pfWake();                 // 完整回到普通态：去掉 idle + 退出 pf-immo + 重设 5s 计时
  await sleep(900);
  const ring = document.querySelector('.pf-cover-ring');
  const top = document.querySelector('.pf-top');
  const lyr = document.querySelector('.pf-lyrics-wrap');
  const snap = () => ({
    cover: Math.round(ring.getBoundingClientRect().width),
    lyr: Math.round(lyr.getBoundingClientRect().height),
    topOp: +(+getComputedStyle(top).opacity).toFixed(2)
  });
  const out = { before: snap(), seq: [] };
  pfSleep();
  for (let i = 0; i < 12; i++) {
    await sleep(50);
    out.seq.push(snap());
  }
  await sleep(500);
  out.settled = snap();
  return JSON.stringify(out);
})()
