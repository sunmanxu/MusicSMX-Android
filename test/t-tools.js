// 工具菜单三个二级入口逐个实测：均衡器 / 修复并缓存确认框 / 添加音乐文件夹（SAF）
'use strict';
const { execFileSync } = require('child_process');
const fs = require('fs');
const { open } = require('./cdp-lite');
const ADB = process.env.ADB || 'E:\\AI相关\\工具\\android-sdk\\platform-tools\\adb.exe';
const SERIAL = process.env.SERIAL || '655423b6';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function tap(cdp, sel, idx = 0) {
  const r = await cdp.eval(`(()=>{const es=document.querySelectorAll(${JSON.stringify(sel)});
    const e=es[${idx}]; if(!e) return {err:'nf'};
    const b=e.getBoundingClientRect();
    if (!b.width||!b.height) return {err:'zero'};
    return {x:b.x+b.width/2,y:b.y+b.height/2,dpr:devicePixelRatio};})()`);
  if (!r || r.err) return console.log('TAP-SKIP ' + sel + ' ' + JSON.stringify(r));
  execFileSync(ADB, ['-s', SERIAL, 'shell', 'input', 'tap', String(Math.round(r.x * r.dpr)), String(Math.round(r.y * r.dpr))]);
  console.log('TAP ' + sel + '[' + idx + ']');
}
async function shot(name) {
  fs.writeFileSync(__dirname + '/mobile/' + name + '.png',
    execFileSync(ADB, ['-s', SERIAL, 'exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 }));
  console.log('SHOT ' + name);
}
const rectOf = (cdp, sel) => cdp.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) return 'missing';
  const b=e.getBoundingClientRect(), cs=getComputedStyle(e);
  return {shown: !e.hidden && cs.display!=='none' && b.width>0, rect:[Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)],
          fits: b.x>=-0.5 && b.right<=innerWidth+0.5 && b.y>=-0.5 && b.bottom<=innerHeight+0.5};})()`);

(async () => {
  const cdp = await open();
  await cdp.send('Page.enable');
  const out = {};

  // ① 均衡器
  await tap(cdp, '#btn-batch'); await sleep(600);
  await tap(cdp, '#batch-menu .batch-item[data-action="mb-eq"]'); await sleep(1200);
  out.eq = await rectOf(cdp, '#eq-modal');
  out.eqCanvas = await cdp.eval(`(()=>{const c=document.querySelector('#eq-modal canvas'); if(!c) return 'no canvas';
    try{const ctx=c.getContext('2d'); const d=ctx.getImageData(0,0,c.width,c.height).data; let n=0;
      for(let i=0;i<d.length;i+=4){ if(d[i+3]>10) n++; } return {w:c.width,h:c.height,painted:n};}catch(e){return 'err '+e.message;}})()`);
  await shot('221-均衡器');
  await tap(cdp, '#eq-modal .modal-close, #eq-modal [data-close]'); await sleep(700);
  out.eqAfter = await rectOf(cdp, '#eq-modal');

  // ② 修复并缓存 → 确认框
  await tap(cdp, '#btn-batch'); await sleep(600);
  await tap(cdp, '#batch-menu .batch-item[data-action="auto-fix"]'); await sleep(1000);
  out.confirm = await rectOf(cdp, '#confirm-modal');
  out.confirmBtns = await cdp.eval(`[...document.querySelectorAll('#confirm-modal .modal-foot .btn, #confirm-modal button')].filter(b=>b.getBoundingClientRect().width>0)
      .map(b=>{const r=b.getBoundingClientRect(); return [(b.textContent||'').trim().slice(0,6), Math.round(r.width), Math.round(r.height), getComputedStyle(b).whiteSpace];})`);
  await shot('222-修复并缓存-确认框');
  await tap(cdp, '#confirm-cancel, #confirm-modal .btn.ghost'); await sleep(700);
  out.confirmAfter = await rectOf(cdp, '#confirm-modal');

  // ③ 添加音乐文件夹 → 系统目录选择器
  await tap(cdp, '#btn-batch'); await sleep(600);
  await tap(cdp, '#batch-menu .batch-item[data-action="mb-add-folder"]'); await sleep(2200);
  out.focus = execFileSync(ADB, ['-s', SERIAL, 'shell', 'dumpsys', 'window'], { encoding: 'utf8' })
    .split(/\r?\n/).filter((l) => l.includes('mCurrentFocus')).slice(0, 1).join(' ');
  await shot('223-添加音乐文件夹-选择器');
  execFileSync(ADB, ['-s', SERIAL, 'shell', 'input', 'keyevent', '4']);
  await sleep(1200);
  execFileSync(ADB, ['-s', SERIAL, 'shell', 'am', 'start', '-n', 'cn.sunmanxu.musicsmx.phone/cn.sunmanxu.musicsmx.phone.MainActivity']);
  await sleep(1500);
  out.batchAfterAll = await rectOf(cdp, '#batch-menu');

  console.log(JSON.stringify(out, null, 1));
  process.exit(0);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
