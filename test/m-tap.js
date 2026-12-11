// 手机实测：按 CSS 选择器点一下 / 长按（CSS px × dpr → 物理像素 → adb input）
// 用法：node m-tap.js '<selector>' [序号=0] [--long 毫秒]
'use strict';
const { execFileSync } = require('child_process');
const { open } = require('./cdp-lite');

const ADB = process.env.ADB || 'E:\\AI相关\\工具\\android-sdk\\platform-tools\\adb.exe';
const SERIAL = process.env.SERIAL || '655423b6';

async function main() {
  const sel = process.argv[2];
  const idx = Number(process.argv[3] || 0);
  const iLong = process.argv.indexOf('--long');
  const longMs = iLong > 0 ? Number(process.argv[iLong + 1] || 600) : 0;
  if (!sel) throw new Error('缺选择器');

  const cdp = await open();
  const r = await cdp.eval(`(()=>{const es=document.querySelectorAll(${JSON.stringify(sel)});
    const e=es[${idx}]; if(!e) return {err:'not found', n:es.length};
    const b=e.getBoundingClientRect();
    return {x:b.x+b.width/2, y:b.y+b.height/2, w:b.width, h:b.height, dpr:devicePixelRatio, n:es.length};})()`);
  if (!r || r.err) { console.log('ERR ' + JSON.stringify(r)); process.exit(1); }
  const px = Math.round(r.x * r.dpr), py = Math.round(r.y * r.dpr);
  if (longMs) {
    execFileSync(ADB, ['-s', SERIAL, 'shell', 'input', 'swipe', String(px), String(py), String(px), String(py), String(longMs)]);
  } else {
    execFileSync(ADB, ['-s', SERIAL, 'shell', 'input', 'tap', String(px), String(py)]);
  }
  console.log(JSON.stringify({ sel, idx, tap: [px, py], rect: [Math.round(r.x - r.w / 2), Math.round(r.y - r.h / 2), Math.round(r.w), Math.round(r.h)], dpr: r.dpr, count: r.n }));
  process.exit(0);
}
main().catch((e) => { console.error('ERR', e.message); process.exit(1); });
