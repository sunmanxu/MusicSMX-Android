const { open } = require('./cdp-lite');
const { execFileSync } = require('child_process');
const ADB='E:\\AI相关\\工具\\android-sdk\\platform-tools\\adb.exe', S='655423b6';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function tap(cdp,sel,idx=0){const r=await cdp.eval(`(()=>{const e=document.querySelectorAll(${JSON.stringify(sel)})[${idx}];if(!e)return{err:'nf'};const b=e.getBoundingClientRect();if(!b.width)return{err:'zero'};return{x:b.x+b.width/2,y:b.y+b.height/2,dpr:devicePixelRatio};})()`);
 if(!r||r.err)return console.log('SKIP '+sel+' '+JSON.stringify(r));
 execFileSync(ADB,['-s',S,'shell','input','tap',String(Math.round(r.x*r.dpr)),String(Math.round(r.y*r.dpr))]);console.log('TAP '+sel);}
async function st(cdp,ids){return cdp.eval(`(()=>{const o={};${JSON.stringify(ids)}.forEach(id=>{const e=document.getElementById(id);if(!e){o[id]='missing';return;}const b=e.getBoundingClientRect();const cs=getComputedStyle(e);o[id]={shown:!e.hidden&&cs.display!=='none'&&b.width>0,rect:[Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)],fits:b.x>=-0.5&&b.right<=innerWidth+0.5&&b.y>=-0.5&&b.bottom<=innerHeight+0.5};});o._vw=innerWidth;o._vh=innerHeight;return o;})()`);}
function shot(n){require('fs').writeFileSync(__dirname+'/mobile/'+n+'.png',execFileSync(ADB,['-s',S,'exec-out','screencap','-p'],{maxBuffer:1<<26}));console.log('SHOT '+n);}
(async()=>{
 const cdp=await open(); await cdp.send('Page.enable');
 // 修复并缓存
 await tap(cdp,'#btn-batch'); await sleep(800);
 await tap(cdp,'#batch-menu .batch-item[data-action="auto-fix"]'); await sleep(1200);
 console.log('CONFIRM '+JSON.stringify(await st(cdp,['confirm-modal'])));
 console.log('FOOT '+JSON.stringify(await cdp.eval(`[...document.querySelectorAll('#confirm-modal .btn')].filter(b=>b.getBoundingClientRect().width>0).map(b=>{const r=b.getBoundingClientRect();return [(b.textContent||'').trim().slice(0,6),Math.round(r.width),Math.round(r.height),getComputedStyle(b).whiteSpace];})`)));
 shot('222-修复并缓存-确认框');
 await tap(cdp,'#confirm-cancel'); await sleep(900);
 console.log('AFTER-CANCEL '+JSON.stringify(await st(cdp,['confirm-modal'])));
 // 均衡器 开关
 await tap(cdp,'#btn-batch'); await sleep(800);
 await tap(cdp,'#batch-menu .batch-item[data-action="mb-eq"]'); await sleep(1400);
 console.log('EQ '+JSON.stringify(await st(cdp,['eq-modal'])));
 await tap(cdp,'#eq-modal .modal-box .modal-close, #eq-modal .modal-close'); await sleep(1200);
 console.log('EQ-AFTER '+JSON.stringify(await st(cdp,['eq-modal'])));
 process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1);});
