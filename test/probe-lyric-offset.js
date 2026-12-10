(() => {
  const before = {
    sec: (typeof lyricOffsetSec === 'function') ? lyricOffsetSec() : 'NO_FN',
    label: (document.querySelector('.lyric-offset.vertical [data-lo-val]') || {}).textContent,
    allLabels: [...document.querySelectorAll('[data-lo-val]')].map(e => e.textContent),
    spacing: (document.getElementById('pf-spacing-single-val') || {}).textContent,
    scale: S.settings.lyricScale
  };
  const btn = document.querySelector('.lyric-offset.vertical [data-lo="1"]');
  btn.click();
  const after = {
    sec: (typeof lyricOffsetSec === 'function') ? lyricOffsetSec() : 'NO_FN',
    label: (document.querySelector('.lyric-offset.vertical [data-lo-val]') || {}).textContent,
    allLabels: [...document.querySelectorAll('[data-lo-val]')].map(e => e.textContent),
    settingsKeys: Object.keys(S.settings).filter(k => /lyric|lo|offset/i.test(k)).map(k => k + '=' + JSON.stringify(S.settings[k]))
  };
  // 行距：直接派发 input 事件
  const sp = document.getElementById('pf-spacing-single');
  const spBefore = sp ? sp.value : null;
  if (sp) { sp.value = '1.9'; sp.dispatchEvent(new Event('input', { bubbles: true })); }
  const after2 = {
    spacingVal: (document.getElementById('pf-spacing-single-val') || {}).textContent,
    spacingInputVal: sp ? sp.value : null,
    spacingBefore: spBefore
  };
  return JSON.stringify({ before, after, after2 }, null, 1);
})()
