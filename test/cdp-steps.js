// 按钮自检步骤表：每一步「点一下 → 看状态有没有按预期变」
'use strict';

const SNAP = `JSON.stringify({
  sortMenu: !document.getElementById('sort-menu').hidden,
  themePop: !document.getElementById('theme-popover').hidden,
  settings: !document.getElementById('settings-modal').hidden,
  batchMenu: !document.getElementById('batch-menu').hidden,
  lyricMenu: !document.getElementById('desktop-lyric-menu').hidden,
  pfOpen: !!pf.open,
  playing: !!S.playing,
  paused: document.getElementById('audio').paused,
  current: S.current,
  mode: S.mode,
  lyricMode: S.settings.desktopLyric,
  wordLyrics: !!S.settings.wordLyrics,
  lyricsMode: S.lyricsMode,
  favSize: S.favorites.size,
  keyword: S.keyword,
  sortKey: S.sortKey + '/' + S.sortDir,
  trackCount: S.view.length,
  queueOpen: !document.getElementById('queue-panel').hidden,
  lyricPanelOpen: !document.getElementById('lyrics-panel').hidden,
  eqOpen: !!(document.getElementById('eq-modal') && !document.getElementById('eq-modal').hidden),
  fsVal: document.querySelector('[data-fs-val]') ? document.querySelector('[data-fs-val]').textContent : null,
  // 页面上有两份「歌词微调」控件：一份在歌词面板（安卓 1.0.25 起整块 display:none），
  // 一份在播放页右侧竖向轨道。必须锁定后者，否则读到的是隐藏那份的常量。
  loVal: document.querySelector('.lyric-offset.vertical [data-lo-val]') ? document.querySelector('.lyric-offset.vertical [data-lo-val]').textContent : null,
  pfModes: (typeof pf !== 'undefined' && pf.lyricModes) ? pf.lyricModes.join('+') : null,
  spacingSingle: document.getElementById('pf-spacing-single-val').textContent,
  curTime: document.getElementById('cur-time').textContent,
  toast: !document.getElementById('toast').hidden ? document.getElementById('toast').textContent : ''
})`;

function step(name, click, verify, wait, undo, undoWait) {
  return { name, click, probeBefore: SNAP, probeAfter: SNAP, wait: wait || 700, verify, undo, undoWait: undoWait || 300 };
}
const obj = (v) => (typeof v === 'string' ? JSON.parse(v) : v);

module.exports = [
  step('排序按钮 → 排序菜单弹出', "document.getElementById('btn-sort').click()", (a, b) => obj(b).sortMenu === true),
  step('排序菜单 → 选“名称 A→Z”', "document.querySelector('#sort-menu .sort-item[data-sort=\"title\"][data-dir=\"1\"]').click()",
    (a, b) => { a = obj(a); b = obj(b); return b.sortKey === 'title/1'; }),
  step('工具按钮 → 工具菜单弹出', "document.getElementById('btn-batch').click()", (a, b) => obj(b).batchMenu === true),
  step('工具按钮 → 再点收起', "document.getElementById('btn-batch').click()", (a, b) => obj(b).batchMenu === false),
  step('个性化按钮 → 主题浮层弹出', "document.getElementById('btn-theme').click()", (a, b) => obj(b).themePop === true),
  step('个性化按钮 → 再点收起', "document.getElementById('btn-theme').click()", (a, b) => obj(b).themePop === false),
  step('设置按钮 → 设置面板弹出', "document.getElementById('btn-settings').click()", (a, b) => obj(b).settings === true),
  step('设置面板 → 关闭', "document.querySelector('#settings-modal .modal-close').click()", (a, b) => obj(b).settings === false),
  step('搜索框输入“月亮” → 列表收窄',
    "(()=>{const i=document.getElementById('search');i.value='月亮';i.dispatchEvent(new Event('input',{bubbles:true}));return 1})()",
    (a, b) => { a = obj(a); b = obj(b); return b.keyword === '月亮' && b.trackCount < a.trackCount; }),
  step('搜索清空 → 列表恢复',
    "(()=>{const i=document.getElementById('search');i.value='';i.dispatchEvent(new Event('input',{bubbles:true}));return 1})()",
    (a, b) => { a = obj(a); b = obj(b); return b.keyword === '' && b.trackCount > a.trackCount; }),
  step('播放键 → 播放/暂停切换', "document.getElementById('btn-play').click()",
    (a, b) => { a = obj(a); b = obj(b); return b.playing !== a.playing; }),
  step('播放键 → 再切回来', "document.getElementById('btn-play').click()",
    (a, b) => { a = obj(a); b = obj(b); return b.playing !== a.playing; }),
  step('下一首', "document.getElementById('btn-next').click()", (a, b) => obj(b).current !== obj(a).current),
  step('上一首', "document.getElementById('btn-prev').click()", (a, b) => obj(b).current !== obj(a).current),
  step('循环模式切换', "document.getElementById('btn-mode').click()", (a, b) => obj(b).mode !== obj(a).mode),
  step('循环模式切回列表', "(()=>{let i=0;while(S.mode!=='list'&&i++<4)document.getElementById('btn-mode').click();return S.mode})()", null),
  // 安卓页脚收藏键是 #mb-fav（桌面那套 #btn-fav 已不存在）
  step('收藏按钮 → 加入收藏', "document.getElementById('mb-fav').click()", (a, b) => obj(b).favSize === obj(a).favSize + 1),
  step('收藏按钮 → 取消收藏', "document.getElementById('mb-fav').click()", (a, b) => obj(b).favSize === obj(a).favSize - 1),
  step('播放列表抽屉 → 打开', "document.getElementById('btn-queue').click()", (a, b) => obj(b).queueOpen === true),
  step('播放列表抽屉 → 关闭', "document.getElementById('btn-queue').click()", (a, b) => obj(b).queueOpen === false),
  step('歌词面板 → 打开', "document.getElementById('btn-lyrics').click()", (a, b) => obj(b).lyricPanelOpen === true),
  step('歌词面板 → 关闭', "document.getElementById('btn-lyrics').click()", (a, b) => obj(b).lyricPanelOpen === false),
  step('均衡器 → 打开', "document.getElementById('btn-eq').click()", (a, b) => obj(b).eqOpen === true, 900),
  step('均衡器 → 关闭', "(()=>{const c=document.querySelector('#eq-modal .modal-close, #eq-modal [data-close]');if(c)c.click();return c?1:0})()", (a, b) => obj(b).eqOpen === false, 900),
  // 安卓打开播放页的入口是页脚封面 #cover（桌面那套 #btn-cover-mini 已不存在）
  step('页脚封面 → 打开全屏播放页', "document.getElementById('cover').click()", (a, b) => obj(b).pfOpen === true, 900),
  // 翻译按钮：本首没有翻译歌词时 app.js 只 toast 不改状态（设计如此），
  // 所以判据是「状态变了 或 明确提示了本首暂无翻译」，不能只认状态变化。
  step('播放页 翻译 按钮', "document.querySelector('.pf-lyrics-mode[data-mode=\"trans\"]').click()",
    (a, b) => { a = obj(a); b = obj(b); return b.pfModes !== a.pfModes || /暂无翻译/.test(b.toast || ''); }),
  // 原文按钮：只剩「原文」一列时点它是「取消最后一列」，被 app.js 拦下并 toast
  // 「至少保留一种歌词显示」，这是设计行为，不算失败。
  step('播放页 原文 按钮', "document.querySelector('.pf-lyrics-mode[data-mode=\"orig\"]').click()",
    (a, b) => { a = obj(a); b = obj(b); return b.pfModes !== a.pfModes || /至少保留/.test(b.toast || ''); }),
  step('播放页 逐字 按钮', "document.getElementById('pf-word-toggle').click()",
    (a, b) => obj(b).wordLyrics !== obj(a).wordLyrics),
  step('播放页 A+ 字号', "document.querySelector('[data-fs=\"1\"]').click()", (a, b) => obj(b).fsVal !== obj(a).fsVal),
  step('播放页 A− 字号', "document.querySelector('[data-fs=\"-1\"]').click()", (a, b) => obj(b).fsVal !== obj(a).fsVal),
  // 同上：必须取播放页竖向轨道那份，不能取歌词面板里被隐藏的那份
  step('播放页 歌词提前 +', "document.querySelector('.lyric-offset.vertical [data-lo=\"1\"]').click()", (a, b) => obj(b).loVal !== obj(a).loVal),
  step('播放页 歌词延后 −', "document.querySelector('.lyric-offset.vertical [data-lo=\"-1\"]').click()", (a, b) => obj(b).loVal !== obj(a).loVal),
  // 行距滑块：设成「和当前不同的值」再比，否则连续跑第二次时值是同一个数、判据永远 false
  step('播放页 行距滑块',
    "(()=>{const i=document.getElementById('pf-spacing-single');i.value=(Number(i.value)>1.7?'1.5':'1.9');i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));return 1})()",
    (a, b) => obj(b).spacingSingle !== obj(a).spacingSingle),
  step('播放页 返回', "document.getElementById('pf-close').click()", (a, b) => obj(b).pfOpen === false)
];
