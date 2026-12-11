// 手机实测：用 CDP 截 WebView 画面（不含系统状态栏/通知横幅）
// 用法：node m-shot.js <名字>   → test/mobile/<名字>.png
'use strict';
const fs = require('fs');
const path = require('path');
const { open } = require('./cdp-lite');

function withTimeout(p, ms, tag) {
  return Promise.race([p, new Promise((res) => setTimeout(() => res({ timeout: tag }), ms))]);
}

async function main() {
  const name = process.argv[2] || 'shot';
  const cdp = await open();
  await cdp.send('Page.enable');
  let r = await withTimeout(cdp.shot({ format: 'png', fromSurface: true }), 8000, 'shot1');
  if (!r || !r.result) {
    r = await withTimeout(cdp.shot({ format: 'jpeg', quality: 92 }), 8000, 'shot2');
  }
  if (!r || !r.result || !r.result.data) {
    console.log('ERR ' + JSON.stringify(r).slice(0, 200));
    process.exit(1);
  }
  const ext = r.result.data.length && process.argv[3] === 'jpg' ? 'jpg' : 'png';
  const dir = path.join(__dirname, 'mobile');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, name + '.' + ext);
  fs.writeFileSync(file, Buffer.from(r.result.data, 'base64'));
  console.log(JSON.stringify({ file, bytes: fs.statSync(file).size }));
  process.exit(0);
}
main().catch((e) => { console.error('ERR', e.message); process.exit(1); });
