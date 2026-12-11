// 长按歌曲行 → 歌曲操作面板实测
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
    const b=e.getBoundingClientRect(); if(!b.width||!b.height) return {err:'zero'};
    return {x:b.x+b.width/2,y:b.y+b.height/2,dpr:devicePixelRatio};})()`);
  if (!r || r.err) { console.log('SKIP ' + sel + ' ' + JSON.stringify(r)); return false; }
  execFileSync(ADB, ['-s', SERIAL, 'shell', 'input', 'tap', String(Math.round(r.x * r.dpr)), String(Math.round(r.y * r.dpr))]);
  return true;
}
async function longPress(cdp, sel, idx, ms) {
  const r = await cdp.eval(`(()=>{const es=document.querySelectorAll(${JSON.stringify(sel)});
    const e=es[${idx}]; if(!e) return {err:'nf'};
    const b=e.getBoundingClientRect(); if(!b.width||!b.height) return {err:'zero'};
    return {x:b.x+b.width/2,y:b.y+b.height/2,dpr:devicePixelRatio};})()`);
  if (!r || r.err) { console.log('LP-SKIP ' + sel + ' ' + JSON.stringify(r)); return false; }
  const px = Math.round(r.x * r.dpr), py = Math.round(r.y * r.dpr);
  execFileSync(ADB, ['-s', SERIAL, 'shell', 'input', 'swipe', String(px), String(py), String(px), String(py), String(ms || 700)]);
  console.log('LP ' + sel + '[' + idx + '] -> ' + px + ',' + py);
  return true;
}
function shot(name) {
  fs.writeFileSync(__dirname + '/mobile/' + name + '.png',
    execFileSync(ADB, ['-s', SERIAL, 'exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 }));
  console.log('SHOT ' + name);
}
const probeSheet = (cdp) => cdp.eval(`(()=>{const s=document.getElementById('mb-row-sheet'); if(!s) return 'missing';
  const b=s.getBoundingClientRect();
  const rows=[...s.querySelectorAll('.mb-rs-row')].map(r=>{const rb=r.getBoundingClientRect();
    return [(r.textContent||'').trim().slice(0,14), Math.round(rb.height)];});
  return {rect:[Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)],
          fits: b.x>=-0.5 && b.right<=innerWidth+0.5 && b.y>=-0.5 && b.bottom<=innerHeight+0.5,
          title:(s.querySelector('.mb-rs-title')||{}).textContent, rows, vh:innerHeight};})()`);

(async () => {
  const cdp = await open();
  await cdp.send('Page.enable');

  // ① 长按第 3 行
  await longPress(cdp, '#track-list .track-row', 3, 700);
  await sleep(1200);
  console.log('SHEET ' + JSON.stringify(await probeSheet(cdp)));
  shot('224-长按歌曲-操作面板');

  // ② 修改歌曲信息
  await tap(cdp, '#mb-row-sheet .mb-rs-row', 1);
  await sleep(1000);
  console.log('EDIT-MODAL ' + JSON.stringify(await cdp.eval(`(()=>{const m=document.querySelector('.modal:not([hidden])'); if(!m) return 'none';
    const b=m.querySelector('.modal-box')?m.querySelector('.modal-box').getBoundingClientRect():m.getBoundingClientRect();
    return {cls:m.className, rect:[Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)], head:(m.querySelector('.modal-head')||{}).textContent?.trim().slice(0,16)};})()`)));
  shot('225-修改歌曲信息');
  await tap(cdp, '.modal:not([hidden]) .modal-close');
  await sleep(700);

  // ③ 手动导入歌词
  await longPress(cdp, '#track-list .track-row', 3, 700);
  await sleep(1200);
  await tap(cdp, '#mb-row-sheet .mb-rs-row', 4);
  await sleep(1000);
  console.log('LYRICS-MODAL ' + JSON.stringify(await cdp.eval(`(()=>{const m=document.querySelector('.modal:not([hidden])'); if(!m) return 'none';
    const b=m.querySelector('.modal-box')?m.querySelector('.modal-box').getBoundingClientRect():m.getBoundingClientRect();
    return {cls:m.className, rect:[Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)], head:(m.querySelector('.modal-head')||{}).textContent?.trim().slice(0,16)};})()`)));
  shot('226-手动导入歌词');
  await tap(cdp, '.modal:not([hidden]) .modal-close');
  await sleep(700);

  // ④ 添加到歌单 → 应弹 app.js 的歌单菜单
  await longPress(cdp, '#track-list .track-row', 3, 700);
  await sleep(1200);
  await tap(cdp, '#mb-row-sheet .mb-rs-row', 0);
  await sleep(900);
  console.log('PL-MENU ' + JSON.stringify(await cdp.eval(`(()=>{const m=document.querySelector('.playlist-menu'); if(!m) return 'missing';
    const b=m.getBoundingClientRect();
    return {rect:[Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)], items:[...m.querySelectorAll('.ctx-item')].map(i=>(i.textContent||'').trim().slice(0,10))};})()`)));
  shot('227-添加到歌单');
  await tap(cdp, '#search');
  await sleep(500);

  // ⑤ 删除歌曲 → 删除弹窗（只看，不真删）
  await longPress(cdp, '#track-list .track-row', 3, 700);
  await sleep(1200);
  await tap(cdp, '#mb-row-sheet .mb-rs-row', 6);
  await sleep(1000);
  console.log('DEL-MODAL ' + JSON.stringify(await cdp.eval(`(()=>{const m=document.querySelector('.modal:not([hidden])'); if(!m) return 'none';
    const b=m.querySelector('.modal-box')?m.querySelector('.modal-box').getBoundingClientRect():m.getBoundingClientRect();
    return {cls:m.className, rect:[Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)], head:(m.querySelector('.modal-head')||{}).textContent?.trim().slice(0,16)};})()`)));
  shot('228-删除歌曲弹窗');
  await tap(cdp, '.modal:not([hidden]) [data-close], .modal:not([hidden]) .modal-close');
  await sleep(700);
  console.log('AFTER-ALL ' + JSON.stringify(await cdp.eval(`(()=>({sheet: !!document.getElementById('mb-row-sheet'), ctxHidden: document.getElementById('context-menu').hidden, selIdx: (window.S&&S.selectedIdx), tracks:(window.S&&S.tracks.length)}))()`)));
  process.exit(0);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
