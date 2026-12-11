const { open } = require('./cdp-lite');
const { execFileSync } = require('child_process');
const ADB='E:\\AI相关\\工具\\android-sdk\\platform-tools\\adb.exe', S='655423b6';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function pt(cdp,sel,idx,ms){const r=await cdp.eval(`(()=>{const e=document.querySelectorAll(${JSON.stringify(sel)})[${idx}];if(!e)return{err:'nf'};const b=e.getBoundingClientRect();if(!b.width)return{err:'zero'};return{x:b.x+b.width/2,y:b.y+b.height/2,dpr:devicePixelRatio};})()`);
 if(!r||r.err)return console.log('SKIP '+sel+' '+JSON.stringify(r));
 const px=Math.round(r.x*r.dpr),py=Math.round(r.y*r.dpr);
 if(ms) execFileSync(ADB,['-s',S,'shell','input','swipe',String(px),String(py),String(px),String(py),String(ms)]);
 else execFileSync(ADB,['-s',S,'shell','input','tap',String(px),String(py)]);
}
const toastNow=(cdp)=>cdp.eval(`(()=>{const t=document.getElementById('toast'); return t?{hidden:t.hidden, txt:(t.textContent||'').trim().slice(0,60), cls:t.className}:null;})()`);
function shot(n){require('fs').writeFileSync(__dirname+'/mobile/'+n+'.png',execFileSync(ADB,['-s',S,'exec-out','screencap','-p'],{maxBuffer:1<<26}));console.log('SHOT '+n);}
(async()=>{
 const cdp=await open(); await cdp.send('Page.enable');
 // 一键获取封面和歌词
 await pt(cdp,'#track-list .track-row',3,700); await sleep(1100);
 await pt(cdp,'#mb-row-sheet .mb-rs-row',2); await sleep(2500);
 console.log('FETCH-ALL toast='+JSON.stringify(await toastNow(cdp)));
 console.log('LYRICS-PANEL '+JSON.stringify(await cdp.eval(`(()=>{const p=document.getElementById('lyrics-panel'); if(!p) return 'none'; const cs=getComputedStyle(p); const b=p.getBoundingClientRect(); return {hidden:p.hidden,disp:cs.display,rect:[Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]};})()`)));
 shot('229-一键获取封面和歌词');
 await pt(cdp,'#btn-lyrics-close'); await sleep(600);
 await pt(cdp,'.modal:not([hidden]) .modal-close'); await sleep(600);
 // 清除海报歌词并重新获取
 await pt(cdp,'#track-list .track-row',3,700); await sleep(1100);
 await pt(cdp,'#mb-row-sheet .mb-rs-row',3); await sleep(1500);
 console.log('CLEAR-REFETCH toast='+JSON.stringify(await toastNow(cdp)));
 shot('230-清除缓存重取');
 await sleep(2500); await pt(cdp,'#btn-lyrics-close'); await sleep(600);
 await pt(cdp,'.modal:not([hidden]) .modal-close'); await sleep(600);
 // 转 MP3
 await pt(cdp,'#track-list .track-row',3,700); await sleep(1100);
 await pt(cdp,'#mb-row-sheet .mb-rs-row',5); await sleep(2000);
 console.log('CONVERT toast='+JSON.stringify(await toastNow(cdp)));
 console.log('MODAL '+JSON.stringify(await cdp.eval(`(()=>{const m=document.querySelector('.modal:not([hidden])'); if(!m) return 'none'; return (m.querySelector('.modal-head')||{}).textContent?.trim().slice(0,16);})()`)));
 shot('231-转MP3');
 process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1);});
