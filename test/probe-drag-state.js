(() => {
  const sup = (function () { try { return CSS.supports('translate', '1px 1px'); } catch (e) { return 'ERR'; } })();
  const el = document.getElementById('settings-modal');
  const r = el ? el.getBoundingClientRect() : null;
  return JSON.stringify({
    translateSupported: sup,
    dpr: devicePixelRatio,
    settingsHidden: el ? el.hidden : 'NO_EL',
    settingsRect: r ? [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] : null,
    inlineTranslate: el ? (el.style.translate || '') : null,
    dragFlag: el ? (el.dataset.mbDraggable || '') : null,
    handleTouchAction: el ? (function () {
      const h = el.querySelector('.settings-pop-head');
      return h ? getComputedStyle(h).touchAction + '/' + getComputedStyle(h).cursor : 'NO_HANDLE';
    })() : null
  }, null, 1);
})()
