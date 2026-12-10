// 1.0.28 装机冒烟自检：模式循环顺序 / logo 跳安卓仓库 / 工具箱合并 / 弱图记忆钩子
(async () => {
  const out = {};
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  // 1. 钩子是否都在
  out.hooks = {
    modeCycle: typeof window.__mbModeCycle,
    toolboxMerge: typeof window.__mbToolboxMerge,
    thumbState: typeof window.__mbThumbState,
    autoFixMemo: typeof window.__mbAutoFixMemo,
    coverSources: Object.keys(window.__coverSources || {}).length,
  };

  // 2. 模式循环：连点 4 次应得 shuffle -> one -> list -> shuffle
  const btn = document.getElementById('btn-mode');
  const seq = [];
  if (btn) {
    for (let i = 0; i < 4; i++) {
      seq.push(S.mode);
      btn.click();
      await sleep(120);
    }
    seq.push(S.mode);
  }
  out.modeSeq = seq.join(' -> ');
  out.modeOrderOK = seq.join(',') === 'list,shuffle,one,list,shuffle';

  // 3. 页脚模式按钮同步
  const pf = document.getElementById('pf-mode');
  out.pfTitle = pf ? (pf.getAttribute('title') || pf.getAttribute('aria-label') || '') : 'no #pf-mode';

  // 4. logo 跳转目标
  const logo = document.getElementById('logo-home');
  const clone = logo ? logo.cloneNode(true) : null;
  out.logoTitle = logo ? (logo.getAttribute('title') || '') : 'no #logo-home';
  out.logoBoundByBridge = logo ? logo.getAttribute('data-mb-logo') || 'n/a' : 'n/a';
  out.logoCloneHasHandler = clone ? 'cloned' : 'none';

  // 5. 缩略图运行态
  try { out.thumb = window.__mbThumbState ? window.__mbThumbState() : 'hook missing'; } catch (e) { out.thumb = 'err:' + e.message; }

  // 6. 版本徽标
  const chip = document.getElementById('mb-ver-chip');
  out.verChip = chip ? chip.textContent.trim() : 'no chip';

  // 复位成顺序播放
  if (S.mode !== 'list') { try { window.cycleMode && window.cycleMode(); } catch (e) {} }

  return JSON.stringify(out, null, 1);
})()
