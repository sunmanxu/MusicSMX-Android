// 手机实测：把当前界面的关键几何量出来（rect / 字号 / 越界 / 中心点命中）
// 用法：
//   node m-measure.js                        # 默认对整页做越界 + 小热区扫描
//   node m-measure.js '#topbar,.ctl#btn-sort'  # 只量指定选择器
// 环境变量：SCENE=名字 会把结果同时写到 test/mobile/<名字>.json
'use strict';
const fs = require('fs');
const path = require('path');
const { open } = require('./cdp-lite');

function collect(selectors) {
  const sel = JSON.stringify(selectors);
  return `(()=>{
    const VW=innerWidth, VH=innerHeight;
    const vv=window.visualViewport||{};
    const out={ viewport:{ w:VW, h:VH, dpr:devicePixelRatio, sw:screen.width, sh:screen.height,
                          vvW:vv.width, vvH:vv.height, vvTop:vv.offsetTop, vvScale:vv.scale,
                          orient:screen.orientation&&screen.orientation.type,
                          docScrollW:document.documentElement.scrollWidth,
                          bodyScrollW:document.body.scrollWidth },
                items:[], overflow:[], small:[] };

    function info(e){
      const b=e.getBoundingClientRect();
      const cs=getComputedStyle(e);
      const cx=b.x+b.width/2, cy=b.y+b.height/2;
      let hit=null;
      if(b.width>0&&b.height>0){
        const t=document.elementFromPoint(Math.min(Math.max(cx,0),VW-1),Math.min(Math.max(cy,0),VH-1));
        hit = t ? (e===t || e.contains(t) ? 'self' : (t.id?'#'+t.id:(t.className&&String(t.className).split(' ')[0])||t.tagName)) : 'null';
      }
      return { r:[+b.x.toFixed(1),+b.y.toFixed(1),+b.width.toFixed(1),+b.height.toFixed(1)],
               right:+(b.x+b.width).toFixed(1), bottom:+(b.y+b.height).toFixed(1),
               fs:cs.fontSize, lh:cs.lineHeight, pos:cs.position, hit: hitsVisible(e,b)?hit:'skip:invisible' };
    }
    function hitsVisible(e,b){ const cs=getComputedStyle(e); return b.width>0&&b.height>0&&cs.visibility!=='hidden'&&cs.display!=='none'&&+cs.opacity>0.02; }

    (${sel}).forEach(s=>{ document.querySelectorAll(s).forEach((e,i)=>{ out.items.push(Object.assign({q:s, i:i}, info(e))); }); });

    // 越界扫描：只会报「真的伸出视口」的可见元素
    const seen=new Set();
    document.querySelectorAll('body *').forEach(e=>{
      const b=e.getBoundingClientRect();
      const cs=getComputedStyle(e);
      if(!(b.width>0&&b.height>0)||cs.visibility==='hidden'||cs.display==='none') return;
      if(e.closest('#pf-ambient,#poster-bg,#pf-bg-a,#pf-bg-b')) return;
      const over=[];
      if(b.right>VW+0.5) over.push('right+'+(b.right-VW).toFixed(1));
      if(b.left<-0.5) over.push('left'+(b.left).toFixed(1));
      if(b.bottom>VH+0.5) over.push('bottom+'+(b.bottom-VH).toFixed(1));
      if(b.top<-0.5) over.push('top'+(b.top).toFixed(1));
      if(!over.length) return;
      const tag=(e.id?'#'+e.id:'')+'.'+String(e.className||e.tagName).split(' ').slice(0,2).join('.');
      if(seen.has(tag)) return; seen.add(tag);
      out.overflow.push({ el:tag, r:[+b.x.toFixed(1),+b.y.toFixed(1),+b.width.toFixed(1),+b.height.toFixed(1)], over:over.join(',') });
    });

    // 小热区扫描：可点元素（按钮/带 role/带 data-*/ctl 类）宽度或高度 < 40
    const seen2=new Set();
    document.querySelectorAll('button,[role=button],.ctl,.float-btn,.seek,.icon-btn,[data-close]').forEach(e=>{
      const b=e.getBoundingClientRect();
      const cs=getComputedStyle(e);
      if(!(b.width>0&&b.height>0)||cs.visibility==='hidden'||cs.display==='none') return;
      if(e.offsetParent===null) return;
      if(b.width>=40&&b.height>=40) return;
      const tag=(e.id?'#'+e.id:'')+'.'+String(e.className||e.tagName).split(' ').slice(0,2).join('.');
      if(seen2.has(tag)) return; seen2.add(tag);
      out.small.push({ el:tag, w:+b.width.toFixed(1), h:+b.height.toFixed(1), r:[+b.x.toFixed(1),+b.y.toFixed(1),+b.width.toFixed(1),+b.height.toFixed(1)] });
    });
    return out;
  })()`;
}

async function main() {
  const argSelectors = process.argv[2];
  const scene = process.env.SCENE || '';
  const selectors = argSelectors
    ? argSelectors.split(',')
    : ['#topbar', '#search', '#btn-sort', '#btn-batch', '#btn-theme', '#btn-settings', '#logo-home',
       '#main', '#content', '#track-list', '#player', '#cover', '#btn-mode', '#btn-prev', '#btn-play', '#btn-next',
       '#mb-fav', '#btn-queue', '#seek', '#seek-knob', '#cur-time', '#dur-time', '#queue-count'];
  const cdp = await open();
  const out = await cdp.eval(collect(selectors));
  const txt = JSON.stringify(out, null, 1);
  if (scene) {
    const dir = path.join(__dirname, 'mobile');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, scene + '.json'), txt);
  }
  console.log(txt);
  process.exit(0);
}
main().catch((e) => { console.error('ERR', e.message); process.exit(1); });
