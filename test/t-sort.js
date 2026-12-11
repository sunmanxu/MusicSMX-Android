// 排序菜单 / 二级面板实测：干净状态起步，逐步核对
'use strict';
const { execFileSync } = require('child_process');
const { open } = require('./cdp-lite');
const ADB = process.env.ADB || 'E:\\AI相关\\工具\\android-sdk\\platform-tools\\adb.exe';
const SERIAL = process.env.SERIAL || '655423b6';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function tap(cdp, sel, idx = 0) {
  const r = await cdp.eval(`(()=>{const es=document.querySelectorAll(${JSON.stringify(sel)});
    const e=es[${idx}]; if(!e) return {err:'nf', n:es.length};
    const b=e.getBoundingClientRect();
    return {x:b.x+b.width/2, y:b.y+b.height/2, w:b.width, h:b.height, dpr:devicePixelRatio, n:es.length};})()`);
  if (!r || r.err) throw new Error('tap target ' + sel + ' ' + JSON.stringify(r));
  const px = Math.round(r.x * r.dpr), py = Math.round(r.y * r.dpr);
  execFileSync(ADB, ['-s', SERIAL, 'shell', 'input', 'tap', String(px), String(py)]);
  console.log('TAP ' + sel + '[' + idx + '] ->' + px + ',' + py + ' (' + Math.round(r.w) + 'x' + Math.round(r.h) + ')');
}

(async () => {
  const cdp = await open();
  await cdp.send('Page.enable');
  await cdp.send('Page.reload', { ignoreCache: false });
  await sleep(3500);
  console.log('ready=' + (await cdp.eval("document.readyState")));

  const dump = async (tag) => {
    const s = await cdp.eval(`(()=>{const g=(id)=>{const e=document.getElementById(id);if(!e)return null;const b=e.getBoundingClientRect();const cs=getComputedStyle(e);return {hidden:e.hidden,disp:cs.display,rect:[Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]};};
      return {sort:g('sort-menu'), sub:g('import-history-submenu'), vw:innerWidth, vh:innerHeight};})()`);
    console.log(tag + ' ' + JSON.stringify(s));
    return s;
  };

  await dump('STATE0');
  // 1) 打开排序菜单
  await tap(cdp, '#btn-sort');
  await sleep(700);
  const s1 = await dump('AFTER-OPEN');
  if (!s1.sort || s1.sort.hidden) { console.log('FAIL 排序菜单没打开'); process.exit(1); }

  // 2) 点「导入本地歌单JSON」→ 二级面板应出现且不出屏
  await tap(cdp, '.sort-item', 8);
  await sleep(800);
  const s2 = await dump('AFTER-IMPORT-ITEM');
  if (!s2.sub || s2.sub.hidden) console.log('FAIL 二级面板没出现');
  else {
    const [x, y, w, h] = s2.sub.rect;
    const ok = x >= 0 && x + w <= s2.vw + 0.5 && y >= 0 && y + h <= s2.vh + 0.5;
    console.log((ok ? 'PASS' : 'FAIL') + ' 二级面板几何 ' + JSON.stringify(s2.sub.rect) + ' 视口 ' + s2.vw + 'x' + s2.vh);
  }
  execFileSync(ADB, ['-s', SERIAL, 'shell', 'screencap', '-p'], { maxBuffer: 1 << 26 });
  const png = execFileSync(ADB, ['-s', SERIAL, 'exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 });
  require('fs').writeFileSync(__dirname + '/mobile/212-导入JSON二级面板.png', png);
  console.log('SHOT 212-导入JSON二级面板.png');

  // 3) 点空白处收起
  await tap(cdp, '#search');
  await sleep(600);
  const s3 = await dump('AFTER-BLANK-TAP');
  if (s3.sub && s3.sub.hidden) console.log('PASS 点空白处二级面板已收起');
  else console.log('FAIL 空白处点击没收起二级面板');
  process.exit(0);
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
