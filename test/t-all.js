// 顶栏所有键 + 二级菜单逐项体检（手机版）
'use strict';
const { execFileSync } = require('child_process');
const fs = require('fs');
const { open } = require('./cdp-lite');
const ADB = process.env.ADB || 'E:\\AI相关\\工具\\android-sdk\\platform-tools\\adb.exe';
const SERIAL = process.env.SERIAL || '655423b6';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function tap(cdp, sel, idx = 0) {
  const r = await cdp.eval(`(()=>{const es=document.querySelectorAll(${JSON.stringify(sel)});
    const e=es[${idx}]; if(!e) return {err:'nf', n:es.length};
    const b=e.getBoundingClientRect();
    if (!b.width || !b.height) return {err:'zero', n:es.length};
    return {x:b.x+b.width/2, y:b.y+b.height/2, dpr:devicePixelRatio, n:es.length};})()`);
  if (!r || r.err) return console.log('TAP-SKIP ' + sel + ' ' + JSON.stringify(r));
  execFileSync(ADB, ['-s', SERIAL, 'shell', 'input', 'tap', String(Math.round(r.x * r.dpr)), String(Math.round(r.y * r.dpr))]);
  console.log('TAP ' + sel + '[' + idx + ']');
}

async function shot(name) {
  const png = execFileSync(ADB, ['-s', SERIAL, 'exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 });
  fs.writeFileSync(__dirname + '/mobile/' + name + '.png', png);
  console.log('SHOT ' + name);
}

async function geoms(cdp, ids) {
  return cdp.eval(`(()=>{const out={};
    ${JSON.stringify(ids)}.forEach(function(id){const e=document.getElementById(id); if(!e) {out[id]='missing'; return;}
      const b=e.getBoundingClientRect(), cs=getComputedStyle(e);
      const shown = !e.hidden && cs.display!=='none' && b.width>0;
      out[id]={shown:shown, rect:[Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)],
               fits: b.x>=-0.5 && b.right<=innerWidth+0.5 && b.y>=-0.5 && b.bottom<=innerHeight+0.5};});
    out._vw=innerWidth; out._vh=innerHeight; return out;})()`);
}

(async () => {
  const cdp = await open();
  await cdp.send('Page.enable');
  // 清场：把所有浮层关掉
  await cdp.eval(`(()=>{['sort-menu','batch-menu','theme-popover','settings-modal','mb-pl-sheet','import-history-submenu']
      .forEach(id=>{const e=document.getElementById(id); if(e) e.hidden=true;});
    document.querySelectorAll('.modal').forEach(m=>{ if(!m.hidden) m.hidden=true; });
    return 1;})()`);
  await sleep(400);

  const report = {};

  // ① 工具菜单（加号外观）
  await tap(cdp, '#btn-batch');
  await sleep(700);
  report.batchMenu = await geoms(cdp, ['batch-menu']);
  report.batchItems = await cdp.eval(`[...document.querySelectorAll('#batch-menu .batch-item')].map(e=>{const b=e.getBoundingClientRect();return [(e.textContent||'').trim().slice(0,8),[Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]];})`);
  await shot('216-工具菜单');
  await tap(cdp, '#btn-batch');
  await sleep(500);

  // ② 排序菜单
  await tap(cdp, '#btn-sort');
  await sleep(700);
  report.sortMenu = await geoms(cdp, ['sort-menu']);
  await shot('217-排序菜单');
  await tap(cdp, '#btn-sort');
  await sleep(500);

  // ③ 主题
  await tap(cdp, '#btn-theme');
  await sleep(700);
  report.theme = await geoms(cdp, ['theme-popover']);
  await shot('218-主题');
  await tap(cdp, '#btn-theme');
  await sleep(500);

  // ④ 设置
  await tap(cdp, '#btn-settings');
  await sleep(900);
  report.settings = await geoms(cdp, ['settings-modal']);
  await shot('219-设置');
  await tap(cdp, '#settings-modal .modal-close');
  await sleep(600);

  // ⑤ 歌单面板
  await tap(cdp, '#mb-pl-btn');
  await sleep(800);
  report.plSheet = await geoms(cdp, ['mb-pl-sheet']);
  await shot('220-歌单面板');
  await tap(cdp, '#mb-pl-sheet .mb-pl-x, #mb-pl-sheet .mb-pl-close');
  await sleep(600);
  report.afterClose = await geoms(cdp, ['mb-pl-sheet']);

  console.log(JSON.stringify(report, null, 1));
  process.exit(0);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
