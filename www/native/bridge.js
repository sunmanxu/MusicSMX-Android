'use strict';
/**
 * MusicSMX 安卓桥（相当于 Electron 的 preload.js）
 *
 * 铁律：这里只做三件事 —— ① 重造 window.mb 契约；② 把 WebView 拿不到的媒体/系统能力接过来；
 * ③ 收口安卓与桌面的差异（隐藏窗口控制、桌面歌词、托盘类开关）。
 * app.js 的业务逻辑一行都不改。
 */
(function () {
  const IS_ANDROID = true;
  const NATIVE_PLUGIN = 'MusicBridge';

  // ---------------- 界面模式（统一版）：auto / phone / tablet ----------------
  // 与 index.html 首屏脚本同一套判定：显式选了手机端/平板端就照办；
  // 「自动」按视口短边 <= 600px 判定为手机端（与 Android sw600dp 口径一致：
  // 手机/平板横屏时短边不变，不会把手机横屏误判成平板；折叠屏展开后短边 > 600 切平板）。
  // 真正的模式同时写进原生配置 settings.uiMode 和 localStorage（smx_ui_mode）。
  function mbUiPref() {
    try {
      const v = localStorage.getItem('smx_ui_mode');
      if (v === 'phone' || v === 'tablet') return v;
    } catch (e) {}
    return 'auto';
  }
  const MB_PHONE_MAX = 600;
  function mbCalcUiMode(pref) {
    if (pref === 'phone' || pref === 'tablet') return pref;
    // 「自动」按视口短边判断：手机横屏仍是手机端，平板/折叠屏内屏短边 > 600 走平板端。
    const w = Math.min(window.innerWidth || 9999, window.innerHeight || 9999);
    return w <= MB_PHONE_MAX ? 'phone' : 'tablet';
  }
  let MB_UI_PREF = mbUiPref();
  let MB_UI_MODE = mbCalcUiMode(MB_UI_PREF);   // 'phone' | 'tablet'
  let MB_IS_PHONE = MB_UI_MODE === 'phone';

  // ---------------- 平板端 / 手机端歌词偏好隔离 ----------------
  // 平板端默认：原文+同列译文叠放 + 逐字常开；下方「译」按钮可切回仅原文。
  // 统一版手机端会把「译」开关写进 pf.lyricModes / config；这些运行期状态不能污染平板端。
  // 平板端自己的选择单独记在 localStorage，读写 config 时始终以这份为准。
  // v3：按平板新参考布局，默认同时显示原文+同列译文（点「译」可切回仅原文）；逐字常开。
  const MB_TAB_LYRIC_KEY = 'smx_tablet_lyric_prefs_v3';
  const MB_TAB_LYRIC_DEFAULT = { modes: ['orig', 'trans'], word: true };
  let MB_TAB_LYRIC = (function () {
    try {
      const raw = localStorage.getItem(MB_TAB_LYRIC_KEY);
      if (!raw) return { modes: ['orig', 'trans'], word: true };
      const o = JSON.parse(raw) || {};
      const ms = Array.isArray(o.modes)
        ? o.modes.filter(function (m) { return m === 'orig' || m === 'trans'; })
        : [];
      return { modes: ms.length ? ms : ['orig', 'trans'], word: o.word === true };
    } catch (e) { return { modes: ['orig', 'trans'], word: true }; }
  })();
  function mbSaveTabLyricPrefs() {
    try { localStorage.setItem(MB_TAB_LYRIC_KEY, JSON.stringify(MB_TAB_LYRIC)); } catch (e) {}
  }
  function mbCaptureTabletLyricPrefs() {
    if (MB_IS_PHONE) return;
    try {
      if (typeof pf !== 'undefined' && Array.isArray(pf.lyricModes)) {
        const ms = pf.lyricModes.filter(function (m) { return m === 'orig' || m === 'trans'; });
        if (ms.length) MB_TAB_LYRIC.modes = ms;
      }
      if (typeof S !== 'undefined' && S.settings && typeof S.settings.wordLyrics === 'boolean') {
        MB_TAB_LYRIC.word = S.settings.wordLyrics === true;
      }
      mbSaveTabLyricPrefs();
    } catch (e) {}
  }
  function mbApplyTabletLyricPrefs() {
    if (MB_IS_PHONE) return;
    try {
      const modes = MB_TAB_LYRIC.modes.length ? MB_TAB_LYRIC.modes : ['orig', 'trans'];
      if (typeof pf !== 'undefined' && Array.isArray(pf.lyricModes)) {
        pf.lyricModes = modes.slice();
        if (typeof syncPFLyricModeButtons === 'function') syncPFLyricModeButtons();
      }
      if (typeof S !== 'undefined' && S.settings) {
        S.settings.wordLyrics = MB_TAB_LYRIC.word === true;
        S.settings.lyricWordOptOut = true;
        if (S.settings.wordLyrics && typeof synthWordTimings === 'function') {
          if (S.lyrics && S.lyrics.length) synthWordTimings(S.lyrics);
          if (typeof pf !== 'undefined' && pf.lyrics && pf.lyrics.length) synthWordTimings(pf.lyrics);
        }
        if (typeof syncPFWordToggle === 'function') syncPFWordToggle();
        if (typeof renderLyricsLines === 'function') renderLyricsLines();
        if (typeof pf !== 'undefined' && pf.lyrics && pf.lyrics.length && typeof renderPFLyrics === 'function') {
          renderPFLyrics(pf.lyrics);
        }
        if (typeof syncTabletTransBtn === 'function') syncTabletTransBtn();
      }
    } catch (e) {}
  }

  function mbSyncUiChrome() {
    const l = document.getElementById('mb-phone-css');
    if (l) l.media = MB_IS_PHONE ? 'all' : 'not all';
    document.documentElement.classList.toggle('mb-phone', MB_IS_PHONE);
    document.documentElement.classList.toggle('mb-tablet', !MB_IS_PHONE);
    // 平板端去掉独立沉浸式界面（pf-immo 大重排 + 底部四键）：静置只淡出上下操作层。
    // 手机端保持原逻辑（其自动沉浸本身已关，只保留手动全屏按钮）。
    window.__mbNoImmersiveMode = !MB_IS_PHONE;
    if (!MB_IS_PHONE) {
      const pel = document.getElementById('player-full');
      if (pel) pel.classList.remove('pf-immo');
    } else {
      try { if (window.__mbIdleBars) window.__mbIdleBars.show(); } catch (e) {}
    }
  }
  function mbUpdateVerChip() {
    try {
      const ver = String((window.mb && window.mb.version) || '').replace(/-android$/, '') || '1.1.1';
      const label = MB_IS_PHONE ? '手机端' : '平板端';
      const chip = document.getElementById('mb-ver-chip');
      if (chip) chip.textContent = label + ' ' + ver;
      const box = document.getElementById('mb-corner-ver');
      if (box) {
        box.textContent = label + ' v' + ver;
        box.title = 'MusicSMX ' + label + ' ' + ver;
      }
      const tab = document.getElementById('mb-tab-ver');
      if (tab) tab.dataset.version = ver;
      try { if (typeof renderTabVer === 'function') renderTabVer(); } catch (e) {}
    } catch (e) {}
  }
  // 折叠屏展开/折叠、旋转等场景：自动模式下宽度跨过阈值时原地切换界面，
  // 不刷新页面（避免正在播放的歌被打断）。手机专属 DOM 在这里装入/清理。
  function mbInstallPhoneUi() {
    try { installPhoneLyricSimp(); } catch (e) {}
    try { installHomeKeys(); } catch (e) {}
    try { installPFBackKey(); } catch (e) {}
    try { installPFKeys(); } catch (e) {}
    try { installLibKeys(); } catch (e) {}
    try { installAddFolderItem(); } catch (e) {}
    try { installRowLongPress(); } catch (e) {}
    try { installImportSubmenuFix(); } catch (e) {}
    try { syncHomeKeys(); } catch (e) {}
    try { syncLibKeys(); } catch (e) {}
    // 沉浸态底排：手机端多一颗收藏，重建一下让按钮出现在正确的一侧
    try {
      const b = document.getElementById('pf-immo-ctl');
      if (b) b.remove();
      installImmoControls();
    } catch (e) {}
    [120, 600, 1800].forEach(function (ms) {
      setTimeout(function () {
        if (!MB_IS_PHONE) return;
        try { installPhoneLyricSimp(); } catch (e) {}
        try { installHomeKeys(); installPFBackKey(); installPFKeys(); } catch (e) {}
        try { installLibKeys(); installAddFolderItem(); installRowLongPress(); installImportSubmenuFix(); } catch (e) {}
        try { syncHomeKeys(); syncLibKeys(); } catch (e) {}
      }, ms);
    });
  }
  function mbCleanupPhoneUi() {
    try { mbClosePlSheet(); } catch (e) {}
    try { mbCloseRowSheet(); } catch (e) {}
    ['mb-trans-btn', 'mb-home-shuffle', 'mb-home-trans', 'mb-pf-back', 'mb-pf-shuffle', 'mb-pf-fav', 'mb-pl-btn', 'pf-immo-fav']
      .forEach(function (id) { const el = document.getElementById(id); if (el) el.remove(); });
    // 手机端会把 #pf-fav 藏起来（改用「译」），回到平板要恢复
    try {
      const fav = document.getElementById('pf-fav');
      if (fav) { fav.style.display = ''; fav.removeAttribute('aria-hidden'); }
    } catch (e) {}
    // 工具键外观/标题恢复原样，移除手机端塞进菜单的第一项
    try {
      const batch = document.getElementById('btn-batch');
      if (batch && batch.dataset.mbPlus === '1') {
        if (batch.dataset.mbOrigHtml) batch.innerHTML = batch.dataset.mbOrigHtml;
        if (batch.dataset.mbOrigTitle !== undefined) batch.title = batch.dataset.mbOrigTitle;
        delete batch.dataset.mbPlus;
        delete batch.dataset.mbOrigHtml;
        delete batch.dataset.mbOrigTitle;
      }
      document.querySelectorAll('.batch-item[data-action="mb-add-folder"]').forEach(function (el) { el.remove(); });
    } catch (e) {}
    // 导入歌单二级面板从 body 挂回排序菜单
    try {
      const sub = document.getElementById('import-history-submenu');
      if (sub && sub.dataset.mbFixed === '1') {
        sub.classList.remove('mb-submenu-placed');
        const host = document.getElementById('sort-import-qqmusic');
        if (host) host.appendChild(sub);
      }
    } catch (e) {}
    // 沉浸态底排重建回平板版本（无收藏键）
    try {
      const b = document.getElementById('pf-immo-ctl');
      if (b) b.remove();
      installImmoControls();
    } catch (e) {}
    // 手机端强制开的逐字 / 临时「译」开关只在手机模式生效，回到平板恢复平板自己的歌词偏好
    try { mbApplyTabletLyricPrefs(); } catch (e) {}
    try { installTabletAlbumSimp(); } catch (e) {}
  }
  function mbApplyAutoModeIfNeeded() {
    if (MB_UI_PREF !== 'auto') return false;
    const next = mbCalcUiMode('auto');
    if (next === MB_UI_MODE) return false;
    if (!MB_IS_PHONE && next === 'phone') mbCaptureTabletLyricPrefs();
    MB_UI_MODE = next;
    MB_IS_PHONE = next === 'phone';
    mbSyncUiChrome();
    mbUpdateVerChip();
    try { if (!MB_IS_PHONE) mbAutoCheckUpdate(); } catch (e) {}
    if (MB_IS_PHONE) mbInstallPhoneUi(); else mbCleanupPhoneUi();
    if (MB_IS_PHONE) mbKickVolumeLock();
    return true;
  }
  let mbResizeTimer = 0;
  function mbScheduleModeSync() {
    clearTimeout(mbResizeTimer);
    mbResizeTimer = setTimeout(mbApplyAutoModeIfNeeded, 80);
  }
  window.addEventListener('resize', mbScheduleModeSync);
  window.addEventListener('orientationchange', function () { setTimeout(mbScheduleModeSync, 160); });
  // 让 app.js 的「界面模式」设置在保存后能立刻刷新这里的状态（随后整页 reload）
  window.mbUi = {
    getPref: function () { return MB_UI_PREF; },
    getMode: function () { return MB_UI_MODE; },
    isPhone: function () { return MB_IS_PHONE; },
    setPref: function (pref) {
      if (pref !== 'auto' && pref !== 'phone' && pref !== 'tablet') pref = 'auto';
      try { localStorage.setItem('smx_ui_mode', pref); } catch (e) {}
      const nextMode = mbCalcUiMode(pref);
      if (!MB_IS_PHONE && nextMode === 'phone') mbCaptureTabletLyricPrefs();
      MB_UI_PREF = pref;
      MB_UI_MODE = nextMode;
      MB_IS_PHONE = MB_UI_MODE === 'phone';
      mbSyncUiChrome();
      mbUpdateVerChip();
      try { mbPushUiFrame(); } catch (e) {}
      return MB_UI_MODE;
    }
  };
  function mbPushUiFrame() {
    try { nativeCall('setUiFrame', { mode: MB_UI_PREF }).catch(function () {}); } catch (e) {}
  }
  mbSyncUiChrome();
  // 启动时把当前偏好同步给原生：宽屏选「手机端」时由原生把 WebView 收成手机宽度。
  // Capacitor 插件注入有竞态，补两次重试避免首次调用被吞掉。
  mbPushUiFrame();
  setTimeout(mbPushUiFrame, 300);
  setTimeout(mbPushUiFrame, 1200);

  // ---------------- 音量：手机端只用系统音量 ---------------------------
  // app.js 里 S.volume 默认 0.05（5%），本来是桌面那个 0-100 滑块的最小刻度。
  // 手机端音量条早就删了，没人能把它调上去 → 用户听到的就是「声音特别小」。
  // 这里把播放音量钉死 100%，音量完全交给手机侧键；暂停淡出/恢复的
  // fadeVolumeTo 照旧跑，只是稳态目标恒为 1。平板端不锁，保留原来的音量条。
  function mbLockVolume() {
    try { if (typeof S !== 'undefined' && S) { S.volume = 1; S.muted = false; } } catch (e) {}
    try {
      const a = document.getElementById('audio');
      if (a && a.volume !== 1) a.volume = 1;
    } catch (e) {}
    try {
      if (typeof gaplessAudio !== 'undefined' && gaplessAudio && gaplessAudio.volume !== 1) gaplessAudio.volume = 1;
    } catch (e) {}
  }
  // 音量锁按当前模式实时判断：折叠屏从平板模式折回手机模式时也能立刻生效
  try {
    if (typeof targetVolume === 'function') {
      const mbOrigTargetVolume = targetVolume;
      targetVolume = function () { return MB_IS_PHONE ? 1 : mbOrigTargetVolume.apply(this, arguments); };
    }
  } catch (e) {}
  // 播放事件兜底：任何把音量拉下来的路径（切歌、无缝播放、外部调用）都拉回 1
  document.addEventListener('playing', function (e) {
    if (!MB_IS_PHONE) return;
    const a = e.target;
    if (!a || a.tagName !== 'AUDIO') return;
    if (typeof tempAudio !== 'undefined' && a === tempAudio) return; // 试听单独算
    if (a.volume !== 1) a.volume = 1;
  }, true);
  function mbKickVolumeLock() {
    if (!MB_IS_PHONE) return;
    mbLockVolume();
    [0, 150, 600, 1500, 3500].forEach(function (t) { setTimeout(function () { if (MB_IS_PHONE) mbLockVolume(); }, t); });
  }
  mbKickVolumeLock();

  // ---------------- 原生调用 ----------------

  // 原生注入有竞态：native-bridge.js 可能比页面脚本晚一点，所有调用统一等它就绪（最多 10 秒）
  let bridgeReadyPromise = null;
  function whenBridgeReady() {
    if (!bridgeReadyPromise) {
      bridgeReadyPromise = new Promise(function (resolve, reject) {
        let tries = 0;
        (function tick() {
          const cap = window.Capacitor;
          if (cap && typeof cap.nativePromise === 'function') return resolve(cap);
          if (cap && cap.Plugins && cap.Plugins[NATIVE_PLUGIN]) return resolve(cap);
          if (++tries > 100) return reject(new Error('Capacitor bridge timeout'));
          setTimeout(tick, 100);
        })();
      });
    }
    return bridgeReadyPromise;
  }

  function nativeCall(method, args) {
    return whenBridgeReady().then(function (cap) {
      if (typeof cap.nativePromise === 'function') {
        return cap.nativePromise(NATIVE_PLUGIN, method, args || {});
      }
      return cap.Plugins[NATIVE_PLUGIN][method](args || {});
    });
  }

  // ---------------- 媒体流地址（file:///虚拟路径 -> 本地回环 HTTP） ----------------

  const MEDIA = { base: '', token: '', ready: false };

  function b64url(str) {
    // 先把 UTF-8 字符串转成 latin1 再用 btoa，避免非 ASCII 直接炸
    const utf8 = unescape(encodeURIComponent(str));
    return btoa(utf8).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  /** app.js 里 fileURL(p) = 'file:///' + encodeURI(p)，这里逆向还原出原始虚拟路径 */
  function pathFromFileURL(url) {
    try {
      let raw = url.slice('file:///'.length);      // 保留路径开头的 '/'
      let p = decodeURIComponent(raw);
      if (p.indexOf('//') === 0) p = p.replace(/^\/+/, '/');
      return p;
    } catch (e) {
      return null;
    }
  }

  function mediaUrlForPath(path) {
    if (!MEDIA.base || !path) return null;
    return MEDIA.base + '/a/' + b64url(path) + '?k=' + MEDIA.token;
  }

  // 只在 <audio>/<video> 的 src 赋值处换地址：app.js 里所有播放路径都经 fileURL() 转一次，
  // 这是唯一必经的收口点，不需要改任何业务代码。
  const srcDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
  if (srcDesc && srcDesc.set) {
    Object.defineProperty(HTMLMediaElement.prototype, 'src', {
      configurable: true,
      enumerable: srcDesc.enumerable,
      get() { return srcDesc.get.call(this); },
      set(v) {
        let out = v;
        try {
          if (typeof v === 'string' && v.indexOf('file:///') === 0) {
            const p = pathFromFileURL(v);
            const m = p && mediaUrlForPath(p);
            if (m) out = m;
          }
        } catch (e) { /* 换地址失败就按原值走，让播放器自己报错 */ }
        srcDesc.set.call(this, out);
      }
    });
  }

  // ---------------- 系统媒体会话（通知栏 / 锁屏 / 耳机线控） ----------------

  const mediaHandlers = {};
  const lastMedia = { title: '', artist: '', cover: '' };
  let lastSentCover = '';
  let mediaTimer = null;
  let lastNativePush = 0;

  const fakeSession = {
    metadata: null,
    playbackState: 'none',
    setActionHandler(action, fn) {
      mediaHandlers[action] = fn;
    },
    setPositionState(st) {
      if (st) fakeSession._pos = st;
    },
    setCameraActive() {},
    setMicrophoneActive() {},
    _pos: null
  };

  try {
    Object.defineProperty(navigator, 'mediaSession', {
      configurable: true,
      get() { return fakeSession; },
      set() { /* app.js 只读，忽略写入 */ }
    });
  } catch (e) { /* 定义失败就用原生 navigator 的实现 */ }

  // app.js 会 new MediaMetadata({...}) 并赋给 mediaSession.metadata —— 这里捕获后推给原生
  window.MediaMetadata = function MediaMetadata(init) {
    init = init || {};
    this.title = init.title || '';
    this.artist = init.artist || '';
    this.album = init.album || '';
    this.artwork = init.artwork || [];
  };

  Object.defineProperty(fakeSession, 'metadata', {
    configurable: true,
    get() { return fakeSession._metadata || null; },
    set(v) {
      fakeSession._metadata = v;
      if (v) {
        lastMedia.title = v.title || '';
        lastMedia.artist = v.artist || '';
        // 封面只在变化时传（dataURL 可能接近 900KB，每次都传会拖慢桥）
        let cover = '';
        try {
          if (v.artwork && v.artwork[0] && typeof v.artwork[0].src === 'string'
            && v.artwork[0].src.indexOf('data:image') === 0) cover = v.artwork[0].src;
        } catch (e) {}
        lastMedia.cover = cover;
        pushMediaState(true);
      }
    }
  });

  function audioEl() {
    return document.getElementById('audio') || document.querySelector('audio');
  }

  /** 歌词文件里的「作词：/作曲：/编曲：」这类信息行不是歌词本身，不该出现在歌词条上 */
  function isLyricMeta(s) {
    return /^(作词|作曲|编曲|制作人|制作|监制|出品|录音|混音|母带|演唱|原唱|词|曲|策划|统筹|发行|翻译|校对)\s*[：:]/i
      .test(String(s || '').trim());
  }

  /**
   * 自己算"当前在唱哪一句"。
   * app.js 的顶层 const/let（S、audio、lyricOffsetSec）在同一份全局词法作用域里，
   * 桥是另一段经典脚本，可以直接读到；不用等播放页打开（那边的高亮只在 pf.open 时跑）。
   */
  function currentLyric() {
    try {
      if (!S || !S.lyrics || !S.lyrics.length) return { now: '', next: '' };
      const a = audioEl();
      const t = (a && isFinite(a.currentTime)) ? a.currentTime : 0;
      const off = (typeof lyricOffsetSec === 'function') ? lyricOffsetSec() : 0;
      const cur = t + off;
      let idx = -1;
      const ly = S.lyrics;
      for (let i = 0; i < ly.length; i++) {
        if (ly[i] && typeof ly[i].time === 'number' && ly[i].time <= cur) idx = i;
        else break;
      }
      if (idx < 0) return { now: '', next: '' };
      const lineText = function (l) {
        if (!l) return '';
        if (typeof lyricLineText === 'function') {
          try { return lyricLineText(l) || ''; } catch (e) {}
        }
        return l.text || '';
      };
      // 歌词文件开头的「作词：/作曲：/编曲：」这类信息行不是歌词，别放上歌词条
      const isMetaLine = isLyricMeta;
      let now = '';
      for (let i = idx; i >= 0; i--) {
        const cand = lineText(ly[i]);
        if (cand && !isMetaLine(cand)) { now = cand; break; }
      }
      let next = '';
      for (let i = idx + 1; i < ly.length; i++) {
        const cand = lineText(ly[i]);
        if (cand && !isMetaLine(cand)) { next = cand; break; }
      }
      // 原文+翻译一起上悬浮条会更长，窄屏只放原文，翻译有 UI 里那个开关时再拼
      try {
        if (now && ly[idx].ttext && S.lyricsMode === 'orig') now = now + ' ' + ly[idx].ttext;
      } catch (e) {}
      return { now: now, next: next };
    } catch (e) {
      return { now: '', next: '' };
    }
  }

  function pushMediaState(force) {
    const now = Date.now();
    if (!force && now - lastNativePush < 900) return;
    lastNativePush = now;
    try {
      const a = audioEl();
      const dur = (a && isFinite(a.duration)) ? a.duration : 0;
      const pos = (a && isFinite(a.currentTime)) ? a.currentTime : 0;
      const playing = !!(a && !a.paused && a.src);
      // 封面只在变化时上传（dataURL 可能接近 900KB，每次状态变化都传会把桥拖慢）
      // 1.0.16：当前曲没有联网封面时，退回用「专辑缩略图」，通知栏至少能看见一张图
      let coverPayload = lastMedia.cover || '';
      if (!coverPayload) {
        try {
          const cur = (typeof S !== 'undefined' && S.current >= 0) ? S.tracks[S.current] : null;
          if (cur) coverPayload = cur.cover || THUMB.mem.get(albumKeyOf(cur)) || '';
        } catch (e) {}
      }
      const sendCover = (coverPayload && coverPayload !== lastSentCover) ? coverPayload : '';
      if (sendCover) lastSentCover = coverPayload;
      // 当前歌词句：原生拿去做通知栏/锁屏第二行
      const lyric = playing ? currentLyric().now : '';
      // 1.0.16：通知栏那个「喜欢」按钮要知道现在是不是已收藏，否则图标和文字对不上
      let liked = false;
      try {
        const cur = (typeof S !== 'undefined' && S.current >= 0) ? S.tracks[S.current] : null;
        liked = !!(cur && cur.path && typeof isFavorite === 'function' && isFavorite(cur.path));
      } catch (e) {}
      nativeCall('updateMediaState', {
        title: lastMedia.title,
        artist: lastMedia.artist,
        album: (fakeSession._metadata && fakeSession._metadata.album) || '',
        playing: playing,
        position: pos,
        duration: dur,
        cover: sendCover,
        lyric: lyric,
        liked: liked
      }).catch(function () {});
    } catch (e) { /* 忽略 */ }
  }

  // ---- 顶部歌词条状态（安卓用悬浮窗实现桌面版的「任务栏歌词」） ----
  let topLyricShown = false;
  let topLyricPending = false;
  const bridgeReadyAt = Date.now();
  let topLyricStyle = { opacity: 0.86, sungColor: '#e8eaf0', unsungColor: '#9aa0aa', scale: 1 };
  let lastSentLyric = '';
  let lastTopText = '';
  let lastFullPush = 0;

  // 1.0.7：顶部歌词条（原生悬浮窗）整个下线——用户反馈那条灰带太丑。
  // 这里保留函数名只是为了不断掉内部调用点，实际一律不显示，也不再要悬浮窗权限。
  function pushTopLyric(text) { /* 已下线：不再往悬浮窗推歌词 */ }

  function topLyricRefresh() { /* 已下线 */ }

  function topLyricEnable(mode) {
    topLyricShown = false;
    topLyricPending = false;
    nativeCall('topLyricHide', {}).catch(function () {});
    return Promise.resolve(false);
  }

  function startMediaTick() {
    if (mediaTimer) return;
    mediaTimer = setInterval(function () {
      try {
        const a = audioEl();
        if (!a || a.paused || !a.src) return;
        const ly = currentLyric();
        const changed = ly.now !== lastSentLyric;
        lastSentLyric = ly.now;
        // 悬浮条按句推进（没变化就不发，避免每秒一次无意义的桥调用）
        if (topLyricShown && changed) pushTopLyric(ly.now);
        // 通知栏/锁屏也换句，或位置太久没同步（切歌、拖进度）就整份推一次
        if (changed || Date.now() - lastFullPush > 3000) {
          lastFullPush = Date.now();
          pushMediaState(true);
        }
      } catch (e) { /* 忽略 */ }
    }, 1000);
  }

  // 原生媒体键 / 通知栏按钮 -> 渲染层自己的处理函数（状态不会脱节）
  window.__mbMediaAction = function (action, seekMs) {
    try {
      const h = mediaHandlers;
      if (action === 'play' || action === 'pause' || action === 'toggle') {
        // app.js 的 play / pause 都指向 mediaKeyToggle：按 audio.paused 真值切，不信任系统意图
        if (typeof h.play === 'function') return h.play();
        if (typeof h.pause === 'function') return h.pause();
        return;
      }
      if (action === 'next') { if (h.nexttrack) return h.nexttrack(); return; }
      if (action === 'prev') { if (h.previoustrack) return h.previoustrack(); return; }
      if (action === 'seek') { if (h.seekto) return h.seekto({ seekTime: (seekMs || 0) / 1000 }); return; }
      if (action === 'stop') { if (h.stop) return h.stop(); return; }
      // 1.0.16：通知栏的「喜欢」按钮 —— 切当前曲的收藏状态，然后把状态重新推给原生，
      // 通知栏那颗心立刻换成实心/空心（不必等下一次 1 秒 tick）
      if (action === 'like') {
        try {
          const cur = (typeof S !== 'undefined' && S.current >= 0) ? S.tracks[S.current] : null;
          if (cur && cur.path && typeof toggleFavorite === 'function') {
            toggleFavorite(cur.path);
            try { syncFavBtn(); } catch (e) {}
            setTimeout(function () { pushMediaState(true); }, 60);
          }
        } catch (e) {}
        return;
      }
    } catch (e) {
      console.warn('[mb] media action failed', e);
    }
  };

  // ---------------- 系统栏 insets（edge-to-edge 之后留白由网页自己加） ----------------

  let mbInsets = { top: 0, right: 0, bottom: 0, left: 0, extraTop: 0 };

  window.__mbInsets = function (top, right, bottom, left, extraTop) {
    mbInsets = {
      top: Math.max(0, top || 0),
      right: Math.max(0, right || 0),
      bottom: Math.max(0, bottom || 0),
      left: Math.max(0, left || 0),
      extraTop: Math.max(0, extraTop || 0)
    };
    try {
      const de = document.documentElement;
      de.style.setProperty('--mb-top', mbInsets.top + 'px');
      de.style.setProperty('--mb-right', mbInsets.right + 'px');
      de.style.setProperty('--mb-bottom', mbInsets.bottom + 'px');
      de.style.setProperty('--mb-left', mbInsets.left + 'px');
      de.style.setProperty('--mb-extra-top', mbInsets.extraTop + 'px');
      de.classList.add('mb-insets-ready');
    } catch (e) {}
    return true;
  };

  // ---------------- 返回层级（系统返回键 / 侧滑手势都走这里） ----------------

  function isShown(el) {
    if (!el) return false;
    if (el.hasAttribute('hidden')) return false;
    const cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden';
  }

  /** 关掉我们自己加的弹层（歌词调节面板 / 外链确认） */
  function closeOwnSheet() {
    const mix = document.getElementById('mb-mix');
    if (mix && !mix.hasAttribute('hidden')) { closeMixPanel(); return true; }
    const cf = document.getElementById('mb-confirm');
    if (cf && !cf.hasAttribute('hidden')) { cf.querySelector('[data-act="cancel"]').click(); return true; }
    return false;
  }

  // 渲染层所有"会浮在界面上"的层，统一在这里登记：
  // 工具箱(batch-menu)、排序(sort-menu)、外观(theme-popover)、设置(settings-modal)、
  // 歌词面板/桌面歌词菜单、播放队列、以及右键菜单家族和动态歌单二级菜单。
  const POPUP_IDS = [
    'settings-modal', 'theme-popover', 'batch-menu', 'sort-menu',
    'desktop-lyric-menu', 'lyrics-panel', 'queue-panel',
    'context-menu', 'batch-context-menu', 'placeholder-ctx-menu',
    'album-online-menu', 'radio-context-menu', 'recycle-context-menu',
    'online-track-menu', 'folder-ctx-menu'
  ];
  // 1.0.9：安全设置里的 submenu（"歌单来源/刷新顺序"下面还可展开一层）也要算浮层
  const POPUP_SEL = '.modal, .ctx-menu, .context-menu, .batch-menu, .sort-menu,'
    + ' .theme-popover, .float-menu, .submenu, .menu-overlay';

  /** 渲染层当前有没有开着浮层（设置 / 工具箱二级菜单 / 队列 / 歌词面板 / 右键菜单…） */
  function appOverlayOpen() {
    try {
      const qp = document.getElementById('queue-panel');
      if (qp && (qp.classList.contains('open') || isShown(qp))) return true;
    } catch (e) {}
    // 按 id 逐个看：光有 [hidden] 属性不够，元素可能被 display:none 藏着，
    // 那样会把返回键白白吞掉（用户按几下都没反应）；相反只查 class 又会漏掉 batch-menu 这类。
    for (const id of POPUP_IDS) {
      try {
        const el = document.getElementById(id);
        if (el && shownSafe(el) && !isMenuOverlayOnly(el)) return true;
      } catch (e) {}
    }
    try {
      const nodes = document.querySelectorAll(POPUP_SEL);
      for (const el of nodes) {
        try { if (shownSafe(el) && !isMenuOverlayOnly(el)) return true; } catch (e) {}
      }
    } catch (e) {}
    // 动态创建的歌单二级菜单（app.js 里是运行时 new 出来的，没有固定 id）
    try {
      if (typeof playlistMenuEl !== 'undefined' && playlistMenuEl && isShown(playlistMenuEl)) return true;
    } catch (e) {}
    return false;
  }

  /** 纯点击遮罩不算"用户看得见的浮层"，但它在的时候也要先收掉 */
  function isMenuOverlayOnly(el) {
    return !!(el && el.classList.contains('menu-overlay'));
  }

  /** 关掉渲染层自己开的各种浮层：先借 app.js 自己的总闸，关不掉的再逐个强制隐藏 */
  function closeAppOverlay() {
    if (!appOverlayOpen()) return false;
    // app.js 自己有 closeAllFloatMenus()（POPOVER_IDS + 右键菜单家族 + 动态歌单菜单 + 遮罩），
    // 工具箱(batch-menu)、排序、外观、设置都在里面，走它最干净，不会留下半开状态。
    try { if (typeof closeAllFloatMenus === 'function') closeAllFloatMenus(); } catch (e) {}
    // 队列面板是 open class 控制的，Esc 只处理 open 态，这里走它自己的开关
    try {
      const qp = document.getElementById('queue-panel');
      if (qp && qp.classList.contains('open') && typeof toggleQueuePanel === 'function') toggleQueuePanel(false);
      else if (qp) qp.classList.remove('open');
    } catch (e) {}
    // 歌词面板 / 设置面板：兜底直收（有些路径下 Esc 处理器根本没跑）
    try {
      const lp = document.getElementById('lyrics-panel');
      if (lp && !lp.hasAttribute('hidden')) lp.hidden = true;
    } catch (e) {}
    try {
      const sm = document.getElementById('settings-modal');
      if (sm && !sm.hasAttribute('hidden')) sm.hidden = true;
    } catch (e) {}
    // 动态歌单二级菜单（运行时 new 出来的元素）
    try {
      if (typeof playlistMenuEl !== 'undefined' && playlistMenuEl) {
        playlistMenuEl.remove();
        if (typeof playlistMenuEl !== 'undefined') playlistMenuEl = null;
      }
    } catch (e) {}
    try { if (typeof hideMenuOverlay === 'function') hideMenuOverlay(); } catch (e) {}
    // 剩下的（比如某个 .submenu 残留）按 id/class 逐个收
    for (const id of POPUP_IDS) {
      try {
        const el = document.getElementById(id);
        if (el && shownSafe(el) && !isMenuOverlayOnly(el)) el.hidden = true;
      } catch (e) {}
    }
    try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); } catch (e) {}
    return !appOverlayOpen();
  }

  /** 屏幕上这块元素是否真的在显示（不抛异常、拿不到就当没显示） */
  function shownSafe(el) {
    try { return !!el && isShown(el); } catch (e) { return false; }
  }

  /**
   * 渲染层的"当前不在根页面"的判断集合。
   * 桌面版的 navHistory 只在「点击进入下一级」时压栈，重启后是空的，
   * 只靠它就等于让用户一路返回到退出软件。
   */
  function appState() {
    const st = { view: 'music', filter: '', keyword: '', favorites: false, folder: null, playlist: null, multi: 0, radioMulti: false };
    try {
      if (typeof S !== 'undefined') {
        st.view = S.currentView || 'music';
        st.filter = S.filterValue || '';
        st.keyword = S.keyword || '';
        st.favorites = !!S.showFavorites;
        st.folder = S.activeFolder || null;
        st.playlist = S.activePlaylist || null;
        st.multi = (S.multiSel && S.multiSel.size) || 0;
      }
    } catch (e) {}
    try { st.radioMulti = (typeof radioMultiMode !== 'undefined') && !!radioMultiMode; } catch (e) {}
    return st;
  }

  /** 一层层退回"音乐库根页面"：清多选、清搜索词、退出收藏/文件夹/歌单视图、清筛选、离开电台页 */
  function goRootView() {
    const st = appState();
    let did = false;

    try { if (st.radioMulti && typeof exitRadioMultiMode === 'function') { exitRadioMultiMode(); did = true; } } catch (e) {}
    try { if (st.multi > 0 && typeof clearMultiSel === 'function') { clearMultiSel(); did = true; } } catch (e) {}

    try {
      if (st.keyword) {
        S.keyword = '';
        const si = document.getElementById('search');
        if (si) si.value = '';
        const sc = document.getElementById('search-clear');
        if (sc) sc.hidden = true;
        did = true;
      }
    } catch (e) {}

    // 收藏 / 文件夹 / 歌单 / 筛选：app.js 自己就有「回到全部音乐」的入口，走它最干净
    try {
      if (st.favorites || st.folder || st.playlist || st.filter) {
        if (typeof showAllMusicView === 'function') { showAllMusicView(); did = true; }
        else { if (typeof clearTrackFilter === 'function') clearTrackFilter(true); }
      }
    } catch (e) {}

    // 电台页不是 pushNav 管的，单独切回来
    try {
      if (st.view && st.view !== 'music' && typeof switchView === 'function') {
        switchView('music');
        did = true;
      }
    } catch (e) {}

    if (did) {
      try { if (typeof renderList === 'function') renderList(); } catch (e) {}
    }
    return did;
  }

  /**
   * 执行一次"回退动作"，但把它顺手压进 navHistory 的那一条撤掉。
   * 因为我们是「返回键」驱动的回退，压栈只会让下一次返回又跳回刚才那一页
   * （典型：退出收藏视图 → 再按一次又回到收藏视图）。
   */
  function withoutNavPush(fn) {
    let h = -1, f = -1;
    try {
      if (typeof navHistory !== 'undefined') h = navHistory.length;
      if (typeof navFuture !== 'undefined') f = navFuture.length;
    } catch (e) {}
    let ret = false;
    try { ret = fn(); } catch (e) { ret = true; }
    try {
      if (h >= 0 && typeof navHistory !== 'undefined' && navHistory.length > h) navHistory.length = h;
      if (f >= 0 && typeof navFuture !== 'undefined' && navFuture.length > f) navFuture.length = f;
    } catch (e) {}
    return ret;
  }

  /**
   * 返回键 / 侧滑返回：按层级退，退到底才离开 App。
   * 顺序：自己的面板 → 播放详情页 → 渲染层浮层 → 多选 → 筛选/视图 → 导航历史 → 退出。
   * 每一层单独 try：任何一层出异常都不许把用户直接踢出 App（之前 pf-close 抛异常就会退出）。
   */
  window.__mbBack = function () {
    // 1) 我们自己加的弹层
    try { if (closeOwnSheet()) return 'handled'; } catch (e) {}

    // 2) 播放详情页（用户嘴里的「专辑页」）：只要它在显示，这一下就是"关掉它"，绝不退出 App
    const pf = document.getElementById('player-full');
    if (shownSafe(pf)) {
      // 2.1) 先退沉浸态：全屏只显示封面和歌词时，第一下返回是"恢复正常播放页"，
      //      不然用户从沉浸里划一下就直接把整个播放页关掉了。
      try {
        if (isImmersive()) { setImmersive(false); return 'handled'; }
      } catch (e) {}
      try {
        const btn = document.getElementById('pf-close');
        if (btn) btn.click(); else pf.hidden = true;
      } catch (e) {
        try { pf.hidden = true; } catch (_) {}
      }
      // app.js 的关闭是 280ms 渐隐后才真正隐藏；再兜一层，
      // 万一它的 open 标记没跟上（点了没反应）就直接收起来，别让用户以为"返回失效"
      setTimeout(function () {
        try {
          if (shownSafe(pf)) {
            pf.open = false;
            pf.hidden = true;
            document.body.classList.remove('is-fullscreen');
            document.body.classList.remove('pf-idle');
            document.body.style.overflow = '';
          }
        } catch (e) {}
      }, 420);
      return 'handled';
    }

    // 3) 渲染层自己的浮层（设置 / 队列 / 歌词面板 / 右键菜单 / 各种 modal）
    try { if (closeAppOverlay()) return 'handled'; } catch (e) {}

    // 4) 多选态：先只清选择，不动当前视图
    try {
      const st = appState();
      if (st.multi > 0 && typeof clearMultiSel === 'function') {
        clearMultiSel();
        return 'handled';
      }
      if (st.radioMulti && typeof exitRadioMultiMode === 'function') {
        exitRadioMultiMode();
        return 'handled';
      }
    } catch (e) {}

    // 5) 筛选态 / 搜索 / 收藏 / 文件夹 / 歌单 / 电台：先退回根页面
    try {
      const st = appState();
      if (st.filter || st.keyword || st.favorites || st.folder || st.playlist
          || (st.view && st.view !== 'music')) {
        if (withoutNavPush(goRootView)) return 'handled';
      }
    } catch (e) {}

    // 6) 桌面版那套页面历史（点击进入文件夹/歌单时压的栈）
    try {
      if (typeof navHistory !== 'undefined' && navHistory.length) {
        const st6 = appState();
        const nowRoot = st6.view === 'music' && !st6.favorites && !st6.folder && !st6.playlist
          && !st6.filter && !st6.keyword && st6.multi === 0 && !st6.radioMulti;
        // 1.0.8：已经站在根页面了，历史里剩的快照全是垃圾（我们自己的回退动作压进去的）。
        // 以前只丢"根快照"，遇到"根 → 文件夹A → 文件夹B"再退回根的情况会剩一条文件夹A，
        // 结果在根页面一划返回又跳回文件夹A。这里在根页面直接清空历史，然后才允许退出。
        if (nowRoot) {
          navHistory.length = 0;
          try { if (typeof navFuture !== 'undefined') navFuture.length = 0; } catch (e) {}
          return 'exit';
        }
        // 历史里可能存着「根页面」的冗余快照（我们自己的回退动作压进去的），
        // 退它等于什么都没变 —— 直接丢掉，别让用户在根页面连按几次返回
        let guard = 0;
        while (navHistory.length && guard++ < 5) {
          const last = navHistory[navHistory.length - 1] || {};
          const lastRoot = (last.view || 'music') === 'music' && !last.favorites && !last.folder
            && !last.playlist && !last.filterValue && !(last.keyword || '');
          const nowRoot2 = st6.view === 'music' && !st6.favorites && !st6.folder && !st6.playlist
            && !st6.filter && !st6.keyword;
          if (lastRoot && nowRoot2) { navHistory.pop(); continue; }
          break;
        }
        if (typeof navBack === 'function' && navHistory.length) {
          navBack();
          return 'handled';
        }
      }
    } catch (e) {}

    return 'exit';
  };

  /**
   * 只读判断：现在是不是"已经在最底层的音乐库根页面"。
   * 原生退出 App 之前必须再过这一道 —— 只要还有任何一层（播放页/浮层/筛选/搜索/收藏/歌单/多选/历史）
   * 没退干净，就绝不离开 App。这是防"侧滑一下就回桌面"的最后一道闸。
   */
  window.__mbAtRoot = function () {
    try {
      if (shownSafe(document.getElementById('player-full'))) return false;
      if (appOverlayOpen()) return false;
      const st = appState();
      if (st.multi > 0 || st.radioMulti) return false;
      if (st.filter || st.keyword || st.favorites || st.folder || st.playlist) return false;
      if (st.view && st.view !== 'music') return false;
      try {
        if (typeof navHistory !== 'undefined' && navHistory.length) return false;
      } catch (e) {}
      return true;
    } catch (e) {
      return false;
    }
  };


  // ---------------- window.mb 契约 ----------------

  const listeners = { scanProgress: null, fullscreen: null, tray: null, updateProgress: null };
  let firstScanUsed = false;

  window.__mbEmit = function (channel, data) {
    try {
      if (channel === '__scanProgress' && listeners.scanProgress) listeners.scanProgress(data);
      else if (channel === '__fullscreen' && listeners.fullscreen) listeners.fullscreen(!!data && !!data.on);
      else if (channel === '__tray' && listeners.tray) listeners.tray(data && data.action, data && data.value);
      else if (channel === '__updateProgress' && listeners.updateProgress) listeners.updateProgress(data || {});
      else if (channel === '__libraryChanged') onLibraryChanged(data);
    } catch (e) { /* 渲染层回调出错不能影响原生 */ }
  };

  /** 后台校正发现曲库有增删改：静默把列表更新成最新的（走 app.js 自己的刷新流程） */
  function onLibraryChanged(ev) {
    if (!ev) return;
    const added = ev.added || 0, removed = ev.removed || 0, changed = ev.changed || 0;
    if (!added && !removed && !changed) return;
    const parts = [];
    if (added) parts.push('新增 ' + added + ' 首');
    if (removed) parts.push('移除 ' + removed + ' 首');
    if (changed) parts.push('更新 ' + changed + ' 首');
    if (typeof toast === 'function') toast('曲库有变化：' + parts.join('，'));
    // 等启动那波渲染稳下来再刷，避免和首屏扫描打架
    setTimeout(function () {
      try {
        if (typeof isScanning !== 'undefined' && isScanning) return;
        if (typeof refreshAllFolders === 'function') refreshAllFolders();
      } catch (e) {}
    }, 1500);
  }

  function dirnameImpl(p) {
    if (!p || typeof p !== 'string') return '';
    const normalized = p.replace(/\\/g, '/');
    const idx = normalized.lastIndexOf('/');
    if (idx <= 0) return p;
    return normalized.substring(0, idx);
  }

  const AUDIO_RE = /\.(mp3|flac|wav|ogg|oga|opus|m4a|aac|mp4|webm|aif|aiff)$/i;

  const mb = {
    version: '1.1.1-android',

    // ---- 曲库 ----
    pickFolders: function () {
      return nativeCall('pickFolders').then(function (r) { return (r && r.paths) || []; });
    },
    pickDir: function () {
      return nativeCall('pickFolders').then(function (r) {
        return (r && r.paths && r.paths.length) ? r.paths[0] : null;
      });
    },
    selectDirectory: function () { return mb.pickDir(); },
    pickLyricsFile: function () {
      return nativeCall('pickLyricsFile').then(function (r) { return (r && r.path) || null; });
    },
    scan: function (paths, recursive) {
      // 启动装载那一次先吃上次的曲库缓存（原生扫盘改到后台做），之后一律真扫。
      const useCache = !firstScanUsed;
      firstScanUsed = true;
      if (useCache) console.log('[mb] scan: try library cache first');
      return nativeCall('scan', { paths: paths || [], recursive: recursive !== false, preferCache: useCache })
        .then(function (r) {
          // 扫不出歌时原生会带一份诊断：打印出来（Capacitor 会把 console 转进 logcat）
          if (r && r.debug && r.debug.length) {
            try { console.warn('[mb] scan empty diag ' + JSON.stringify(r.debug)); } catch (e) {}
          }
          if (r && r.cached) console.log('[mb] scan: cache hit');
          const tracks = (r && r.tracks) || [];
          // 空封面（"data:image/jpeg;base64," 后面没内容）会让渲染层画成一张碎图标，
          // 直接当成"没有封面"，走它自己的兜底（♪ 或自己的封面缓存/联网补）
          for (let i = 0; i < tracks.length; i++) {
            const c = tracks[i] && tracks[i].cover;
            if (typeof c === 'string' && /^data:[^,]*,\s*$/.test(c)) delete tracks[i].cover;
          }
          return tracks;
        });
    },
    onScanProgress: function (cb) { listeners.scanProgress = cb; },
    isAudioName: function (name) { return AUDIO_RE.test(String(name || '')); },
    pathOf: function () { return null; },   // 安卓没有拖拽取路径
    dirname: dirnameImpl,                   // 与 preload 完全一致的同步实现

    readFileTags: function (filePath) {
      return nativeCall('readFileTags', { path: filePath });
    },
    fileExists: function (filePath) {
      return nativeCall('fileExists', { path: filePath }).then(function (r) { return !!(r && r.exists); });
    },

    // ---- 配置（整份读写，桥不做字段合并）----
    getConfig: function () {
      return nativeCall('getConfig').then(function (r) {
        if (!r) return {};
        if (Object.prototype.hasOwnProperty.call(r, 'value') && Object.keys(r).length === 1) return r.value || {};
        return r;
      });
    },
    setConfig: function (cfg) {
      return nativeCall('setConfig', { cfg: cfg || {} }).then(function (r) { return !!(r && r.ok); });
    },
    getInheritInfo: function () {
      return nativeCall('getInheritInfo').then(function (r) { return (r && r.value) || null; });
    },
    getDefaultDirs: function () { return nativeCall('getDefaultDirs'); },

    // ---- 封面 / 歌词缓存 ----
    scanLocalCache: function (coverDir, lyricsDir, legacyDirs) {
      return nativeCall('scanLocalCache', {
        coverDir: coverDir || '', lyricsDir: lyricsDir || '', legacyDirs: legacyDirs || []
      }).then(function (r) {
        return { covers: (r && r.covers) || [], lyrics: (r && r.lyrics) || [] };
      });
    },
    readCoverFile: function (filePath) { return nativeCall('readCoverFile', { filePath: filePath }); },
    // 1.0.12：列表缩略封面。原生侧解标签 → 居中裁方 → 缩到 size → JPEG 落盘缓存，
    // 返回的是 base64 dataURL（约 3~5KB），不是原图（原图几百 KB 会把 WebView 撑爆）。
    readThumb: function (path, size, key) { return nativeCall('readThumb', { path: path || '', key: key || '', size: size || 96 }); },
    saveThumb: function (key, dataUrl) { return nativeCall('saveThumb', { key: key, dataUrl: dataUrl }); },
    // 1.0.30：设置面板的「缓存位置」用
    cacheInfo: function () { return nativeCall('cacheInfo', {}); },
    clearCache: function (what) { return nativeCall('clearCache', { what: what || 'all' }); },
    openCacheDir: function (which) { return nativeCall('openCacheDir', { which: which || 'cover' }); },
    // 原生侧返回的是 { ok, text }，app.js 读的是 { lrc, tlyric... }。
    // 以前这里原样透传，app.js 的 `res.ok && res.lrc` 永远为假 —— 盘上明明有 .lrc，
    // 每次切歌还是重新联网取词（用户反馈的「怎么还要现下载」就是这个）。
    // 这里统一成 app.js 的字段，并把 .lrc.json 边车里的翻译/音译/逐字一起带回来。
    readLyricsFile: function (filePath) {
      const pick = function (r) {
        r = r || {};
        const text = r.lrc || r.text || '';
        return {
          ok: !!text,
          lrc: text,
          tlyric: r.tlyric || '',
          rlyric: r.rlyric || '',
          yrc: r.yrc || '',
          offset: typeof r.offset === 'number' ? r.offset : undefined
        };
      };
      return nativeCall('readLyricsFile', { filePath: filePath }).then(function (r) {
        const out = pick(r);
        if (!out.ok || out.tlyric || out.rlyric || out.yrc || !filePath) return out;
        // 边车（.lrc.json）里有翻译时才补读一次；没有就保持原样
        return nativeCall('readLyricsFile', { filePath: filePath + '.json' })
          .then(function (s) {
            const raw = (s && (s.text || s.lrc)) || '';
            if (!raw) return out;
            try {
              const j = JSON.parse(raw);
              if (j.lrc) out.lrc = j.lrc;
              out.tlyric = j.tlyric || '';
              out.rlyric = j.rlyric || '';
              out.yrc = j.yrc || '';
              out.ok = !!out.lrc;
            } catch (e) {}
            return out;
          })
          .catch(function () { return out; });
      });
    },
    saveCover: function (dataUrl, saveDir, artist, title) {
      return nativeCall('saveCover', { dataUrl: dataUrl, saveDir: saveDir || '', artist: artist || '', title: title || '' })
        .then(function (r) {
          // 1.0.24：存成功了就把 key 记进 app.js 的 localCoverFiles ——
          // 不记的话，同一次运行里再点一次「批量下载」还会把这批歌再下一次（app.js 只在启动时扫盘建这个表）
          try {
            if (r && r.ok && S && S.localCoverFiles && S.localCoverFiles.add) {
              S.localCoverFiles.add(cacheKeyOf(artist, title));
            }
          } catch (e) {}
          return r;
        });
    },
    saveLyrics: function (lrc, saveDir, artist, title, meta) {
      const payload = (lrc && typeof lrc === 'object') ? lrc : { lrc: lrc };
      return nativeCall('saveLyrics', {
        lrc: payload.lrc || '',
        tlyric: payload.tlyric || '',
        rlyric: payload.rlyric || '',
        yrc: payload.yrc || '',
        saveDir: saveDir || '', artist: artist || '', title: title || '',
        meta: meta || {}
      }).then(function (r) {
        // 1.0.24：同上 —— 落盘成功就记进 localLyricsFiles，再点一次也不会重复下载
        try {
          if (r && r.ok && S && S.localLyricsFiles && S.localLyricsFiles.add) {
            S.localLyricsFiles.add(cacheKeyOf(artist, title));
          }
        } catch (e) {}
        return r;
      });
    },
    saveLyricOffset: function (payload) {
      payload = payload || {};
      return nativeCall('saveLyricOffset', {
        saveDir: payload.saveDir || '', artist: payload.artist || '',
        title: payload.title || '', offset: Number(payload.offset) || 0
      });
    },

    // ---- 文件操作 ----
    deleteFile: function (filePath) { return nativeCall('deleteFile', { filePath: filePath }); },
    renameFile: function (oldPath, newName) {
      return nativeCall('renameFile', { oldPath: oldPath, newName: newName });
    },
    copyFile: function (src, destDir, opts) {
      opts = opts || {};
      // 桌面版实际参数名是 skipIdentical（交接文档里写作 skipExisting），两个都认
      const skip = !!(opts.skipIdentical || opts.skipExisting);
      return nativeCall('copyFile', { src: src, destDir: destDir, skipIdentical: skip });
    },
    writeTextFile: function (filePath, text) {
      return nativeCall('writeTextFile', { filePath: filePath, text: text });
    },
    findDuplicateFiles: function (paths) {
      return nativeCall('findDuplicateFiles', { paths: paths || [] }).then(function (r) {
        const groups = [];
        ((r && r.groups) || []).forEach(function (g) {
          if (Array.isArray(g)) groups.push(g);
          else if (g && Array.isArray(g.paths)) groups.push(g.paths);
        });
        return { ok: true, groups: groups };
      });
    },
    showItemInFolder: function () { return Promise.resolve(true); },
    openFolder: function () { return Promise.resolve(true); },
    openExternal: function (url) { return nativeCall('openExternal', { url: url }); },

    // ---- 窗口：语义替换 ----
    minimize: function () { return nativeCall('minimize'); },
    toggleMaximize: function () { return nativeCall('toggleMaximize'); },
    closeWindow: function () { return nativeCall('closeWindow'); },
    isMaximized: function () { return Promise.resolve(true); },
    setFullScreen: function (on) {
      window.__mbFullScreen = !!on;
      return nativeCall('setFullScreen', { on: !!on });
    },
    isFullScreen: function () { return Promise.resolve(!!window.__mbFullScreen); },
    onFullScreenChange: function (cb) { listeners.fullscreen = cb; },
    updatePlayerState: function (state) {
      state = state || {};
      lastMedia.title = state.title || '';
      lastMedia.artist = state.artist || '';
      if (state.cover) lastMedia.cover = state.cover;
      pushMediaState(true);
      startMediaTick();
    },
    onTrayControl: function (cb) { listeners.tray = cb; },
    setMiniTheme: function () {},
    setCloseToTray: function () {},
    getAutostart: function () { return Promise.resolve(false); },
    setAutostart: function () { return Promise.resolve(false); },
    toggleAlwaysOnTop: function () { return Promise.resolve(false); },
    isAlwaysOnTop: function () { return Promise.resolve(false); },

    // ---- 歌词窗系列：桌面版是独立 BrowserWindow，安卓改成本地悬浮窗（顶部歌词条）----
    // 渲染层里的「桌面歌词 / 任务栏歌词」按钮和整套菜单都是现成的，这里只把出口接到原生。

    sendLyric: function (payload) {
      payload = payload || {};
      const cur = String(payload.current == null ? '' : payload.current).trim();
      // 渲染层这版会把「作词：xxx」这类头信息当当前句推过来；直接吞掉，等第一句真歌词
      if (cur && !isLyricMeta(cur)) {
        lastSentLyric = cur;
        pushTopLyric(cur);
      }
      return Promise.resolve(true);
    },
    setDesktopLyricMode: function (mode) {
      // 1.0.7：顶部歌词条下线，这里永远回 'off'，并确保原生那条已经不在了
      topLyricShown = false;
      lastTopText = '';
      nativeCall('topLyricHide', {}).catch(function () {});
      return Promise.resolve('off');
    },
    setLyricClickThrough: function () { return Promise.resolve(true); },
    setLyricScale: function (v) { topLyricStyle.scale = Number(v) || 1; return Promise.resolve(true); },
    setLyricMetrics: function (p) { return Promise.resolve(true); },
    setLyricOffset: function () { return Promise.resolve(true); },
    lyricFitWidth: function () { return Promise.resolve(true); },
    lyricAlign: function () { return Promise.resolve(true); },
    lyricContextMenu: function () { return Promise.resolve(true); },
    sendLyricStyle: function (patch) {
      topLyricStyle = Object.assign(topLyricStyle, patch || {});
      if (topLyricShown) {
        nativeCall('topLyricShow', {
          bg: '#1a1d26',
          color: topLyricStyle.sungColor || '#e8eaf0'
        }).catch(function () {});
      }
      return Promise.resolve(true);
    },
    // 主进程不在了，样式以渲染层自己的设置为准：返回 null，app.js 会跳过合并
    lyricGetStyle: function () { return Promise.resolve(null); },
    lyricGetData: function () { return Promise.resolve(null); },
    lyricAction: function () { return Promise.resolve(true); },
    onLyricWindowState: function () { return function () {}; },
    onLyricData: function () { return function () {}; },
    onLyricMode: function () { return function () {}; },
    onLyricScale: function () { return function () {}; },
    onLyricState: function () { return function () {}; },
    onLyricStyle: function () { return function () {}; },

    // ---- 联网元数据（真实现：算法在 native/online.js 里，与桌面版同一套）----

    /** 封面：先下首选源，失败就把其它来源（含缩略图）逐个兜底，和桌面 main.js 的 fetch-cover 一致 */
    fetchCover: function (artist, title) {
      const O = window.__online;
      if (!O) return Promise.resolve({ ok: false, error: '联网模块未加载' });
      // 1.0.20：app.js 只传歌手+歌名，但专辑级的新源（网易云专辑/酷我专辑）需要专辑名，
      // 所以先在本机曲库里按歌手+歌名反查一次专辑
      let album = '';
      try {
        if (typeof S !== 'undefined' && S.tracks) {
          const norm = function (x) { return String(x || '').toLowerCase().replace(/\s/g, ''); };
          for (let i = 0; i < S.tracks.length; i++) {
            const t = S.tracks[i];
            if (!t || !t.path) continue;
            if (norm(t.title) === norm(title) && norm(t.artist) === norm(artist)) { album = t.album || ''; break; }
          }
        }
      } catch (e) {}
      return O.searchCover(artist, title, album).then(function (info) {
        if (!info || !info.url) return { ok: false, error: '未找到封面' };
        return O.downloadCover(info.url).then(function (dataUrl) {
          if (dataUrl) return { ok: true, dataUrl: dataUrl, info: info };
          return O.searchCoverCandidates(artist, title, album).then(function (cands) {
            let i = 0;
            function next() {
              if (i >= cands.length) return { ok: false, error: '封面下载失败' };
              const cand = cands[i++];
              if (cand.url === info.url) return next();
              return O.downloadCover(cand.url).then(function (d) {
                if (d) return { ok: true, dataUrl: d, info: cand };
                if (cand.thumbUrl && cand.thumbUrl !== cand.url) {
                  return O.downloadCover(cand.thumbUrl).then(function (d2) {
                    if (d2) return { ok: true, dataUrl: d2, info: cand };
                    return next();
                  });
                }
                return next();
              });
            }
            return next();
          });
        });
      }).catch(function (e) { return { ok: false, error: String(e && e.message || e) }; });
    },

    fetchLyrics: function (artist, title, duration) {
      const O = window.__online;
      if (!O) return Promise.resolve({ ok: false, error: '联网模块未加载' });
      return O.searchLyrics(artist, title, duration).then(function (r) {
        if (!r) return { ok: false, error: '未找到歌词' };
        return { ok: true, lrc: r.lrc, tlyric: r.tlyric || '', rlyric: r.rlyric || '', yrc: r.yrc || '', info: r };
      }).catch(function (e) { return { ok: false, error: String(e && e.message || e) }; });
    },

    fetchLyricsFromSource: function (source, artist, title, duration) {
      const O = window.__online;
      if (!O) return Promise.resolve({ ok: false, error: '联网模块未加载' });
      return O.searchLyricsFromSource(source, artist, title, duration).then(function (r) {
        if (!r) return { ok: false, error: '该来源未找到歌词' };
        return { ok: true, lrc: r.lrc, tlyric: r.tlyric || '', rlyric: r.rlyric || '', yrc: r.yrc || '', info: r };
      }).catch(function (e) { return { ok: false, error: String(e && e.message || e) }; });
    },

    fetchPlaylist: function (url) {
      const O = window.__online;
      if (!O) return Promise.resolve({ ok: false, error: '联网模块未加载' });
      return O.fetchPlaylistByUrl(url).then(function (r) {
        if (!r) return { ok: false, error: '抓取歌单失败' };
        if (r.error) return { ok: false, error: r.error };
        return { ok: true, data: r };
      }).catch(function (e) { return { ok: false, error: String(e && e.message || e) }; });
    },

    searchSongInfo: function (artist, title, duration) {
      const O = window.__online;
      if (!O) return Promise.resolve({ ok: false });
      return O.searchSongInfo(artist, title, duration).then(function (r) { return r || { ok: false }; })
        .catch(function () { return { ok: false }; });
    },

    searchArtistOnline: function (artist) {
      const O = window.__online;
      return O ? O.searchArtistSongs(artist).catch(function () { return []; }) : Promise.resolve([]);
    },

    searchAlbumOnline: function (album) {
      const O = window.__online;
      return O ? O.searchAlbumSongs(album).catch(function () { return []; }) : Promise.resolve([]);
    },

    searchSongsOnline: function (keyword) {
      const O = window.__online;
      return O ? O.searchSongsByKeyword(keyword).catch(function () { return []; }) : Promise.resolve([]);
    },

    getDownloadLink: function (artist, title, duration) {
      const O = window.__online;
      if (!O) return Promise.resolve({ ok: false });
      return O.getFreeDownloadLink(artist, title, duration).then(function (r) { return r || { ok: false }; })
        .catch(function () { return { ok: false }; });
    },

    resolveOnlinePage: function (payload) {
      const O = window.__online;
      if (!O) return Promise.resolve({ ok: false });
      return O.resolveOnlineLinks(payload || {}).then(function (d) {
        if (!d || !d.url) return { ok: false, error: '没能解析出页面地址' };
        return { ok: true, data: d };
      }).catch(function (e) { return { ok: false, error: String(e && e.message || e) }; });
    },

    completeTrackInfo: function (payload) {
      const O = window.__online;
      if (!O) return Promise.resolve({ ok: false });
      return O.completeTrackInfo(payload || {}).then(function (r) { return r || { ok: false }; })
        .catch(function (e) { return { ok: false, error: String(e && e.message || e) }; });
    },

    autoFixTrack: function (artist, title, album, duration) {
      const O = window.__online;
      if (!O) return Promise.resolve({ ok: false, needFix: false });
      // 1.0.24：查过的「信息本来就对」的歌不再每次重查（详见下方 autoFixMemo）
      const fp = autoFixFp(artist, title, album, duration);
      const m = readAutoFixMemo(fp);
      if (m) {
        window.__mbAutoFixMemo = window.__mbAutoFixMemo || { hit: 0, net: 0, saved: 0 };
        window.__mbAutoFixMemo.hit++;
        return Promise.resolve({ ok: true, needFix: false, memo: true, reason: '已核对过，无需修复' });
      }
      return O.autoFixTrackInfo(artist, title, album, duration).then(function (r) {
        const out = r || { ok: false, needFix: false };
        // 只有「明确核对过是对的信息」才记下来；没搜到（可能是网络问题）只记一个短期的"没搜到"，
        // 过几天还会再试一次，免得偶发一次失败就把这首歌永久判成"没信息"。
        if (!out.needFix && out.checks && out.checks.titleOk && out.checks.artistOk && out.checks.albumOk) {
          writeAutoFixMemo(fp, 1);
        } else if (!out.needFix) {
          writeAutoFixMemo(fp, 0);
        }
        try {
          window.__mbAutoFixMemo = window.__mbAutoFixMemo || { hit: 0, net: 0, saved: 0 };
          window.__mbAutoFixMemo.net++;
        } catch (e) {}
        return out;
      })
        .catch(function () { return { ok: false, needFix: false }; });
    },

    writeMusicMetadata: function (path, title, artist, album) {
      return nativeCall('writeMusicMetadata', { path: path || '', title: title || '', artist: artist || '', album: album || '' });
    },
    convertToMp3: function () { return Promise.resolve({ ok: false, error: '安卓端暂不支持格式转换' }); },
    convertFormat: function () { return Promise.resolve({ ok: false, error: '安卓端暂不支持格式转换' }); },

    // ---- 应用内更新（1.0.21）----
    // 原生负责：查 GitHub Release / 下载到 cache/updates / 交给系统安装器。
    // 这里只做版本号比较和事件转发，UI 在 updateCenter（同文件后半段）。
    checkUpdate: function () {
      return nativeCall('updateCheck').catch(function (e) {
        return { ok: false, error: String(e && e.message || e) };
      });
    },
    downloadUpdate: function (url, fileName, size, onProgress) {
      listeners.updateProgress = onProgress || null;
      return nativeCall('updateDownload', {
        url: url || '', fileName: fileName || '', size: size || 0
      }).catch(function (e) {
        return { ok: false, error: String(e && e.message || e) };
      }).then(function (r) {
        listeners.updateProgress = null;
        return r;
      });
    },
    installUpdate: function (path) {
      return nativeCall('updateInstall', { path: path || '' }).catch(function (e) {
        return { ok: false, error: String(e && e.message || e) };
      });
    },
    openUpdatePage: function (url) {
      return nativeCall('updateOpenPage', { url: url || '' }).catch(function () { return { ok: false }; });
    },
    openUpdateUninstall: function () {
      return nativeCall('updateOpenUninstall').catch(function () { return { ok: false }; });
    }
  };

  window.mb = mb;
  window.__preloadOk = true;

  // 配置读写收口：手机端强制逐字/临时翻译不落盘；平板端读写永远用平板自己的歌词偏好
  (function () {
    const rawGetConfig = mb.getConfig.bind(mb);
    const rawSetConfig = mb.setConfig.bind(mb);
    mb.getConfig = function () {
      return rawGetConfig().then(function (cfg) {
        cfg = cfg || {};
        if (!MB_IS_PHONE) {
          cfg.settings = cfg.settings || {};
          cfg.settings.wordLyrics = MB_TAB_LYRIC.word === true;
          cfg.settings.lyricWordOptOut = true;
          cfg.lyricDisplay = cfg.lyricDisplay || {};
          cfg.lyricDisplay.modes = MB_TAB_LYRIC.modes.slice();
        }
        return cfg;
      });
    };
    mb.setConfig = function (cfg) {
      cfg = cfg || {};
      if (MB_IS_PHONE) {
        if (cfg.settings) {
          cfg.settings.wordLyrics = MB_TAB_LYRIC.word === true;
          cfg.settings.lyricWordOptOut = true;
        }
        if (cfg.lyricDisplay) cfg.lyricDisplay.modes = MB_TAB_LYRIC.modes.slice();
      } else {
        if (cfg.settings && typeof cfg.settings.wordLyrics === 'boolean') {
          MB_TAB_LYRIC.word = cfg.settings.wordLyrics === true;
        }
        if (cfg.lyricDisplay && Array.isArray(cfg.lyricDisplay.modes)) {
          const ms = cfg.lyricDisplay.modes.filter(function (m) { return m === 'orig' || m === 'trans'; });
          if (ms.length) MB_TAB_LYRIC.modes = ms;
        }
        mbSaveTabLyricPrefs();
      }
      return rawSetConfig(cfg);
    };
  })();

  // ---------------- 系统栏配色同步（状态栏/导航栏跟软件底色一致） --------------

  let lastChromeKey = '';

  function parseCssColor(c) {
    const m = /rgba?\(([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?/.exec(c || '');
    if (!m) return null;
    return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  }

  function syncChromeColors() {
    try {
      // 顶栏/页面的实际底色就是"软件的颜色"
      const probes = ['#topbar', '.topbar', '.app', 'body'];
      let picked = null;
      for (let i = 0; i < probes.length; i++) {
        const el = probes[i][0] === '#' || probes[i][0] === '.' ? document.querySelector(probes[i]) : document.body;
        if (!el) continue;
        const c = parseCssColor(getComputedStyle(el).backgroundColor);
        if (c && c.a >= 0.5) { picked = c; break; }
      }
      if (!picked) picked = { r: 18, g: 20, b: 26, a: 1 };
      // 半透明底（毛玻璃主题）要按原生深色底压平，否则状态栏会比内容区亮一块
      const R = Math.round(picked.a * picked.r + (1 - picked.a) * 16);
      const G = Math.round(picked.a * picked.g + (1 - picked.a) * 18);
      const B = Math.round(picked.a * picked.b + (1 - picked.a) * 22);
      const lum = 0.2126 * R + 0.7152 * G + 0.0722 * B;
      const light = lum > 150;   // 底色浅 → 状态栏图标用深色
      const hex = '#' + [R, G, B].map(function (v) {
        return ('0' + v.toString(16)).slice(-2);
      }).join('');
      if (hex + light === lastChromeKey) return;
      lastChromeKey = hex + light;
      // edge-to-edge 之后，状态栏那一条露的是 html 的底色：同步成同一个主题色，
      // 软件顶栏和系统通知栏就真的接成一片，而不是"同色系近似"。
      try {
        document.documentElement.style.setProperty('--mb-chrome-bg', hex);
      } catch (e) {}
      nativeCall('setChromeColors', { top: hex, bottom: hex, lightIcons: light }).catch(function () {});
    } catch (e) { /* 取色失败就沿用原生默认深色 */ }
  }

  function checkPendingTopLyric() {
    if (!topLyricPending || topLyricShown) return;
    nativeCall('topLyricCanDraw', {}).then(function (r) {
      if (r && r.can) {
        topLyricPending = false;
        topLyricEnable('restore');   // 用户刚在系统设置里点完"允许"，回来就把歌词条挂上
      }
    }).catch(function () {});
  }

  // ---------------- 安卓 UI 收敛（只隐藏桌面专属入口，不动布局骨架） --------------
  function hideEl(el) { if (el) el.style.display = 'none'; }

  function adaptAndroidUI() {
    // 窗口控制按钮（最小化/最大化/关闭）——安卓没有窗口
    hideEl(document.getElementById('win-min'));
    hideEl(document.getElementById('win-max'));
    hideEl(document.getElementById('win-close'));
    const winWrap = document.getElementById('win-ctrls') || document.querySelector('.win-ctrls');
    hideEl(winWrap);

    // 顶部歌词条（原生悬浮窗）要靠这个入口打开：按钮、模式菜单都沿用桌面版那套
    // 只在"真没权限"时由 topLyricEnable 去拉系统授权页

    // 托盘 / 开机自启 / 缓存路径（安卓走应用私有目录，写绝对路径没意义）
    // 1.0.31：逐字点亮也从设置里撤掉 —— 海报页右上角那个「逐字」当场切换更直观，
    // 两处开关同一份 settings.wordLyrics 会让人以为设置页那个才是总闸。
    // 注意：只隐藏整行，input 本身必须留在 DOM 里 —— app.js 的 openSettings/saveSettings
    // 直接读 $('set-word-lyrics').checked，删掉就抛 null 异常，整个设置面板都会打不开。
    ['set-close-tray', 'set-autostart', 'set-word-lyrics'].forEach(function (id) {
      const input = document.getElementById(id);
      if (input) hideEl(input.closest('label') || input.parentElement);
    });
    const cachePath = document.getElementById('set-cache-path');
    if (cachePath) {
      const row = cachePath.closest('.setting-row');
      if (row) hideEl(row);
      else hideEl(cachePath.parentElement);
    }

    // 音频输出设备菜单（安卓由系统音频路由接管）
    const audioDev = document.getElementById('audio-device-menu');
    if (audioDev) hideEl(audioDev);

    // 拖拽导入提示（安卓只能走 SAF 选目录）
    document.querySelectorAll('[data-drag-hint], .drop-hint').forEach(hideEl);
  }

  let mediaBaseTries = 0;

  // ---------------- 1.0.4 触屏交互改造 ----------------
  // 说明：app.js 是桌面版逐字复用的，安卓的语义差异全部在这一层"接管"，不改 app.js。

  const HEART_PATH = 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';
  const ICON_CLOSE = '✕';

  function curTrack() {
    try {
      if (typeof S !== 'undefined' && S.current >= 0 && S.current < S.tracks.length) return S.tracks[S.current];
    } catch (e) {}
    return null;
  }

  function toastBox(msg) {
    try {
      if (typeof toast === 'function') { toast(msg); return; }
    } catch (e) {}
    let box = document.getElementById('mb-toast');
    if (!box) {
      box = document.createElement('div');
      box.id = 'mb-toast';
      document.body.appendChild(box);
    }
    box.textContent = msg;
    box.classList.add('show');
    clearTimeout(box._t);
    box._t = setTimeout(function () { box.classList.remove('show'); }, 2000);
  }

  // ---- 1) 歌词调节面板：EQ 按钮改开这个，把右侧那根调节轨整根搬进来 ----
  let railHome = null;

  function ensureMixPanel() {
    if (document.getElementById('mb-mix')) return;
    const wrap = document.createElement('div');
    wrap.id = 'mb-mix';
    wrap.hidden = true;
    wrap.innerHTML =
      '<div class="mb-mix-card">' +
        '<div class="mb-mix-head"><b>歌词调节</b>' +
          '<button type="button" class="mb-mix-close" aria-label="关闭">' + ICON_CLOSE + '</button>' +
        '</div>' +
        '<div class="mb-mix-body" id="mb-mix-body"></div>' +
        '<div class="mb-mix-tip">单/双列词间距 · 歌词快慢（±0.1 秒，每首单独记）· 歌词字号</div>' +
      '</div>';
    document.body.appendChild(wrap);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) closeMixPanel(); });
    wrap.querySelector('.mb-mix-close').addEventListener('click', function (e) {
      e.stopPropagation();
      closeMixPanel();
    });
  }

  function openMixPanel() {
    ensureMixPanel();
    const body = document.getElementById('mb-mix-body');
    const rail = document.querySelector('.pf-spacing-panel');
    if (rail && body) {
      if (!railHome) railHome = { parent: rail.parentNode, next: rail.nextSibling };
      if (rail.parentNode !== body) body.appendChild(rail);
      rail.classList.add('mb-mix-rail');
    }
    const wrap = document.getElementById('mb-mix');
    wrap.hidden = false;
  }

  function closeMixPanel() {
    const rail = document.querySelector('.pf-spacing-panel');
    if (rail && railHome && railHome.parent) {
      railHome.parent.insertBefore(rail, railHome.next && railHome.next.parentNode === railHome.parent ? railHome.next : null);
      rail.classList.remove('mb-mix-rail');
    }
    const wrap = document.getElementById('mb-mix');
    if (wrap) wrap.hidden = true;
  }

  // ---- 2) 底栏收藏键（跟专辑页 #pf-fav 同一套图标/状态）----
  function favSvg() {
    return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
      '<path d="' + HEART_PATH + '"/></svg>';
  }

  function syncFavBtn() {
    const btn = document.getElementById('mb-fav');
    if (!btn) return;
    let fav = false;
    try {
      const t = curTrack();
      if (t && typeof isFavorite === 'function') fav = !!isFavorite(t.path);
    } catch (e) {}
    const svg = btn.querySelector('svg');
    if (svg) {
      svg.setAttribute('fill', fav ? 'currentColor' : 'none');
      btn.classList.toggle('mb-fav-on', fav);
      btn.title = fav ? '取消收藏' : '收藏';
    }
    btn.disabled = !curTrack();
    btn.style.opacity = curTrack() ? '' : '0.4';
  }

  function installFavBtn() {
    if (document.getElementById('mb-fav')) return;
    const play = document.getElementById('btn-play');
    if (!play) return;
    // 位置：播放键右侧一组（对应专辑页「播放键右边那排控制键」，收藏在专辑页右侧独立一组，
    // 这里跟着下一首后面，和专辑页的相对次序一致）
    const next = document.getElementById('btn-next');
    const btn = document.createElement('button');
    btn.id = 'mb-fav';
    btn.className = 'ctl';
    btn.title = '收藏';
    btn.innerHTML = favSvg();
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      const t = curTrack();
      if (!t) { toastBox('还没有在播放的歌曲'); return; }
      try {
        if (typeof toggleFavorite === 'function') toggleFavorite(t.path);
        if (typeof isFavorite === 'function' && !isFavorite(t.path)) toastBox('已取消收藏');
        else toastBox('已收藏');
      } catch (err) {}
      syncFavBtn();
    });
    if (next && next.parentElement) next.after(btn);
    else play.after(btn);
    syncFavBtn();
  }

  // ---- 3) 歌单/列表：单击播放，单击歌手/专辑进筛选 ----
  function installListClicks() {
    const list = document.getElementById('track-list');
    if (!list || list.dataset.mbClick) return;
    list.dataset.mbClick = '1';
    list.addEventListener('click', function (e) {
      // Ctrl/Shift 多选是桌面语义，保留原生处理
      if (e.ctrlKey || e.shiftKey || e.metaKey) return;
      const row = e.target.closest('.track-row');
      if (!row) return;
      // 行内按钮（收藏/歌单/播放/下一首）自己处理
      if (e.target.closest('.row-actions')) return;
      const idx = Number(row.dataset.idx);
      const t = S.tracks[idx];
      if (!t) return;

      // 1.0.17：点歌手 / 专辑格子不再跳筛选，一律当作「播放这一行」。
      // app.js 里 t-album 自带一个 click 监听（会 toggleTrackFilter 跳筛选）、t-artist 是双击筛选，
      // 这里在捕获阶段 stopPropagation，事件到不了行内那两个监听，只走播放
      const isMetaCell = !!e.target.closest('.t-artist, .t-album');
      if (isMetaCell) {
        e.stopPropagation();
        e.preventDefault();
        // 双击会被拆成两次 click：400ms 内重复点同一首不重复触发，免得自己把自己暂停
        const nowT = Date.now();
        if (idx === lastListClickIdx && nowT - lastListClickAt < 400) return;
        lastListClickIdx = idx;
        lastListClickAt = nowT;
      }

      // 单击 = 播放（桌面是双击，触屏上双击容易误操作）
      if (t.isPlaceholder) { toastBox('本地无此歌曲，无法播放'); return; }
      if (t.isOnline) return;
      if (typeof playAt === 'function') playAt(idx);
    }, true);

    // 歌手格子桌面版是「双击筛选」，同样拦掉，避免双击变跳页
    list.addEventListener('dblclick', function (e) {
      if (!e.target.closest('.t-artist, .t-album')) return;
      e.stopPropagation();
      e.preventDefault();
    }, true);
  }

  let lastListClickIdx = -1;
  let lastListClickAt = 0;

  // ---- 4) 跳浏览器前先确认 ----
  function confirmJump(url) {
    return new Promise(function (resolve) {
      const mask = document.createElement('div');
      mask.id = 'mb-confirm';
      const host = (function () {
        try { return new URL(url).host; } catch (e) { return ''; }
      })();
      mask.innerHTML =
        '<div class="mb-confirm-card">' +
          '<div class="mb-confirm-title">要在浏览器里打开吗？</div>' +
          '<div class="mb-confirm-url">' + (host || url || '') + '</div>' +
          '<div class="mb-confirm-btns">' +
            '<button type="button" class="mb-btn" data-act="cancel">留在 App</button>' +
            '<button type="button" class="mb-btn primary" data-act="ok">去浏览器</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(mask);
      function done(ok) {
        mask.remove();
        resolve(ok);
      }
      mask.addEventListener('click', function (e) {
        if (e.target === mask) return done(false);
        const act = e.target.closest('[data-act]');
        if (!act) return;
        done(act.dataset.act === 'ok');
      });
    });
  }

  function wrapExternal(url) {
    if (!url) return Promise.resolve(false);
    return confirmJump(url).then(function (ok) {
      if (!ok) return false;
      return nativeCall('openExternal', { url: url }).then(function () { return true; }).catch(function () { return true; });
    });
  }

  // ---- 5) 全部装好（必须在 app.js 建完 DOM 之后跑）----
  function adaptTouchUI() {
    installFavBtn();
    installListClicks();

    // 播放页右下角：桌面版那个 F11 全屏键在手机上没意义，藏掉（音量条在 CSS 里加长）
    // 注意别藏错：1.0.14 我们在左下角新加的沉浸全屏键是 mb-pf-fs，这个是桌面版的 pf-fs
    const fs = document.getElementById('pf-fs');
    if (fs) fs.style.display = 'none';

    // 均衡器（1.0.6 起彻底去掉）：两个入口（底栏 btn-eq / 播放页 pf-eq）都藏掉，
    // 只留 CSS 隐藏，app.js 的原监听器不去碰，避免动了共享代码
    ['btn-eq', 'pf-eq'].forEach(function (id) {
      const btn = document.getElementById(id);
      if (btn) { btn.style.display = 'none'; btn.setAttribute('aria-hidden', 'true'); }
    });

    // 播放页中间组去掉「均衡器」后剩 6 个按钮（左 3 / 右 2），播放键就不在几何中心了。
    // 补一个等宽的隐形占位把左右配平，播放键重新落在窗口正中（平板上一眼就能看出来歪）。
    const pfPlay = document.getElementById('pf-play');
    const pfCenter = pfPlay && pfPlay.parentElement;
    if (pfCenter && !document.getElementById('mb-pf-spacer')) {
      const spacer = document.createElement('span');
      spacer.id = 'mb-pf-spacer';
      spacer.setAttribute('aria-hidden', 'true');
      spacer.style.cssText = 'display:inline-block;height:1px;visibility:hidden;';
      pfCenter.appendChild(spacer);
    }

    // 「词」按钮 + 顶部歌词条：1.0.7 整体下线（那条灰带用户觉得丑，直接去掉）。
    // 按钮也就没了用途，一起藏掉；桌面版的三档模式菜单同样永久隐藏。
    const lyricBtn = document.getElementById('btn-desktop-lyric');
    if (lyricBtn) { lyricBtn.style.display = 'none'; lyricBtn.setAttribute('aria-hidden', 'true'); }
    // 1.0.9：列表页（歌单页）的「歌词」按钮也一起去掉——它的歌词面板交给播放页，
    // 页脚那排只留静音和音量，别再挤掉音量条的位置。
    const lyricsBtn = document.getElementById('btn-lyrics');
    if (lyricsBtn) { lyricsBtn.style.display = 'none'; lyricsBtn.setAttribute('aria-hidden', 'true'); }
    const lyricsPanel = document.getElementById('lyrics-panel');
    if (lyricsPanel) { lyricsPanel.hidden = true; lyricsPanel.style.display = 'none'; }
    const dlm = document.getElementById('desktop-lyric-menu');
    if (dlm) { dlm.hidden = true; dlm.style.display = 'none'; }
    // 老配置里可能还留着 desktopLyric: 'taskbar'，启动就压成 off，别让 app.js 再去挂悬浮条
    try {
      if (typeof S !== 'undefined' && S.settings && S.settings.desktopLyric && S.settings.desktopLyric !== 'off') {
        S.settings.desktopLyric = 'off';
      }
    } catch (e) {}
    nativeCall('topLyricHide', {}).catch(function () {});

    // 1.0.9：角落版本号（用户要求"在某一个角落能看到当前版本"）。
    // 挂在左侧栏最底部（sticky，滚动时不跑），小字、低对比，不抢视线。
    // 设置面板标题后面那枚 #mb-ver-chip 也在这里同步，别让它一直是写死的旧号。
    try {
      const ver = String(mb.version || '').replace(/-android$/, '') || '1.0.1';
      const chip = document.getElementById('mb-ver-chip');
      if (chip) chip.textContent = (MB_IS_PHONE ? '手机端 ' : '平板端 ') + ver;
      if (!document.getElementById('mb-corner-ver')) {
        const box = document.createElement('div');
        box.id = 'mb-corner-ver';
        box.textContent = (MB_IS_PHONE ? '手机端 v' : '平板端 v') + ver;
        box.title = 'MusicSMX ' + (MB_IS_PHONE ? '手机端 ' : '平板端 ') + ver;
        const sb = document.getElementById('sidebar');
        if (sb) sb.appendChild(box);
        else (document.getElementById('app') || document.body).appendChild(box);
      }
    } catch (e) {}

    // 外链：拦截 mb.openExternal 与 window.open
    if (mb && mb.openExternal && !mb._mbWrapped) {
      mb._mbWrapped = true;
      mb.openExternal = function (url) { return wrapExternal(url); };
    }
    if (!window._mbOpenWrapped) {
      window._mbOpenWrapped = true;
      window.open = function (url) {
        if (!url) return null;
        wrapExternal(String(url));
        return null;
      };
    }
  }

  function ensureMediaBase() {
    if (MEDIA.ready) return;
    mediaBaseTries++;
    nativeCall('getMediaBase').then(function (r) {
      if (r && r.base) {
        MEDIA.base = r.base;
        MEDIA.token = r.token || '';
        MEDIA.ready = true;
        console.log('[mb] media base =', r.base);
      } else if (mediaBaseTries < 40) {
        setTimeout(ensureMediaBase, 300);
      }
    }).catch(function (e) {
      // Capacitor 注入存在竞态：native-bridge 还没跑起来时这里会失败，退避重试即可
      if (mediaBaseTries < 40) setTimeout(ensureMediaBase, 300);
      else console.warn('[mb] getMediaBase failed', e);
    });
  }

  /** 启动时主动拉一次真实 insets：原生 push 可能打在还没加载完的页面上而丢掉 */
  function pullInsets() {
    nativeCall('getInsets', {}).then(function (r) {
      if (!r) return;
      window.__mbInsets(r.top, r.right, r.bottom, r.left, mbInsets.extraTop);
      console.log('[mb] insets', JSON.stringify(r));
    }).catch(function () {});
  }

  /**
   * 均衡器静音兜底。
   * 1.0.6 时这里是「强制把 EQ 关掉」——因为本地音频是跨源流，接进 Web Audio 会被判 tainted，
   * Chromium 把输出直接静音，表现就是「在播但没声」。
   * 1.0.35 起 MediaServer 回了 CORS 头、渲染层给 <audio> 标了 crossOrigin=anonymous，
   * 链路是干净的，正常启用不会再静音，所以**不再强制关闭**。
   * 这里只保留一条兜底：AudioContext 被系统挂起时，等用户第一次碰屏幕再 resume
   *（Web Audio 需要手势才能起跑）。
   */
  function guardEqSilence() {
    try {
      if (typeof eq === 'undefined' || !eq) return;
      try {
        if (eq.ctx && eq.ctx.state !== 'running' && !guardEqSilence._hooked) {
          guardEqSilence._hooked = true;
          const resume = function () { try { eq.ctx.resume(); console.log('[mb] eq ctx resumed'); } catch (e) {} };
          document.addEventListener('touchstart', resume, { once: true, passive: true });
          document.addEventListener('pointerdown', resume, { once: true });
        }
      } catch (e) {}
    } catch (e) {}
  }

  // ---------------- 1.0.12/1.0.13：列表行左侧缩略封面 ----------------
  // 只留 96px 小图（约 3~5KB），不把原图塞进 WebView。取图顺序按「最快出图」排：
  //  1) 磁盘上已有的专辑缩略图（key = alb:歌手|专辑）—— 重启后第一批全靠它，零网络；
  //  2) 联网「快枪」搜索（online.js 的 searchCoverFast：五个源并发抢 + 3.2s 预算），
  //     并且直接下源给的 thumbUrl（200/300px），不再下 600~800 的大图；
  //  3) 前面都没出图，才去读文件内嵌封面（实测这批曲库基本没有内嵌封面，只是兜底）；
  //  搜不到的专辑写入负缓存（localStorage，7 天），下次启动不再浪费请求。
  const THUMB = {
    mem: new Map(),        // albumKey -> dataUrl
    missFile: new Set(),   // path -> 内嵌封面确认没有
    jobs: new Map(),       // albumKey -> job（同一专辑只跑一次）
    dead: new Set(),       // 本次运行「连续 3 次」都拿不到的专辑，别再重排
    fails: new Map(),      // albumKey -> 本次运行失败次数（1.0.22：失败可重排，不再一次就拉黑）
    nextAt: new Map(),     // albumKey -> 下次允许重排的时间（退避冷却，别一失败就立刻重打接口）
    tries: 3,              // 同一张专辑最多试几次
    backoff: 12000,        // 重试间隔基数（第 n 次失败等 n×backoff；一次 job 里已含精搜，所以不用等那么久）
    persist: new Set(),    // 已经用 app.js 的单曲封面顶过专辑缩略图的 key（别重复写盘）
    queue: [],
    inflight: 0,
    max: 8,                // 1.0.22：并发路数。原本 4，一度降到 3 是为了绕开「下载全挂」引发的空转，
                           // 但真正的元凶是酷我图床 https 握手失败（改 http 后 dlFail=0），
                           // 于是放开到 8：一屏 33 张图从 20s+ 压到 10s 左右。
    scrollAt: 0,           // 最近一次用户滚动时间（滚动中不做预取，免得把可见区的队排到后面）
    fp: new Map(),         // 1.0.22：缩略图指纹 → 占用它的专辑 key（用来揪「多张专辑同一张图」的通用占位图）
    weak: new Set(),       // 1.0.22：目前行上贴的是「占位/共用图」的专辑 key（还没等到真封面）
    neg: {},
    negLoaded: false,
  };

  function loadThumbNeg() {
    if (THUMB.negLoaded) return;
    THUMB.negLoaded = true;
    try {
      const raw = localStorage.getItem('mb_thumb_neg_v3');
      THUMB.neg = raw ? JSON.parse(raw) : {};
    } catch (e) { THUMB.neg = {}; }
  }

  function saveThumbNeg() {
    try { localStorage.setItem('mb_thumb_neg_v3', JSON.stringify(THUMB.neg)); } catch (e) {}
  }

  function negTs(rec) {
    if (typeof rec === 'number') return rec;             // 老格式：直接存的时间戳
    return rec && rec.t ? rec.t : 0;
  }

  function negCount(rec) {
    if (typeof rec === 'number') return 1;
    return rec && rec.n ? rec.n : 1;
  }

  function markThumbNeg(key) {
    loadThumbNeg();
    // 只失败一次不算「这专辑没封面」——网络抖一下就永久拉黑，歌单页会一直缺图。
    // 记次数，连着失败 3 次才真正跳过。
    const prev = THUMB.neg[key];
    THUMB.neg[key] = { n: negCount(prev) + 1, t: Date.now() };
    // 负缓存别无限长，超过 300 条就清掉最旧的一半
    const keys = Object.keys(THUMB.neg);
    if (keys.length > 300) {
      keys.sort(function (a, b) { return negTs(THUMB.neg[a]) - negTs(THUMB.neg[b]); });
      for (let i = 0; i < 150; i++) delete THUMB.neg[keys[i]];
    }
    saveThumbNeg();
  }

  function clearThumbNeg(key) {
    loadThumbNeg();
    if (THUMB.neg[key]) { delete THUMB.neg[key]; saveThumbNeg(); }
  }

  function thumbNegFresh(key) {
    loadThumbNeg();
    const rec = THUMB.neg[key];
    if (!rec) return false;
    // 1.0.20：7 天太久 —— 网络抖三下就把一张专辑封了 7 天，发如雪这种就是被这么坑掉的。
    // 1.0.22：改 6 小时，并且换了存储键（mb_thumb_neg_v3）—— 老记录全是"失败一次就拉黑"时代留下的，
    //         留着只会让用户升级后还是那批歌没图。
    return (Date.now() - negTs(rec) < 6 * 3600 * 1000) && negCount(rec) >= 3;
  }

  function thumbBox(row) {
    let box = row.querySelector('.mb-row-cover');
    if (!box) {
      box = document.createElement('div');
      box.className = 'mb-row-cover';
      box.innerHTML = '<span class="mb-cover-ph">&#9835;</span>';
      row.insertBefore(box, row.firstChild);
    }
    return box;
  }

  function paintThumb(row, url, force) {
    const box = thumbBox(row);
    if (!force && box.dataset.ready === '1' && box.firstChild && box.firstChild.tagName === 'IMG') return;
    box.dataset.ready = '1';
    box.innerHTML = '';
    const img = document.createElement('img');
    img.decoding = 'async';
    img.src = url;
    box.appendChild(img);
  }

  function albumKeyOf(t) {
    // 1.0.18：键前面加版本号 —— 老版本有一批专辑缩略图抓到了「黑胶唱片」那种默认图
    // （酷狗/酷我 搜不到时塞的占位图），落盘后一直赢，行里永远显示那张假的。
    // 换个命名空间让老文件自然作废，重新按新规则抓一遍。
    return 'albv18:' + ((t.artist || '') + '|' + (t.album || t.title || '')).toLowerCase();
  }

  // ---------------- 1.0.19：左下角缩略封面「点即出图」 ----------------
  // 现象：点一首还没抓过封面的歌，左下角先闪一下渐变色 ♪ 占位，约 1 秒后才换成真封面。
  // 原因：app.js 的 updateNowPlaying() 只认 t.cover，而 t.cover 得等 fetchAndApplyCover()
  // 联网（或读本地封面文件）回来才赋值；可列表这边早就把这首歌的专辑缩略图抓在手里了。
  // 这里不改 app.js，只在「已知图」里挑一张先贴上去；app.js 的真封面晚到时会自己清空重画。
  function footerCoverEl() {
    return document.getElementById('cover');
  }

  function knownCoverFor(t) {
    if (!t) return null;
    if (t.cover) return { url: t.cover, from: 'track' };
    try {
      if (S.coverCache && S.coverCache.has(t.path)) return { url: S.coverCache.get(t.path), from: 'cache' };
    } catch (e) {}
    try {
      const mem = THUMB.mem.get(albumKeyOf(t));
      if (mem) return { url: mem, from: 'thumb' };
    } catch (e) {}
    // 行里已经画好的那张（当前曲一般在可见区内）
    try {
      const row = document.querySelector('.track-row[data-idx="' + S.current + '"]');
      const img = row && row.querySelector('.mb-row-cover img');
      if (img && img.getAttribute('src')) return { url: img.getAttribute('src'), from: 'row' };
    } catch (e) {}
    return null;
  }

  /** 当前曲的专辑图还不知道 → 插队到缩略图队列最前面，几百毫秒内就能贴上去 */
  function primeFooterThumb(t) {
    try {
      if (!t || !t.path) return;
      const key = albumKeyOf(t);
      if (THUMB.mem.has(key) || THUMB.dead.has(key)) return;
      const queued = THUMB.jobs.get(key);
      if (queued) {
        const i = THUMB.queue.indexOf(queued);
        if (i > 0) { THUMB.queue.splice(i, 1); THUMB.queue.unshift(queued); }
        return;
      }
      const job = { key: key, path: t.path, artist: t.artist || '', title: t.title || '', album: t.album || '' };
      THUMB.jobs.set(key, job);
      THUMB.queue.unshift(job);
      pumpThumbs();
    } catch (e) {}
  }

  function paintFooterCover() {
    try {
      const el = footerCoverEl();
      if (typeof S === 'undefined' || !S.tracks || S.current < 0) return;
      const cur = S.tracks[S.current];
      if (!el || !cur) return;
      const img = el.querySelector('img');
      // 已经有 app.js 贴的正式封面（没打 mbFast 标）→ 不动它
      if (img && img.dataset.mbFast !== '1') return;
      const best = knownCoverFor(cur);
      if (!best) { primeFooterThumb(cur); return; }
      if (img && img.dataset.mbFast === '1' && img.dataset.mbSrc === best.from) return;
      el.textContent = '';
      el.style.background = '';
      const nimg = document.createElement('img');
      nimg.dataset.mbFast = '1';
      nimg.dataset.mbSrc = best.from;
      nimg.decoding = 'async';
      nimg.src = best.url;
      el.appendChild(nimg);
    } catch (e) {}
  }

  /** 把「点即出图」的几个入口挂上：updateNowPlaying 包装 + 封面区 DOM 变化监听 */
  function installFooterCoverFast() {
    try {
      const el = footerCoverEl();
      if (el && !el.dataset.mbObs) {
        el.dataset.mbObs = '1';
        // 兜底：不管 app.js 从哪条路径重画左下角（切歌/换主题/清空），只要画成占位就补一张已知图
        new MutationObserver(function () { paintFooterCover(); }).observe(el, { childList: true });
      }
      if (typeof window.updateNowPlaying === 'function' && !window.__mbNpWrapped) {
        const origNp = window.updateNowPlaying;
        window.updateNowPlaying = function () {
          const r = origNp.apply(this, arguments);
          paintFooterCover();
          return r;
        };
        window.__mbNpWrapped = true;
      } else if (!window.__mbNpWrapped) {
        // 函数还没挂到 window 上（app.js 尚未跑完）：稍后再试
        setTimeout(installFooterCoverFast, 300);
      }
    } catch (e) {}
  }

  /** 1.0.20：手动重抓某首（长按左下角封面触发）—— 清负缓存/失效标记，再走一遍正常流程 */
  function forceRefetchCover(t) {
    try {
      if (!t || !t.path) return;
      const key = albumKeyOf(t);
      loadThumbNeg();
      if (THUMB.neg[key]) { delete THUMB.neg[key]; saveThumbNeg(); }
      THUMB.dead.delete(key);
      THUMB.mem.delete(key);
      try { if (S.coverCache) S.coverCache.delete(t.path); } catch (e) {}
      try { t.cover = null; } catch (e) {}
      try { toastBox('正在重新抓这张封面…'); } catch (e) {}
      primeFooterThumb(t);
      // app.js 的高分辨率封面也让它重来一次
      try {
        if (typeof window.fetchAndApplyCover === 'function') window.fetchAndApplyCover(t, true);
        else if (typeof fetchAndApplyCover === 'function') fetchAndApplyCover(t, true);
      } catch (e) {}
    } catch (e) {}
  }

  /** 长按左下角封面 = 重抓当前这首的封面（小米平板没有长按菜单，这样最顺手） */
  function installFooterRefetch() {
    try {
      const el = footerCoverEl();
      if (!el || el.dataset.mbRefetch) return;
      el.dataset.mbRefetch = '1';
      let timer = 0;
      const cancel = function () { if (timer) { clearTimeout(timer); timer = 0; } };
      el.addEventListener('pointerdown', function () {
        cancel();
        timer = setTimeout(function () {
          timer = 0;
          try {
            if (typeof S === 'undefined' || S.current < 0) return;
            forceRefetchCover(S.tracks[S.current]);
          } catch (e) {}
        }, 650);
      });
      ['pointerup', 'pointercancel', 'pointermove', 'pointerleave'].forEach(function (ev) {
        el.addEventListener(ev, cancel, { passive: true });
      });
    } catch (e) {}
  }

  function rowTrack(row) {
    try {
      const idx = parseInt(row.dataset.idx, 10);
      if (isNaN(idx) || typeof S === 'undefined' || !S.tracks) return null;
      const t = S.tracks[idx];
      if (!t || !t.path || t.isOnline) return null;
      return t;
    } catch (e) { return null; }
  }

  /** 把任意尺寸的封面 dataUrl 居中裁方缩到 size，返回 JPEG dataUrl */
  function downscaleCover(dataUrl, size) {
    return new Promise(function (resolve) {
      try {
        const img = new Image();
        img.onload = function () {
          try {
            const c = document.createElement('canvas');
            c.width = size;
            c.height = size;
            const g = c.getContext('2d');
            const side = Math.min(img.width, img.height);
            g.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
            resolve(c.toDataURL('image/jpeg', 0.78));
          } catch (e) { resolve(null); }
        };
        img.onerror = function () { resolve(null); };
        img.src = dataUrl;
      } catch (e) { resolve(null); }
    });
  }

  // ===== 1.0.18：识别「占位/默认封面」 =====
  // 有些源（酷狗/酷我之类）搜不到专辑时会返回一张通用的「黑胶唱片」占位图：
  // 大面积近白底 + 中间一圈很暗的唱片。真封面几乎不会有这种配色（实测真封面
  // whiteFrac≈0.01 / center≈160，那张黑胶 whiteFrac≈0.20 / center≈64），
  // 所以用「近白像素占比 > 12% 且 中心亮度 < 110」来判定。
  function looksLikeDefaultCover(dataUrl) {
    return new Promise(function (resolve) {
      try {
        const img = new Image();
        img.onload = function () {
          try {
            const N = 32;
            const c = document.createElement('canvas');
            c.width = N; c.height = N;
            const g = c.getContext('2d');
            g.drawImage(img, 0, 0, N, N);
            const d = g.getImageData(0, 0, N, N).data;
            let white = 0, total = 0, cs = 0, cn = 0;
            for (let y = 0; y < N; y++) {
              for (let x = 0; x < N; x++) {
                const k = (y * N + x) * 4;
                const r = d[k], gg = d[k + 1], b = d[k + 2];
                if (r > 235 && gg > 235 && b > 235) white++;
                total++;
                if (x > N * 0.32 && x < N * 0.68 && y > N * 0.32 && y < N * 0.68) {
                  cs += (r + gg + b) / 3; cn++;
                }
              }
            }
            const whiteFrac = white / total;
            const center = cn ? cs / cn : 255;
            resolve(whiteFrac > 0.12 && center < 110);
          } catch (e) { resolve(false); }
        };
        img.onerror = function () { resolve(false); };
        img.src = dataUrl;
      } catch (e) { resolve(false); }
    });
  }

  // 联网取缩略图：快枪搜索 → 下 thumbUrl（小图）→ canvas 缩到 96px → 写盘
  //   顺带把各阶段失败记到 window.__thumbStats，方便在真机上直接查「到底卡在哪一步」
  const THUMB_STATS = { ok: 0, searchFail: 0, dlFail: 0, smallFail: 0, defaultImg: 0, genericImg: 0, timeout: 0, drop: 0, weakMemoHit: 0, failLog: [] };
  try { window.__thumbStats = THUMB_STATS; } catch (e) {}
  // 1.0.25 调试钩子（真机取证用，不影响功能）
  try { window.__mbThumbState = function () { return { weak: THUMB.weak.size, mem: THUMB.mem.size, fails: THUMB.fails.size, fp: THUMB.fp.size }; }; } catch (e) {}
  function thumbFail(key, stage) {
    THUMB_STATS[stage]++;
    if (THUMB_STATS.failLog.length < 30) THUMB_STATS.failLog.push(stage + ':' + key);
  }

  // ===== 1.0.22：揪出「多张专辑共用同一张图」的通用占位图 =====
  // 源站搜不到封面时会塞一张通用的唱片图（酷狗/酷我/网易云都给，而且往往是同一张）。
  // 1.0.18 的白底判据抓不住全部（实测有 whiteFrac=0、中心亮度 13 的深色唱片图）。
  // 更硬的办法：同一张缩略图如果出现在第二张「不同专辑」上，它就不可能是真封面。
  // 但它比「一片空白 ♪」还是好看 —— 所以当「弱图」先顶上去（不落盘、标记 THUMB.weak），
  // 后台继续按 12s/24s 退避找真封面，找到了再整块换掉（见 syncRowCover / forceRepaintKey）。
  function coverFp(small) { return small.length + ':' + small.slice(-64); }

  // ===== 1.0.25：把「这张是通用占位图」「这张只有弱图」跨启动记住 =====
  // 用户反馈：杀掉进程再打开、翻歌单的时候，会看到又在网络下载一批封面。
  // 根因有两层：
  //   ① 通用图指纹（THUMB.fp）只在内存里 —— 冷启动后第一张撞上通用图的专辑会被当成"真封面"落盘，
  //      而且别的专辑又要重新联网才能再次认出它是通用图；
  //   ② 弱图（占位/共用图）不落盘、每次启动 mem 都是空的，这些专辑**每次启动都会重新联网搜一遍**，
  //      搜到的还是同一张占位图，日复一日。
  // 所以：已知通用图指纹落 localStorage；弱图也落盘（键 `<专辑key>|weak`），并记一个 72 小时的时间戳，
  // 期内直接读盘贴图、零网络；到期再试一次（万一哪天源站补了真封面）。
  const GENERIC_FP_KEY = 'mb_generic_fp_v1';
  const WEAK_MEMO_KEY = 'mb_thumb_weak_v1';
  const WEAK_TTL = 72 * 3600 * 1000;
  let genericFps = null;
  let genericDirty = false;
  let genericTimer = 0;
  let weakMemo = null;
  let weakDirty = false;
  let weakTimer = 0;

  function loadGenericFps() {
    if (genericFps) return genericFps;
    try { genericFps = new Set(JSON.parse(localStorage.getItem(GENERIC_FP_KEY) || '[]')); }
    catch (e) { genericFps = new Set(); }
    genericFps.forEach(function (fp) { if (!THUMB.fp.get(fp)) THUMB.fp.set(fp, ''); });
    return genericFps;
  }
  function saveGenericFpsSoon() {
    genericDirty = true;
    if (genericTimer) return;
    genericTimer = setTimeout(function () {
      genericTimer = 0;
      if (!genericDirty) return;
      genericDirty = false;
      try { localStorage.setItem(GENERIC_FP_KEY, JSON.stringify(Array.from(genericFps).slice(-500))); } catch (e) {}
    }, 3000);
  }
  function loadWeakMemo() {
    if (weakMemo) return weakMemo;
    try { weakMemo = JSON.parse(localStorage.getItem(WEAK_MEMO_KEY) || '{}') || {}; }
    catch (e) { weakMemo = {}; }
    return weakMemo;
  }
  function saveWeakMemoSoon() {
    weakDirty = true;
    if (weakTimer) return;
    weakTimer = setTimeout(function () {
      weakTimer = 0;
      if (!weakDirty) return;
      weakDirty = false;
      try { localStorage.setItem(WEAK_MEMO_KEY, JSON.stringify(weakMemo)); } catch (e) {}
    }, 3000);
  }
  /** 这张专辑 72 小时内是不是「只有弱图」 */
  function weakMemoFresh(key) {
    const m = loadWeakMemo()[key];
    const now = Date.now();
    if (!m) return false;
    if (now - m > WEAK_TTL) return false;
    return true;
  }
  function setWeakMemo(key, ts) {
    const m = loadWeakMemo();
    m[key] = ts || Date.now();
    const keys = Object.keys(m);
    if (keys.length > 1200) {
      keys.sort(function (a, b) { return m[a] - m[b]; });
      for (let i = 0; i < Math.floor(keys.length / 2); i++) delete m[keys[i]];
    }
    saveWeakMemoSoon();
  }
  function clearWeakMemo(key) {
    const m = loadWeakMemo();
    if (m[key]) { delete m[key]; saveWeakMemoSoon(); }
  }

  function coverIsGeneric(key, small) {
    const fp = coverFp(small);
    loadGenericFps();
    // ① 以前就认定过是通用图 → 不用再等第二张专辑来撞
    if (genericFps.has(fp)) return true;
    const prev = THUMB.fp.get(fp);
    if (prev !== undefined && prev !== key) {
      // ② 这张图被另一张专辑用过了 → 判定为通用图，并把它记进跨启动的黑名单
      genericFps.add(fp);
      THUMB.fp.set(fp, '');
      saveGenericFpsSoon();
      return true;
    }
    if (THUMB.fp.size > 900) { THUMB.fp.clear(); genericFps.forEach(function (f) { THUMB.fp.set(f, ''); }); }
    THUMB.fp.set(fp, key);
    return false;
  }

  /** 某专辑拿到真图了 → 把已经贴上「弱图」的行强制重画一遍 */
  function forceRepaintKey(key) {
    try {
      const url = THUMB.mem.get(key);
      if (!url) return;
      const rows = document.querySelectorAll('#track-list .track-row');
      for (let i = 0; i < rows.length; i++) {
        if (rows[i].dataset.mbCoverKey === key) {
          paintThumb(rows[i], url, true);
          rows[i].dataset.mbCoverFrom = 'thumb';
        }
      }
    } catch (e) {}
  }

  function fetchThumbOnline(job) {
    return new Promise(function (resolve) {
      const O = window.__online;
      let auto = true;
      try { auto = S && S.settings ? S.settings.autoCover !== false : true; } catch (e) {}
      if (!O || !auto) { resolve(null); return; }
      // 1.0.22 实测：一次 job 里「快枪失败立刻精搜」会让单张专辑耗时翻十倍（精搜是源×变体串行），
      // 排在后面的行反而更晚出图（冷缓存滚屏时出现过「一屏 33 行只出 1 张」）。
      // 所以退回到「第一次快枪、第二次以后精搜」，只是把退避从 25s 收到 12s。
      const fast = O.searchCoverFast || O.searchCover;
      const search = (job.deep && typeof O.searchCover === 'function') ? O.searchCover : fast;
      if (typeof search !== 'function') { resolve(null); return; }
      job.fromWeakMemo = false;   // 真的开始联网了，弱图记忆命中的标记要清掉
      // 拿搜索结果的图地址 → 下载 → 缩 96 → 判占位图/共用图；weak=只能当临时占位
      const take = function (info) {
        const url = info && (info.thumbUrl || info.url);
        if (!url) return Promise.resolve(null);
        return O.downloadCover(url).then(function (dataUrl) {
          if (!dataUrl) { thumbFail(job.key, 'dlFail'); return null; }
          return downscaleCover(dataUrl, 96).then(function (small) {
            if (!small) return null;
            return looksLikeDefaultCover(small).then(function (isDefault) {
              const generic = coverIsGeneric(job.key, small);
              if (isDefault) THUMB_STATS.defaultImg++;
              if (generic) THUMB_STATS.genericImg++;
              return { url: small, weak: !!(isDefault || generic) };
            });
          });
        }).catch(function () { return null; });
      };
      search(job.artist, job.title, 2600, job.album).then(take).then(function (res) {
        if (res && res.url) {
          if (res.weak) {
            THUMB.weak.add(job.key);      // 弱图先顶上，不当真封面
            // 1.0.25：弱图也落盘（独立键），并记 72 小时内不再联网 —— 否则每次启动都会为这张专辑再搜一遍
            setWeakMemo(job.key);
            mb.saveThumb(job.key + '|weak', res.url).catch(function () {});
          } else {
            THUMB.weak.delete(job.key);
            clearWeakMemo(job.key);
            THUMB_STATS.ok++;
            mb.saveThumb(job.key, res.url).catch(function () {});
          }
          resolve(res.url);
        } else {
          thumbFail(job.key, 'searchFail');
          resolve(null);
        }
      }).catch(function () { thumbFail(job.key, 'searchFail'); resolve(null); });
    });
  }

  /** 1.0.22：失败退避重试（最多 3 次，间隔 12s / 24s） */
  function scheduleThumbRetry(job) {
    const n = (THUMB.fails.get(job.key) || 0) + 1;
    THUMB.fails.set(job.key, n);
    if (n >= THUMB.tries) {
      THUMB.dead.add(job.key);
      THUMB.nextAt.delete(job.key);
      markThumbNeg(job.key);      // 跨重启也记住，但 12 小时后会自己解禁
      thumbFail(job.key, 'drop');
      return;
    }
    const delay = THUMB.backoff * n;
    job.deep = true;   // 重试走精搜
    // 冷却期内的 key 不许被"扫一遍就重排"的定时任务立刻再派一次
    THUMB.nextAt.set(job.key, Date.now() + delay);
    setTimeout(function () {
      if (THUMB.dead.has(job.key)) return;
      // 已有「真图」就别再抢；只有弱图（占位/共用图）时继续找
      if (THUMB.mem.has(job.key) && !THUMB.weak.has(job.key)) return;
      THUMB.nextAt.delete(job.key);
      if (THUMB.jobs.has(job.key)) return;
      THUMB.jobs.set(job.key, job);
      if (THUMB.queue.indexOf(job) < 0) THUMB.queue.unshift(job);  // 重试也走优先位
      pumpThumbs();
    }, delay);
  }

  function runThumbJob(job) {
    THUMB.inflight++;
    let settled = false;
    let watchdog = 0;
    const done = function (url) {
      if (settled) return;
      settled = true;
      clearTimeout(watchdog);
      THUMB.inflight--;
      THUMB.jobs.delete(job.key);
      if (url) {
        if (THUMB.mem.size > 600) THUMB.mem.clear();
        THUMB.mem.set(job.key, url);
        const wasWeak = THUMB.weak.has(job.key);
        if (wasWeak) {
          // 先贴着占位/共用图，但真封面还没到手 → 继续退避重试（找到了 forceRepaintKey 会整块换掉）。
          // 例外：这张弱图是从 72 小时记忆里读出来的，本次就别再重试了，否则等于白记。
          if (!job.fromWeakMemo) scheduleThumbRetry(job);
        } else {
          clearThumbNeg(job.key);
          THUMB.fails.delete(job.key);
          if (wasWeak === false && THUMB.fp.size) forceRepaintKey(job.key);
        }
        // 1.0.19：刚拿到当前这首歌的专辑图 → 顺手把左下角那张占位图换掉
        try {
          if (typeof S !== 'undefined' && S.current >= 0 && job.key === albumKeyOf(S.tracks[S.current])) paintFooterCover();
        } catch (e) {}
      } else {
        // 1.0.22：失败不再"一次就拉黑"。用户反馈"有些歌不点它就不出图"，
        // 根因就是这里一次失败就把专辑塞进 dead、本次运行永不再试，
        // 只能等他点播放让 app.js 自己那条链路把封面补上来。
        // 改成：最多试 3 次，第 n 次失败后隔 n×25s 再排一次；3 次都空才真放弃。
        scheduleThumbRetry(job);
      }
      scheduleThumbPass();
      pumpThumbs();
    };
    // 1.0.22：看门狗。原来 fetchThumbOnline 里任何一步卡住（httpFetch 挂起、
    // 某首歌的封面接口不回包），inflight 就永远不还，pumpThumbs 卡在 max 上不再派活 ——
    // 表现就是"整个列表的缩略图突然集体不加载了"。22 秒还没结果就当失败，放回队列重试。
    watchdog = setTimeout(function () {
      if (settled) return;
      thumbFail(job.key, 'timeout');
      done(null);
    }, 22000);
    const tryFile = function () {
      if (THUMB.missFile.has(job.path)) { done(null); return; }
      mb.readThumb(job.path, 96).then(function (r) {
        if (r && r.ok && r.dataUrl) {
          done(r.dataUrl);
          mb.saveThumb(job.key, r.dataUrl).catch(function () {});
          return;
        }
        THUMB.missFile.add(job.path);
        done(null);
      }).catch(function () { done(null); });
    };
    const start = function () {
      // 1) 磁盘里已有的专辑缩略图
      mb.readThumb('', 96, job.key).then(function (r) {
        if (r && r.ok && r.dataUrl) { done(r.dataUrl); return; }
        // 2) 联网（负缓存里 6 小时内直接跳过，别再空跑一次搜索）
        if (thumbNegFresh(job.key)) { tryFile(); return; }
        fetchThumbOnline(job).then(function (url) {
          if (url) { done(url); return; }
          markThumbNeg(job.key);
          tryFile();
        }).catch(function () { tryFile(); });
      }).catch(function () { done(null); });
    };
    // 1.0.25：这张专辑 72 小时内只有「弱图」（占位/共用图）→ 直接读盘上的弱图贴上去，零网络。
    // 否则冷启动每翻到这几十上百张专辑都要重新联网搜一遍，还是同一张占位图。
    if (weakMemoFresh(job.key)) {
      mb.readThumb('', 96, job.key + '|weak').then(function (r) {
        if (r && r.ok && r.dataUrl) {
          THUMB.weak.add(job.key);
          THUMB_STATS.weakMemoHit++;
          job.fromWeakMemo = true;   // 记忆命中 → 本次不再退避重试
          done(r.dataUrl);
          return;
        }
        clearWeakMemo(job.key);   // 弱图文件不在了 → 正常重新抓
        job.fromWeakMemo = false;
        start();
      }).catch(function () { clearWeakMemo(job.key); job.fromWeakMemo = false; start(); });
      return;
    }
    start();
  }

  function pumpThumbs() {
    while (THUMB.inflight < THUMB.max && THUMB.queue.length) {
      const job = THUMB.queue.shift();
      if (!job) break;
      runThumbJob(job);
    }
  }

  function syncRowCover(row) {
    if (row.classList.contains('online-row')) return;
    const t = rowTrack(row);
    if (!t) return;
    const key = albumKeyOf(t);
    let box = row.querySelector('.mb-row-cover');
    if (row.dataset.mbCoverKey !== key) {
      row.dataset.mbCoverKey = key;
      delete row.dataset.mbCoverFrom;
      if (box) { box.dataset.ready = '0'; box.innerHTML = '<span class="mb-cover-ph">&#9835;</span>'; }
    }
    if (box && box.dataset.ready === '1' && row.dataset.mbCoverFrom === 'track') return;
    // 1.0.22：行上贴的是「弱图」（占位/共用图）→ 下面拿到真图要强制盖掉，不能因为 ready=1 就跳过
    const weak = THUMB.weak.has(key);
    // 1.0.14：页脚/海报页那边 app.js 自己联网拿到的封面（S.coverCache 按 path 存 dataUrl）
    // 也拿来给行用 —— 用户反馈「左下角有封面、列表里同一首却没图」就是这条路没接上：
    // 两条链路（行缩略图按「专辑」、app.js 封面色按「单曲」）各查各的。
    let cached = null;
    try { cached = S && S.coverCache ? S.coverCache.get(t.path) : null; } catch (e) {}
    // 顺手把这张图当「本专辑缩略图」落盘：同一专辑的其他首歌下次直接读盘，
    // 不用再各搜一次（app.js 是按单曲抓的，不落这张盘）
    if (cached && !THUMB.mem.has(key) && !THUMB.persist.has(key)) {
      THUMB.persist.add(key);
      downscaleCover(cached, 96).then(function (small) {
        if (small) { THUMB.mem.set(key, small); mb.saveThumb(key, small).catch(function () {}); }
      });
    }
    // 1.0.18：这首自己的封面（app.js 按单曲抓的真封面）永远优先，而且是「后到也要盖上去」——
    // 之前行先被专辑缩略图（有时还是黑胶占位图）画好了，后来 t.cover 到了也不重画，
    // 用户看到的就是「打上花火有封面却是张假唱片」
    if (t.cover && row.dataset.mbCoverFrom !== 'track') {
      paintThumb(row, t.cover, true);
      row.dataset.mbCoverFrom = 'track';
      THUMB.weak.delete(key);      // app.js 的单曲封面当「真图」，弱图标记作废
      return;
    }
    if (box && box.dataset.ready === '1' && !weak) return;
    const url = cached || THUMB.mem.get(key);
    if (url) {
      paintThumb(row, url, weak);
      row.dataset.mbCoverFrom = cached && !THUMB.mem.has(key) ? 'track' : 'thumb';
      return;
    }
    thumbBox(row);                              // 先占位，行高不抖
    if (THUMB.jobs.has(key) || THUMB.dead.has(key)) return;
    // 1.0.22：退避冷却中（这张专辑刚失败过），等冷却结束那支定时器自己重排，别在这儿空转
    if (THUMB.nextAt.has(key) && Date.now() < THUMB.nextAt.get(key)) return;
    // 滑动很快时一行只会被扫到一次，这时先别发请求（发了也是白花流量）；
    // 停住不动会有第二次扫描（见 scheduleThumbPass 里的补扫定时器），那时才排队。
    const seen = (parseInt(row.dataset.mbSeen, 10) || 0) + 1;
    row.dataset.mbSeen = String(seen);
    if (seen < 2) return;
    const job = { key: key, path: t.path, artist: t.artist || '', title: t.title || '', album: t.album || '' };
    THUMB.jobs.set(key, job);
    THUMB.queue.unshift(job);   // 1.0.22：可见行的队插到最前面（预取的在后面排队，别抢可见区的网速）
    pumpThumbs();
  }

  // 往下多抓一点：可见区域之后一小段提前排队，用户往下滑的时候不用等。
  // 1.0.22：原来「之后 30 首、队列上限 60」在滚动时会把队列灌满 —— 可见区那几十行反而排在预取后面，
  // 表现就是「滚下去一片 ♪，等半天才出图，点一下播放倒立刻有了」。收成：
  //   ① 只在用户停手 900ms 以上才预取；② 队列里还有活就先不加塞；③ 只预取 8 首、队列上限 10。
  function prefetchAhead(maxVisibleIdx) {
    if (typeof S === 'undefined' || !S.tracks || maxVisibleIdx < 0) return;
    if (Date.now() - THUMB.scrollAt < 900) return;
    if (THUMB.inflight + THUMB.queue.length > 3) return;
    const end = Math.min(S.tracks.length - 1, maxVisibleIdx + 8);
    let added = 0;
    for (let i = maxVisibleIdx + 1; i <= end; i++) {
      if (THUMB.queue.length >= 10 || added >= 8) break;
      const t = S.tracks[i];
      if (!t || !t.path || t.isOnline) continue;
      const key = albumKeyOf(t);
      if (THUMB.mem.has(key) || THUMB.jobs.has(key) || THUMB.dead.has(key) || thumbNegFresh(key)) continue;
      if (THUMB.nextAt.has(key) && Date.now() < THUMB.nextAt.get(key)) continue;
      THUMB.jobs.set(key, { key: key, path: t.path, artist: t.artist || '', title: t.title || '', album: t.album || '' });
      THUMB.queue.push(THUMB.jobs.get(key));
      added++;
    }
    pumpThumbs();
  }

  // 1.0.22：自己这条链路 3 次都没拿到的专辑，最后借 app.js 的单曲封面链路再要一次。
  // 用户描述的现象是「不点它就不出图，点一下播放立刻就有了」—— 播放走的是 app.js 的 fetchAndApplyCover
  // （按单曲、多个变体、更高预算），它拿到的图会写进 S.coverCache，这里下一轮扫描就能贴上行了。
  // 所以对 dead 的专辑，主动替它跑一次 app.js 那条路，等于「不用点播放也能补图」。
  const appCoverTried = new Set();
  function nudgeAppCover(row, limit) {
    if (limit.left <= 0) return;
    const t = rowTrack(row);
    if (!t || t.cover) return;
    if (!THUMB.dead.has(albumKeyOf(t))) return;
    if (appCoverTried.has(t.path)) return;
    try { if (S && S.coverCache && S.coverCache.has(t.path)) return; } catch (e) {}
    if (appCoverTried.size > 400) appCoverTried.clear();
    appCoverTried.add(t.path);
    limit.left--;
    try {
      if (typeof window.fetchAndApplyCover === 'function') window.fetchAndApplyCover(t);
      else if (typeof fetchAndApplyCover === 'function') fetchAndApplyCover(t);
    } catch (e) {}
  }

  let thumbRaf = 0;
  function scheduleThumbPass() {
    if (thumbRaf) return;
    thumbRaf = requestAnimationFrame(function () {
      thumbRaf = 0;
      try {
        const list = document.getElementById('track-list');
        if (!list) return;
        const rows = list.getElementsByClassName('track-row');
        let maxIdx = -1;
        let needAgain = false;
        const limit = { left: 2 };   // 每次扫描最多借 2 首，别把 app.js 那条路也打爆
        for (let i = 0; i < rows.length; i++) {
          syncRowCover(rows[i]);
          nudgeAppCover(rows[i], limit);
          if ((parseInt(rows[i].dataset.mbSeen, 10) || 0) < 2) needAgain = true;
          const idx = parseInt(rows[i].dataset.idx, 10);
          if (!isNaN(idx) && idx > maxIdx) maxIdx = idx;
        }
        prefetchAhead(maxIdx);
        // 第一次只算「看见过」不发请求；停住 350ms 后补扫一次，这时才真正去取图
        if (needAgain) setTimeout(scheduleThumbPass, 350);
      } catch (e) {}
    });
  }

  function installRowCovers() {
    if (installRowCovers._done) { scheduleThumbPass(); return; }
    const list = document.getElementById('track-list');
    if (!list) return;
    installRowCovers._done = true;
    loadThumbNeg();
    // 虚拟列表每次滚动都会增删行 → MutationObserver + rAF 合并，只处理可见的那几十行
    try {
      new MutationObserver(scheduleThumbPass).observe(list, { childList: true });
    } catch (e) {}
    list.addEventListener('scroll', function () { THUMB.scrollAt = Date.now(); scheduleThumbPass(); }, { passive: true });
    scheduleThumbPass();
    setTimeout(scheduleThumbPass, 600);
    setTimeout(scheduleThumbPass, 2000);
    // 1.0.14：封面可能是「晚到的」——app.js 联网补封面不经过我们的队列，
    // 它写进 S.coverCache 时列表不会有任何 DOM 变化可观察。低频补扫一遍，
    // 让这些晚到的封面自己贴上去（24 行而已，代价可以忽略）。
    setInterval(scheduleThumbPass, 2500);
  }

  // ============ 1.0.14：播放页（海报页）左下角全屏按钮 + 沉浸模式 ============
  // 沉浸态=只留「专辑封面 + 歌词」，顶栏返回键、播放控制、进度条、歌名歌手都收起来，
  // 封面与歌词各自放大到撑满画面（用户原话：只显示专辑封面和歌词，并进行一定程度的拉伸）。
  const FS_SVG_IN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  const FS_SVG_OUT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';

  function playerFullEl() { return document.getElementById('player-full'); }

  // 沉浸态刚切换完的静默期（时间戳）。见 setImmersive 里的说明。
  let IMMO_GUARD_UNTIL = 0;

  function isImmersive() {
    if (window.__mbNoImmersiveMode) return false;
    const pf = playerFullEl();
    return !!(pf && pf.classList.contains('pf-immo'));
  }

  // 1.0.35：这套沉浸全屏原本只有左下角那颗按钮能开。现在「海报页静置 5 秒」也要走同一条路
  // （用户原话：5 秒无操作的效果就是像左下角按钮点进去那样 —— 海报放大、歌词范围增加、隐藏系统状态栏），
  // 与其在 app.js 里再写一套 CSS，不如共用这一份，所以把入口暴露出去。
  // 退出口径：用户说「随便一点就可以退出沉浸式」，所以不再区分是自动开的还是手点开的 ——
  // 沉浸态下任何一次触摸/点击都直接退出（见 app.js 的 pfWake）。按钮在沉浸态里也一并藏掉，
  // 反正点哪儿都能出来，留着反而是块多余的补丁。
  // 封面 FLIP：布局一切换，封面除了变大还会横向挪位（普通态居中、沉浸态靠左），
  // 位置跳变没法用 transition 补间 —— 「先闪一下再放大」闪的就是位置那一下。
  // 做法：切布局前后各量一次 rect，用 transform 把封面"钉"回旧位置旧尺寸，
  // 再下一帧放成 none，让位移和缩放一起补间。纯合成层，不重排。
  // 起点 scale 是 <1（缩小显示），缩小时位图是下采样的，不会糊。
  // 1.0.35 第八版：改用 Material Motion 的 **Fade Through**，不再补间任何几何。
  // 前七版把「封面放大 + 歌词撑开 + 顶底栏收走」这一堆布局变化当成可以补间的量，
  // 结果每补一处就冒一处：位置瞬移（FLIP 修）、整块上移 34px（padding 过渡修）、
  // insets 在尾巴上弹（冻结修）、合成层撤销（transform identity 修）、歌词宽度
  // max-width:none 让 transition 直接失效（修）……越修越碎。
  // 根因就一句话：**布局重排不可补间**，折行、行高、居中位置都是重算出来的。
  // Material 官方对「两个版式差异大的视图之间」给的答案就是 Fade Through：
  // 旧画面压暗 → 换布局 → 新画面亮回来，全过程只动 opacity，纯合成层、零重排。
  // 深色背景下这一下像"眨眼"，比任何一次跳帧都干净。
  function fadeThrough(pf, run) {
    // 第十五版：动画进行中又来一次切换，**排队**而不是硬切。
    // 原来这里直接 run()，等于在淡入淡出跑到一半时把布局当场换掉 ——
    // 用户说的"来回切换时画面奇怪地重构"就是这一下：没有淡场掩护，
    // 封面从 196 直接跳成全屏、歌词从右栏跳成整屏，一帧之内面目全非。
    if (pf.__mbFading) { pf.__mbPending = run; return; }
    pf.__mbFading = true;
    // 注意：**不能给 #player-full 本身降 opacity**。它平时的底色是半透明的
    // （rgba(18,20,26,.12)），一降不透明度就会透出底下的曲目列表，
    // 录帧抓到的是"列表和播放页叠成一张"（用户之前否掉的"溶镜"就是这个观感）。
    //
    // 第十五版的改法：不再去淡内容层（.pf-body 里带着整屏封面，一淡就要把
    // 那张位图连同 blur 一起重新合成，实测每次切换必有一帧 50~120ms，全在 GPU 侧），
    // 改成**一块纯色遮板盖上去**。遮板是单层纯色，opacity 动画成本可以忽略；
    // 而布局切换、大图重绘这些重活全部发生在"遮板完全不透明"的那两帧里，看不见。
    // 观感跟原来的"暗一下再亮回来"一致，只是这次真的暗得下去、也真的盖得住。
    let shade = document.getElementById('pf-shade');
    if (!shade) {
      shade = document.createElement('div');
      shade.id = 'pf-shade';
      pf.insertBefore(shade, pf.firstChild);
    }
    // 第十五版二次修正：**不做满遮**。第一版盖到全不透明再撤，被用户判为
    // "整屏刷的一下"，比原来的卡顿更抢眼。既然 GPU 那头的重绘已经靠
    // "不淡内容层 + 关多余动画 + 层提升"解决了，这块遮板就只剩一个用处：
    // 把封面从 196 跳成 1400 高的那一下压一压。所以只压到 0.55、进 55ms、出 140ms，
    // 变成"轻轻一暗"，不再是一次黑屏。
    shade.style.cssText = 'position:absolute;inset:0;z-index:9;pointer-events:none;' +
      'background:#0a0c10;opacity:0;';
    const finish = function () {
      shade.style.transition = '';
      shade.style.opacity = '0';
      pf.__mbFading = false;
      if (pf.__mbPending) {
        const next = pf.__mbPending;
        pf.__mbPending = null;
        // 下一帧再跑，避免在同一个样式计算里套娃
        requestAnimationFrame(function () { next(); });
      }
    };
    shade.style.transition = 'opacity 55ms cubic-bezier(0.3, 0, 0.4, 1)';
    shade.style.opacity = '0.55';
    setTimeout(function () {
      run();
      // 强制同步回流，让新布局在遮着的这一帧里就位
      void pf.offsetHeight;
      // 再白等两帧：第一帧把新布局光栅化出来，第二帧确认它已经上屏，
      // 然后才让遮板开始淡出 —— 否则重绘会跟淡出撞在一起，就是那一下"顿"。
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          shade.style.transition = 'opacity 140ms cubic-bezier(0.2, 0, 0.3, 1)';
          shade.style.opacity = '0';
          setTimeout(finish, 160);
        });
      });
    }, 60);
  }

  function flipCover(pf, run) {
    const ring = pf.querySelector('.pf-cover-ring');
    if (!ring) { run(); return; }
    const first = ring.getBoundingClientRect();
    run();
    const last = ring.getBoundingClientRect();
    if (!first.width || !last.width) return;
    const dx = first.left - last.left;
    const dy = first.top - last.top;
    const sx = first.width / last.width;
    const sy = first.height / last.height;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.005 && Math.abs(sy - 1) < 0.005) return;
    ring.style.transition = 'none';
    ring.style.transformOrigin = 'top left';
    ring.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ',' + sy + ')';
    // 强制回流把起点样式落地（这是 FLIP 的关键一步），然后同一帧里就换成终点 +
    // 声明 transition —— 不再等 requestAnimationFrame，否则要白等一帧，
    // 手感上是"点下去先愣一下才开始动"。
    ring.getBoundingClientRect();
    // will-change 让这张封面在动画前后都待在合成层上：不然 transform 一归零，
    // 层提升被撤销、406px 大图要重新光栅化一次，就是那一下"海报闪"。
    ring.style.willChange = 'transform';
    ring.style.transition = 'transform 0.3s cubic-bezier(0.22, 0.61, 0.36, 1)';
    // 终点写 translate(0,0) scale(1,1) 而不是 none：none 会把这个合成层撤销，
    // 406px 的大封面要按新尺寸重新光栅化一次，那一下就是"海报闪"。
    // 留着 identity 的 transform，层一直在，位图不用重做。
    ring.style.transform = 'translate(0px, 0px) scale(1, 1)';
    // 清理推迟到 720ms：420ms 处原生还会补推一次 insets，360ms 收工的话正好撞上去。
    setTimeout(function () {
      ring.style.transition = 'none';
      ring.style.transformOrigin = '';
      requestAnimationFrame(function () {
        ring.style.transition = '';
      });
    }, 720);
  }

  function setImmersive(on) {
    const pf = playerFullEl();
    if (!pf) return;
    // 平板端已去掉独立沉浸式界面，禁止再进入 pf-immo 重排
    if (on && window.__mbNoImmersiveMode) return;
    // 状态已经到了就别再走一遍：重复调用会再拍一次快照、再放一遍动画，
    // 表现出来就是用户说的「点了之后闪一下」/「五秒后二次放大」。
    if (pf.classList.contains('pf-immo') === !!on) return;
    // 刚切完这段时间里，任何 mousedown/touchstart/mousemove 都不该被当成「用户要退出」——
    // 点按钮那一下本身就会往 #player-full 冒泡，不拦住的话"进沉浸"和"退出沉浸"背靠背各跑一次。
    IMMO_GUARD_UNTIL = Date.now() + 700;
    try {
      pf.querySelectorAll('[data-vt-ghost]').forEach(function (n) { n.remove(); });
    } catch (e) {}
    // 拍快照之前先在原位置铺一张「封面底片」：
    // View Transition 会把 .pf-cover-ring（带 view-transition-name 的那个）从旧画面里抠掉、
    // 换成独立的快照层，可快照层真正上屏要晚一两帧 —— 录屏 f05 抓到的就是这中间"封面整块空掉"
    // 的一帧，用户说的「点一下海报闪一下」就是它。这张底片挂在 .pf-cover-col 上（没有名字，
    // 会进旧快照），apply 里立刻删掉，所以只补旧画面、不会在新画面里多出一个封面。
    const apply = function () {
      // 进沉浸时把当时的系统栏 insets 冻住：之后原生收起状态栏会连推几次 insets
      // （0 → 34 → 0），留白跟着变，封面和歌词就整块上下漂，表现出来就是"切过去又闪一下"。
      // 冻在这里，沉浸全程的外层留白恒定，状态栏让出来的空间由环境色背景填着。
      try {
        if (on) {
          const rootCS = getComputedStyle(document.documentElement);
          const freeze = function (name) {
            const v = rootCS.getPropertyValue(name).trim() || '0px';
            pf.style.setProperty(name + '-frozen', v);
          };
          freeze('--mb-top');
          freeze('--mb-left');
          freeze('--mb-right');
        } else {
          // 退出时别立刻解冻：这会儿系统栏正在弹回来，insets 会在 0 和 34 之间跳两次，
          // 立刻解冻就是又漂一下。等它稳定（600ms）再交还给 --mb-*。
          setTimeout(function () {
            pf.style.removeProperty('--mb-top-frozen');
            pf.style.removeProperty('--mb-left-frozen');
            pf.style.removeProperty('--mb-right-frozen');
          }, 600);
        }
      } catch (e) {}
      pf.classList.toggle('pf-immo', !!on);
      const btn = document.getElementById('mb-pf-fs');
      if (btn) {
        btn.classList.toggle('on', !!on);
        btn.title = on ? '退出全屏（回到完整播放页）' : '全屏沉浸（只显示封面和歌词）';
        btn.innerHTML = on ? FS_SVG_OUT : FS_SVG_IN;
      }
      // 连系统状态栏一起收起来才是真沉浸；失败也不影响页面内的沉浸布局
      try { nativeCall('setImmersiveBars', { on: !!on }).catch(function () {}); } catch (e) {}
      // 系统栏隐藏/恢复会改 insets，让原生再推一次留白，避免下一屏顶到状态栏底下。
      // 必须等溶镜跑完（0.2s）再推 —— 原来 260ms 正好卡在动画尾巴上，会额外插一次整页重排，
      // 观感就是"化过去了又顿一下"。
      setTimeout(function () { try { pullInsets(); } catch (e) {} }, 420);
    };
    // 1.0.35 第八版：见上面 fadeThrough 的注释 —— 不再补间几何，整体暗一下再亮回来。
    if (pf.hidden) { apply(); return; }
    fadeThrough(pf, apply);
  }

  // 说明：为了填 View Transition 捕获期那 40ms 的封面空洞，曾经在这里塞过一张 fixed 的"封面底片"。
  // 实测三次都补不上（旧快照拍的是"元素已被提走"的合成结果，后插的 DOM 赶不上），
  // 最后改成不做共享元素、整页溶镜，这段就删了。详见 README 的「三之四」。

  // app.js 的 pfSleep / pfWake 通过这两个口子驱动静置沉浸（见 1.0.35 说明）
  try {
    window.__mbImmersive = {
      is: isImmersive,
      // 刚切换完的 700ms 内，pfWake 不该把沉浸态收回去（点按钮那一下的鼠标/触摸事件会漏过来）
      justToggled: function () { return Date.now() < IMMO_GUARD_UNTIL; },
      enter: function () {
        if (isImmersive()) return;
        setImmersive(true);
      },
      leave: function () {
        if (!isImmersive()) return;
        setImmersive(false);
      }
    };
  } catch (e) {}

  // 平板端静置隐藏操作层（#player-full.idle）时，同步收起系统状态栏和底部手势条。
  // 这里只动系统栏，不切 pf-immo，也不改变页面内布局；退出静置或离开播放页时恢复。
  let IDLE_BARS_ON = false;
  let IDLE_BARS_RESTORE_TIMER = 0;
  function freezeIdleInsets(pf) {
    try {
      const cs = getComputedStyle(document.documentElement);
      ['--mb-top', '--mb-left', '--mb-right', '--mb-bottom'].forEach(function (name) {
        if (!pf.style.getPropertyValue(name + '-frozen')) {
          pf.style.setProperty(name + '-frozen', cs.getPropertyValue(name).trim() || '0px');
        }
      });
    } catch (e) {}
  }
  function setIdleBars(on) {
    const pf = playerFullEl();
    if (!pf) return;
    clearTimeout(IDLE_BARS_RESTORE_TIMER);
    if (on) {
      if (MB_IS_PHONE || IDLE_BARS_ON) return;
      IDLE_BARS_ON = true;
      freezeIdleInsets(pf);
      pf.classList.add('mb-bars-idle');
      try { nativeCall('setImmersiveBars', { on: true }).catch(function () {}); } catch (e) {}
    } else {
      if (!IDLE_BARS_ON) return;
      IDLE_BARS_ON = false;
      pf.classList.remove('mb-bars-idle');
      try { nativeCall('setImmersiveBars', { on: false }).catch(function () {}); } catch (e) {}
      // 等系统栏弹回、insets 推稳后再解冻，避免恢复时再漂一下
      IDLE_BARS_RESTORE_TIMER = setTimeout(function () {
        if (IDLE_BARS_ON) return;
        pf.style.removeProperty('--mb-top-frozen');
        pf.style.removeProperty('--mb-left-frozen');
        pf.style.removeProperty('--mb-right-frozen');
        pf.style.removeProperty('--mb-bottom-frozen');
      }, 650);
    }
  }
  try {
    window.__mbIdleBars = {
      hide: function () { setIdleBars(true); },
      show: function () { setIdleBars(false); }
    };
  } catch (e) {}

  // 1.0.35 第八版：沉浸态的环境色背景。
  // 把当前封面图本身做成一个铺满整屏、强模糊、压暗的层，挂在 #player-full 的最底下。
  // 切歌时封面 <img> 的 src 会变，用 MutationObserver 跟着换，不用改任何渲染逻辑。
  function installAmbient() {
    const pf = playerFullEl();
    if (!pf) return;
    let el = document.getElementById('pf-ambient');
    if (!el) {
      el = document.createElement('div');
      el.id = 'pf-ambient';
      pf.insertBefore(el, pf.firstChild);
    }
    const sync = function () {
      const img = pf.querySelector('#pf-cover img');
      const src = (img && (img.getAttribute('src') || img.currentSrc)) || '';
      // 竖屏沉浸态那张小缩略图跟着同一份 src 走（只在 portrait + pf-immo 下显示）。
      // 放在上面那个 early-return 之前：环境色层已经是这张图时也要把缩略图补上。
      const mini = document.getElementById('pf-meta-mini');
      if (mini && src && mini.getAttribute('data-src') !== src) {
        mini.setAttribute('data-src', src);
        mini.style.backgroundImage = 'url("' + src + '")';
      }
      if (!src || el.getAttribute('data-src') === src) return;
      el.setAttribute('data-src', src);
      el.style.backgroundImage = 'url("' + src + '")';
    };
    sync();
    const host = pf.querySelector('#pf-cover');
    if (host && host.__mbAmbientObserver !== true) {
      host.__mbAmbientObserver = true;
      try {
        new MutationObserver(sync).observe(host, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['src']
        });
      } catch (e) {}
    }
  }

  // ===== 沉浸态海报下方的基础播放控制（1.0.35 第十三版，用户要求）=====
  // 只做四个：随机、上一首、播放/暂停、下一首。
  // 为什么不直接复用 .pf-center 那排按钮：它在 .pf-bottom 里，而 .pf-bottom 在沉浸态
  // 是 `opacity:0` —— 父级的 opacity 子元素没法覆盖，硬要显示就得把整条底栏的
  // 透明度改回去，进度条/音量/收藏全都会跟着冒出来。
  //
  // 播放/暂停的图标**纯 CSS 切换**（跟 #player-full.playing 走），不需要 JS 同步；
  // 点击一律转发给原按钮（#pf-prev / #pf-play / #pf-next）的 click，
  // 这样按钮上的所有既有逻辑（切歌、MediaSession、通知栏）原样生效。
  const IMMO_ICON = {
    prev: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h2v14H6zM20 5v14L9.5 12z"/></svg>',
    next: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M16 5h2v14h-2zM4 5v14l10.5-7z"/></svg>',
    play: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>',
    pause: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" fill="none">'
      + '<path d="M3 6.6h3.6c1.5 0 2.9.8 3.7 2l4.1 6.9c.8 1.2 2.2 2 3.7 2h1.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<path d="M3 17.5h3.6c1.5 0 2.9-.8 3.7-2l4.1-6.9c.8-1.2 2.2-2 3.7-2h1.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<path d="M17.6 4.1 20.1 6.6 17.6 9.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<path d="M17.6 14.9 20.1 17.4 17.6 19.9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
      + '</svg>',
    // 手机版 1.0.0：沉浸态右边补一颗收藏，和左边那颗随机左右对称
    fav: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">'
      + '<path d="' + HEART_PATH + '"/></svg>',
    // 1.0.28：播放模式三态共用一颗键，所以补「顺序循环」「单曲循环」两个图案。
    // 两者都是「两个箭头首尾相接」的环，单曲循环在环中间多一笔「1」。
    repeat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'
      + '<path d="M16.6 2.6 20.6 6.6 16.6 10.6"/>'
      + '<path d="M3.5 12.4V10.6a4 4 0 0 1 4-4h13"/>'
      + '<path d="M7.4 21.4 3.4 17.4 7.4 13.4"/>'
      + '<path d="M20.5 11.6v1.8a4 4 0 0 1-4 4h-13"/>'
      + '</svg>',
    repeatOne: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'
      + '<path d="M16.6 2.6 20.6 6.6 16.6 10.6"/>'
      + '<path d="M3.5 12.4V10.6a4 4 0 0 1 4-4h13"/>'
      + '<path d="M7.4 21.4 3.4 17.4 7.4 13.4"/>'
      + '<path d="M20.5 11.6v1.8a4 4 0 0 1-4 4h-13"/>'
      + '<path d="M11.6 9v5.6" stroke-width="1.9"/>'
      + '<path d="M11.6 9 10.15 10.2" stroke-width="1.9"/>'
      + '</svg>'
  };

  // ---------------- 播放模式三态：顺序循环 → 随机播放 → 单曲循环 ----------------
  // 用户原话：「随机播放、单曲循环、顺序循环这几个按钮都应该叠加到一个按钮内循环」。
  // 图标跟着模式换（最容易看出现在处于哪一档），非顺序循环时那颗键稍微提亮。
  const MB_MODE_ICON = {
    list: IMMO_ICON.repeat,
    shuffle: IMMO_ICON.shuffle,
    one: IMMO_ICON.repeatOne
  };
  const MB_MODE_LABEL = { list: '顺序循环', shuffle: '随机播放', one: '单曲循环' };
  function mbCurrentMode() {
    try { return (typeof S !== 'undefined' && S.mode) ? S.mode : 'list'; } catch (e) { return 'list'; }
  }
  function mbModeIcon(mode) { return MB_MODE_ICON[mode] || MB_MODE_ICON.list; }
  function mbModeNextLabel(mode) {
    const order = ['list', 'shuffle', 'one'];
    const i = Math.max(0, order.indexOf(mode));
    return MB_MODE_LABEL[order[(i + 1) % order.length]];
  }
  // 只改 S.mode / 洗牌 / 渲染那一套走 app.js 自己的 cycleMode（bridge 顶层已重写成三态版）
  function mbCycleModeSafe() {
    try {
      if (typeof window.__mbModeCycle === 'function') window.__mbModeCycle();
      else if (typeof window.cycleMode === 'function') window.cycleMode();
    } catch (e) {}
  }

  function syncImmoShuffle() {
    const b = document.getElementById('pf-immo-shuffle');
    if (!b) return;
    const mode = mbCurrentMode();
    if (b.dataset.mode !== mode) {
      b.dataset.mode = mode;
      b.innerHTML = mbModeIcon(mode);
    }
    b.classList.toggle('on', mode !== 'list');
    b.title = '播放模式：' + (MB_MODE_LABEL[mode] || mode) + '（点按切到' + mbModeNextLabel(mode) + '）';
  }

  // 手机版：沉浸态右手的收藏键，状态跟首页 #mb-fav 保持一致
  function syncImmoFav() {
    const b = document.getElementById('pf-immo-fav');
    if (!b) return;
    const mb = document.getElementById('mb-fav');
    const on = !!(mb && mb.classList.contains('mb-fav-on'));
    b.classList.toggle('on', on);
    b.title = on ? '取消收藏' : '收藏';
    b.style.opacity = mb && mb.disabled ? '0.3' : '';
  }

  // ---------------- 手机版：原文/翻译/逐字三颗 chip 合并成一颗「译」 ----------------
  // 原文：常显（不提供关闭）；逐字：常开（不提供关闭）；翻译：默认关，点「译」才出第二列。
  function mbTransOn() {
    try { return !!(typeof pf !== 'undefined' && pf.lyricModes && pf.lyricModes.indexOf('trans') >= 0); } catch (e) { return false; }
  }

  function syncTransBtn() {
    const b = document.getElementById('mb-trans-btn');
    if (!b) return;
    const on = mbTransOn();
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.title = on ? '隐藏翻译' : '显示翻译';
  }

  function mbSetTrans(on) {
    window.__mbUserTrans = true;   // 用户手动动过，启动期的「归原文」就别再插手了
    try {
      if (typeof pf === 'undefined') return;
      pf.lyricModes = on ? ['orig', 'trans'] : ['orig'];
      if (typeof syncPFLyricModeButtons === 'function') syncPFLyricModeButtons();
      if (pf.lyrics && pf.lyrics.length && typeof renderPFLyrics === 'function') {
        renderPFLyrics(pf.lyrics);
      }
      // 手机端「译」是临时开关，不保存到 config（避免覆盖平板端歌词显示偏好）
    } catch (e) {}
    syncTransBtn();
  }

  function installPhoneLyricSimp() {
    // 1) 逐字钉死为开（原来默认是整行一起亮，手机版不给这个选项）
    try {
      if (typeof S !== 'undefined' && S.settings && S.settings.wordLyrics !== true) {
        S.settings.wordLyrics = true;
        S.settings.lyricWordOptOut = true;   // 别再被「默认值迁移」改回去
        try {
          if (typeof synthWordTimings === 'function') {
            if (S.lyrics && S.lyrics.length) synthWordTimings(S.lyrics);
            if (typeof pf !== 'undefined' && pf.lyrics && pf.lyrics.length) synthWordTimings(pf.lyrics);
          }
        } catch (e) {}
        try {
          if (typeof pf !== 'undefined' && pf.lyrics && pf.lyrics.length) renderPFLyrics(pf.lyrics);
        } catch (e) {}
      }
    } catch (e) {}

    // 2) 翻译默认关。app.js 会从 config 里恢复上次勾过的列（11970 行那趟），
    //    所以本函数自己反复进来的同时也延时再清几次，把「默认原文」钉在启动阶段。
    if (!window.__mbTransBooted) {
      window.__mbTransBooted = true;
      const resetTrans = function () {
        if (window.__mbUserTrans) return;
        try {
          if (typeof pf === 'undefined' || !pf.lyricModes) return;
          if (pf.lyricModes.length === 1 && pf.lyricModes[0] === 'orig') return;
          pf.lyricModes = ['orig'];
          if (pf.lyrics && pf.lyrics.length && typeof renderPFLyrics === 'function') renderPFLyrics(pf.lyrics);
          syncTransBtn();
        } catch (e) {}
      };
      resetTrans();
      [350, 900, 1800, 3200].forEach(function (ms) { setTimeout(resetTrans, ms); });
    }

    // 3) 「译」按钮顶掉原来那颗「喜欢」（.pf-side-right 里就它一个，位置天然对称）
    const side = document.querySelector('#player-full .pf-side-right');
    if (!side) return;
    const fav = document.getElementById('pf-fav');
    if (fav) { fav.style.display = 'none'; fav.setAttribute('aria-hidden', 'true'); }
    if (!document.getElementById('mb-trans-btn')) {
      const b = document.createElement('button');
      b.id = 'mb-trans-btn';
      b.className = 'pf-ctl mb-trans-btn';
      b.textContent = '译';
      b.title = '显示翻译';
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        mbSetTrans(!mbTransOn());
      });
      ['pointerdown', 'mousedown', 'touchstart', 'touchend', 'mousemove'].forEach(function (ev) {
        b.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true });
      });
      side.insertBefore(b, side.firstChild);
    }
    syncTransBtn();
  }

  // ---------------- 手机版：首页底栏补「随机 / 译」，专辑页脚做返回 ----------------
  // 首页底栏现在的顺序是 圆封面 → 随机 → 上一首 → 播放 → 下一首 → 译 → 喜欢。
  // 随机键直接改 S.mode（不走 cycleMode，免得点一下从 list 跳到 one 再点才到 shuffle），
  // 开的时候把播放列表洗一遍，和 app.js 里 cycleMode 切到随机时做的事保持一致。
  function mbHomeShuffleOn() {
    return mbCurrentMode() !== 'list';
  }

  function syncHomeKeys() {
    const sh = document.getElementById('mb-home-shuffle');
    if (sh) {
      const mode = mbCurrentMode();
      // 图标只在模式真变了的时候重写，否则每秒一次 innerHTML 会闪
      if (sh.dataset.mode !== mode) {
        sh.dataset.mode = mode;
        sh.innerHTML = mbModeIcon(mode);
      }
      const on = mode !== 'list';
      sh.classList.toggle('on', on);
      sh.setAttribute('aria-pressed', on ? 'true' : 'false');
      sh.title = '播放模式：' + (MB_MODE_LABEL[mode] || mode) + '（点按切到' + mbModeNextLabel(mode) + '）';
    }
    const tr = document.getElementById('mb-home-trans');
    if (tr) {
      const on = mbTransOn();
      tr.classList.toggle('on', on);
      tr.setAttribute('aria-pressed', on ? 'true' : 'false');
      tr.title = on ? '隐藏翻译' : '显示翻译';
    }
    // 专辑页那两颗跟着一起对状态（切歌、切模式、收藏都能同步）
    try { syncPFKeys(); } catch (e) {}
  }

  function installHomeKeys() {
    const btns = document.querySelector('#player .btns');
    if (!btns) return;
    if (!document.getElementById('mb-home-shuffle')) {
      const b = document.createElement('button');
      b.id = 'mb-home-shuffle';
      b.className = 'mb-home-key';
      b.title = '随机播放';
      b.setAttribute('aria-pressed', 'false');
      b.innerHTML = mbModeIcon(mbCurrentMode());
      b.dataset.mode = mbCurrentMode();
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        // 三态轮转统一交给 app.js 的 cycleMode（bridge 里已重写成 list→shuffle→one）
        mbCycleModeSafe();
        syncHomeKeys();
        try { syncPFKeys(); } catch (err) {}
        try { syncImmoShuffle(); } catch (err) {}
      });
      btns.appendChild(b);
    }
    if (!document.getElementById('mb-home-trans')) {
      const t = document.createElement('button');
      t.id = 'mb-home-trans';
      t.className = 'mb-home-key';
      t.textContent = '译';
      t.title = '显示翻译';
      t.setAttribute('aria-pressed', 'false');
      t.addEventListener('click', function (e) {
        e.stopPropagation();
        mbSetTrans(!mbTransOn());
        syncHomeKeys();
      });
      btns.appendChild(t);
    }
    syncHomeKeys();
  }

  // 专辑页底排左端那颗：从首页那颗圆图点进来的，所以这里把它做成返回箭头，
  // 左上角原来的 pf-close 就撤掉了（CSS 里藏）。沉浸态整排淡出，退出还是点空白。
  function installPFBackKey() {
    const center = document.querySelector('#player-full .pf-center');
    if (!center) return;
    if (!document.getElementById('mb-pf-back')) {
      const b = document.createElement('button');
      b.id = 'mb-pf-back';
      b.className = 'pf-ctl mb-pf-back';
      b.title = '返回';
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5 8 12l7 7"/></svg>';
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        try { if (typeof closePlayerFull === 'function') closePlayerFull(); } catch (err) {}
      });
      ['pointerdown', 'mousedown', 'touchstart'].forEach(function (ev) {
        b.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true });
      });
      center.appendChild(b);
    }
  }

  // ---------------- 手机版：专辑页底排补齐「随机 / 喜欢」 ----------------
  // 用户要求两页按钮「大小、图案、透明度完全一致，除了那个海报圆形按钮」：
  // 这两颗直接和首页那两颗共用同一份图标（IMMO_ICON.shuffle / favSvg），
  // 点击也只是转发 —— 状态、落盘都只有一套，不会出现两页对不上。
  function syncPFKeys() {
    const sh = document.getElementById('mb-pf-shuffle');
    if (sh) {
      const mode = mbCurrentMode();
      if (sh.dataset.mode !== mode) {
        sh.dataset.mode = mode;
        sh.innerHTML = mbModeIcon(mode);
      }
      const on = mode !== 'list';
      sh.classList.toggle('on', on);
      sh.setAttribute('aria-pressed', on ? 'true' : 'false');
      sh.title = '播放模式：' + (MB_MODE_LABEL[mode] || mode) + '（点按切到' + mbModeNextLabel(mode) + '）';
    }
    const fv = document.getElementById('mb-pf-fav');
    if (fv) {
      const mb = document.getElementById('mb-fav');
      const on = !!(mb && mb.classList.contains('mb-fav-on'));
      const svg = fv.querySelector('svg');
      if (svg) svg.setAttribute('fill', on ? 'currentColor' : 'none');
      fv.classList.toggle('on', on);
      fv.setAttribute('aria-pressed', on ? 'true' : 'false');
      fv.title = on ? '取消收藏' : '收藏';
      fv.style.opacity = (mb && mb.disabled) ? '0.4' : '';
    }
    syncTransBtn();
  }

  function installPFKeys() {
    const center = document.querySelector('#player-full .pf-center');
    if (!center) return;
    const stopAll = function (el) {
      ['pointerdown', 'mousedown', 'touchstart', 'touchend', 'mousemove'].forEach(function (ev) {
        el.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true });
      });
    };
    if (!document.getElementById('mb-pf-shuffle')) {
      const b = document.createElement('button');
      b.id = 'mb-pf-shuffle';
      b.className = 'mb-pf-key';
      b.title = '随机播放';
      b.setAttribute('aria-pressed', 'false');
      b.innerHTML = mbModeIcon(mbCurrentMode());
      b.dataset.mode = mbCurrentMode();
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        const home = document.getElementById('mb-home-shuffle');
        if (home) home.click();
        syncPFKeys();
      });
      stopAll(b);
      center.appendChild(b);
    }
    if (!document.getElementById('mb-pf-fav')) {
      const f = document.createElement('button');
      f.id = 'mb-pf-fav';
      f.className = 'mb-pf-key';
      f.title = '收藏';
      f.setAttribute('aria-pressed', 'false');
      f.innerHTML = favSvg();
      f.addEventListener('click', function (e) {
        e.stopPropagation();
        const home = document.getElementById('mb-fav');
        if (home) home.click();
        syncPFKeys();
      });
      stopAll(f);
      center.appendChild(f);
    }
    syncPFKeys();
    // 「译」原来挂在 .pf-side-right 里（那个盒子的定位基准不是整条底栏，
    // left 会算飞）。这里统一搬进 .pf-center，和另外几颗同一个坐标系。
    const tr = document.getElementById('mb-trans-btn');
    if (tr && tr.parentElement !== center) center.appendChild(tr);
    // #mb-fav 那边收藏态靠 mb-fav-on 这个 class，盯住它同步过来
    const mbFavEl = document.getElementById('mb-fav');
    if (mbFavEl && mbFavEl.__pfFavWatch !== true) {
      mbFavEl.__pfFavWatch = true;
      try {
        new MutationObserver(syncPFKeys).observe(mbFavEl, {
          attributes: true, attributeFilter: ['class', 'disabled', 'style']
        });
      } catch (err) {}
    }
  }

  // ============ 手机版 1.0.0：顶栏「＋ 添加文件夹 / 歌单」+ 列表长按加歌单 ============
  // 手机版把桌面侧边栏整个藏掉了，而「我的歌单」原本只长在侧边栏里（<ul id="playlist-list">），
  // 于是歌单在手机 / 平板上等于没有入口。这里补两条：
  //   ① 顶栏 ＋ = 转发桌面那颗 #sidebar-add-folder（原生 SAF 目录选择 + 是否包含子目录）；
  //   ② 顶栏「歌单」= 弹底部小面板，选一个歌单就 S.activePlaylist = 它并 renderList()，
  //      点「全部音乐」走 app.js 自己的 showAllMusicView() 退回去；
  //   ③ 长按列表行 = 直接调 app.js 现成的 showPlaylistMenu(e, path)（右键那颗「添加到歌单」），
  //      加歌单/新建歌单/加进子歌单的逻辑一行都不用重写。
  const MB_PLUS_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
  const MB_PL_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>';

  let mbPlSheet = null;

  function mbClosePlSheet() {
    if (mbPlSheet) { mbPlSheet.remove(); mbPlSheet = null; }
    try { document.removeEventListener('pointerdown', mbPlSheetOutside, true); } catch (e) {}
  }

  function mbPlSheetOutside(e) {
    if (!mbPlSheet) return;
    if (mbPlSheet.contains(e.target)) return;
    const btn = document.getElementById('mb-pl-btn');
    if (btn && btn.contains(e.target)) return;
    mbClosePlSheet();
  }

  // 选歌单 / 退回全部音乐：清掉别的筛选维度，保证「筛出来就是这个歌单的歌」
  function mbPickPlaylist(id) {
    try {
      if (!id) {
        if (typeof showAllMusicView === 'function') {
          showAllMusicView();
        } else {
          S.activePlaylist = null;
          if (typeof renderList === 'function') renderList();
        }
      } else {
        if (typeof pushNav === 'function') pushNav();
        S.activePlaylist = id;
        S.showFavorites = false;
        S.activeFolder = null;
        S.filterField = null;
        S.filterValue = '';
        if (typeof renderSidebar === 'function') renderSidebar();
        if (typeof renderFolders === 'function') renderFolders();
        if (typeof renderList === 'function') renderList();
      }
      const list = document.getElementById('track-list');
      if (list) list.scrollTop = 0;
    } catch (e) {}
    let name = '全部音乐';
    try {
      if (id) {
        const pl = (S.playlists || []).find(function (p) { return p.id === id; });
        name = (pl && pl.name) || '歌单';
      }
    } catch (e) {}
    try { if (typeof toast === 'function') toast('已筛选：' + name); } catch (e) {}
    mbClosePlSheet();
    syncLibKeys();
  }

  function mbPlRows(tree, depth) {
    const frag = document.createDocumentFragment();
    tree.forEach(function (node) {
      const row = document.createElement('button');
      row.className = 'mb-pl-row mb-pl-item' + (S && S.activePlaylist === node.pl.id ? ' active' : '');
      row.style.paddingLeft = (14 + depth * 16) + 'px';
      const nm = document.createElement('span');
      nm.className = 'mb-pl-name';
      nm.textContent = (depth > 0 ? '└ ' : '') + node.pl.name;
      const ct = document.createElement('span');
      ct.className = 'mb-pl-cnt';
      ct.textContent = node.count;
      // 删除歌单：手机上没有侧边栏，右键菜单摸不到，所以每行右侧放一个 ×
      // （点 x → 二次确认 → deletePlaylist → 重开面板刷新列表）
      const del = document.createElement('span');
      del.className = 'mb-pl-del';
      del.textContent = '×';
      del.title = '删除歌单';
      del.addEventListener('click', async function (e) {
        e.stopPropagation();
        e.preventDefault();
        const pl = node.pl;
        let kids = [];
        try { if (typeof childPlaylists === 'function') kids = childPlaylists(pl.id) || []; } catch (err) {}
        const msg = kids.length
          ? '确定删除歌单「' + pl.name + '」吗？它的 ' + kids.length + ' 个子歌单会一起删除。'
          : '确定删除歌单「' + pl.name + '」吗？（不会删除磁盘上的歌曲文件）';
        let ok = false;
        try { ok = await showConfirm('删除歌单', msg); } catch (err) {}
        if (!ok) return;
        try {
          if (S && S.activePlaylist === pl.id) {
            if (typeof showAllMusicView === 'function') showAllMusicView();
          }
          if (typeof deletePlaylist === 'function') deletePlaylist(pl.id);
          if (typeof toast === 'function') toast('歌单已删除：' + pl.name);
        } catch (err) {}
        mbOpenPlSheet();
      });
      row.append(nm, ct, del);
      row.addEventListener('click', function (e) {
        e.stopPropagation();
        mbPickPlaylist(node.pl.id);
      });
      frag.appendChild(row);
      // 一层子歌单（app.js 也只支持一层），跟着父级缩进
      frag.appendChild(mbPlRows(tree.filter(function (x) { return x.parentId === node.pl.id; }), depth + 1));
    });
    return frag;
  }

  function mbOpenPlSheet() {
    mbClosePlSheet();
    try { if (typeof closeAllFloatMenus === 'function') closeAllFloatMenus(); } catch (e) {}
    const sh = document.createElement('div');
    sh.id = 'mb-pl-sheet';

    const head = document.createElement('div');
    head.className = 'mb-pl-head';
    const title = document.createElement('span');
    title.textContent = '歌单';
    const x = document.createElement('button');
    x.className = 'mb-pl-x';
    x.textContent = '×';
    x.title = '关闭';
    x.addEventListener('click', function (e) { e.stopPropagation(); mbClosePlSheet(); });
    head.append(title, x);
    sh.appendChild(head);

    // 「全部音乐」永远第一行，等于一键退出歌单筛选
    const all = document.createElement('button');
    all.className = 'mb-pl-row' + (!S || !S.activePlaylist ? ' active' : '');
    const allName = document.createElement('span');
    allName.className = 'mb-pl-name';
    allName.textContent = '全部音乐';
    const allCnt = document.createElement('span');
    allCnt.className = 'mb-pl-cnt';
    try { allCnt.textContent = (S.tracks || []).length; } catch (e) { allCnt.textContent = ''; }
    all.append(allName, allCnt);
    all.addEventListener('click', function (e) { e.stopPropagation(); mbPickPlaylist(null); });
    sh.appendChild(all);

    const sep = document.createElement('div');
    sep.className = 'mb-pl-sep';
    sh.appendChild(sep);

    // 歌单树：只统计真正在曲库里的歌（跟侧边栏那个数字口径一致）
    let any = false;
    try {
      const inLib = new Set((S.tracks || []).map(function (t) { return t.path; }));
      const ids = new Set((S.playlists || []).map(function (p) { return p.id; }));
      const tops = (S.playlists || []).filter(function (p) { return !p.parentId || !ids.has(p.parentId); })
        .map(function (p) {
          let count = 0;
          try {
            const paths = (typeof playlistTracksDeep === 'function') ? playlistTracksDeep(p.id) : (p.tracks || []);
            count = paths.filter(function (x) { return inLib.has(x); }).length;
          } catch (e) {}
          return { pl: p, count: count, parentId: p.parentId || null };
        });
      if (tops.length) {
        any = true;
        sh.appendChild(mbPlRows(tops, 0));
      }
    } catch (e) {}

    if (!any) {
      const empty = document.createElement('div');
      empty.className = 'mb-pl-row';
      empty.style.color = 'var(--text-faint, #5a5f70)';
      empty.style.fontSize = '12.5px';
      empty.textContent = '还没有歌单 —— 长按任意一首歌即可新建';
      sh.appendChild(empty);
    }

    const sep2 = document.createElement('div');
    sep2.className = 'mb-pl-sep';
    sh.appendChild(sep2);

    const add = document.createElement('button');
    add.className = 'mb-pl-row mb-pl-new';
    add.textContent = '＋ 新建歌单';
    add.addEventListener('click', async function (e) {
      e.stopPropagation();
      try {
        const name = await showInput('输入歌单名称：', '新歌单');
        if (name && name.trim()) {
          if (typeof createPlaylist === 'function') createPlaylist(name.trim());
          try { if (typeof renderSidebar === 'function') renderSidebar(); } catch (err) {}
          try { if (typeof renderFolders === 'function') renderFolders(); } catch (err) {}
          toast('已新建歌单：' + name.trim());
        }
      } catch (err) {}
      mbOpenPlSheet();
    });
    sh.appendChild(add);

    document.body.appendChild(sh);
    mbPlSheet = sh;
    setTimeout(function () { document.addEventListener('pointerdown', mbPlSheetOutside, true); }, 0);
  }

  function mbTogglePlSheet() {
    if (mbPlSheet) mbClosePlSheet();
    else mbOpenPlSheet();
  }

  function syncLibKeys() {
    // 打开专辑页（全屏页）时歌单面板必须自己收起来，否则它会浮在封面上面
    try {
      const pf = document.getElementById('player-full');
      if (mbPlSheet && pf && !pf.hidden) mbClosePlSheet();
    } catch (e) {}
    const pl = document.getElementById('mb-pl-btn');
    if (!pl) return;
    let on = false, name = '';
    try {
      on = !!(S && S.activePlaylist);
      if (on) {
        const p = (S.playlists || []).find(function (x) { return x.id === S.activePlaylist; });
        name = (p && p.name) || '';
      }
    } catch (e) {}
    pl.classList.toggle('on', on);
    pl.setAttribute('aria-pressed', on ? 'true' : 'false');
    pl.title = on ? ('歌单：' + name + '（点按切换/退出）') : '歌单';
  }

  // 顶栏新键。挂 .top-tools，不动现有的工具/主题/设置三颗。
  // 1.0.0 第十三轮：顶栏那颗独立「＋」撤掉，改成【工具键换加号外观 + 菜单里第一项「添加音乐文件夹」】，
  // 视觉上就是「加号并进了工具」，顶栏少一颗。
  function installLibKeys() {
    const tools = document.querySelector('#topbar .top-tools');
    if (!tools) return;
    // 上一版那颗单独的 ＋ 清掉（升级用户 DOM 里还留着）
    const oldPlus = document.getElementById('mb-add-folder');
    if (oldPlus) oldPlus.remove();
    // 工具键外壳换成加号：功能一点没变，还是开 #batch-menu，只是长相加号化
    const batch = document.getElementById('btn-batch');
    if (batch && batch.dataset.mbPlus !== '1') {
      if (!batch.dataset.mbOrigHtml) batch.dataset.mbOrigHtml = batch.innerHTML;
      if (batch.dataset.mbOrigTitle === undefined) batch.dataset.mbOrigTitle = batch.title || '';
      batch.dataset.mbPlus = '1';
      batch.innerHTML = MB_PLUS_ICON;
      batch.title = '工具（含添加音乐文件夹）';
    }
    if (!document.getElementById('mb-pl-btn')) {
      const b = document.createElement('button');
      b.id = 'mb-pl-btn';
      b.className = 'ctl';
      b.title = '歌单';
      b.setAttribute('aria-pressed', 'false');
      b.innerHTML = MB_PL_ICON;
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        mbTogglePlSheet();
      });
      tools.appendChild(b);
    }
    syncLibKeys();
  }

  // 工具菜单第一项：添加音乐文件夹（原来那颗独立 ＋ 的功能，原样搬进来）
  function installAddFolderItem() {
    const menu = document.getElementById('batch-menu');
    if (!menu) return;
    if (menu.querySelector('.batch-item[data-action="mb-add-folder"]')) return;
    const item = document.createElement('div');
    item.className = 'batch-item';
    item.dataset.action = 'mb-add-folder';
    item.innerHTML =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4l1.8 2H19.5A1.5 1.5 0 0 1 21 9.5v8A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5z"/>' +
        '<path d="M12 11v5M9.5 13.5h5"/>' +
      '</svg>' +
      '<div><div class="batch-title">添加音乐文件夹</div><div class="batch-desc">选一个目录，把里面的音乐加进曲库</div></div>';
    item.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      try { menu.hidden = true; if (typeof hideMenuOverlay === 'function') hideMenuOverlay(); } catch (e) {}
      const src = document.getElementById('sidebar-add-folder');
      if (src) src.click();
      else { try { toastBox('添加文件夹入口还没就绪'); } catch (e) {} }
    }, true);
    menu.insertBefore(item, menu.firstChild);
  }

  // 「排序 → 导入本地歌单JSON ▶」的二级面板（#import-history-submenu）在手机上一直是坏的：
  // ① 它是 #sort-menu 的子节点，而 style.css 里 .submenu 是 left:100% + min-width:220px，
  //    369px 屏上一展开就飞出右边；
  // ② 更致命的是手指按下时浏览器会补一发合成 mouseenter，app.js 的悬停逻辑立刻把子面板翻出来
  //    → 桥里浮层互斥（installOverlayManager）看见新浮层就去收 #sort-menu
  //    → app.js 自己的 sortMenuObserver 发现排序菜单收了，顺手把子面板也关掉。
  //    父节点一 display:none，点击还会被重定向到下面的歌曲行。表现就是
  //    「点一下整个菜单消失，什么都没出来，还顺手播了一首歌」。
  // 修法：把面板从排序菜单里摘出来挂 body 自己定位；掐掉那一发 mouseenter/mouseleave；
  // 点击时先收排序菜单，等观察者这一轮跑完再把面板亮出来，并给它 1.2s 保活窗口。
  function installImportSubmenuFix() {
    const sub = document.getElementById('import-history-submenu');
    const item = document.getElementById('sort-import-qqmusic');
    if (!sub || !item) return;
    if (sub.dataset.mbFixed !== '1') {
      sub.dataset.mbFixed = '1';
      sub.classList.add('mb-submenu-placed');
      document.body.appendChild(sub);
    }
    if (item.dataset.mbGuard === '1') return;
    item.dataset.mbGuard = '1';
    document.addEventListener('mouseenter', function (e) {
      if (!MB_IS_PHONE) return;
      const t = e.target;
      if (t && (t.id === 'sort-import-qqmusic' || t.id === 'import-history-submenu')) e.stopPropagation();
    }, true);
    document.addEventListener('mouseleave', function (e) {
      if (!MB_IS_PHONE) return;
      const t = e.target;
      if (t && (t.id === 'sort-import-qqmusic' || t.id === 'import-history-submenu')) e.stopPropagation();
    }, true);
    let keepUntil = 0;
    item.addEventListener('click', function (e) {
      if (!MB_IS_PHONE) return;
      e.preventDefault();
      e.stopPropagation();
      const sm = document.getElementById('sort-menu');
      if (sm) sm.hidden = true;
      setTimeout(function () {
        try {
          if (typeof window.renderImportHistorySubmenu === 'function') window.renderImportHistorySubmenu();
        } catch (err) {}
        sub.hidden = false;
        keepUntil = Date.now() + 1200;
      }, 80);
    }, true);
    // 保活窗口：挡住 app.js 那条 200ms 的 mouseleave 延时收起
    setInterval(function () {
      if (!MB_IS_PHONE) return;
      if (Date.now() < keepUntil && sub.hasAttribute('hidden')) sub.hidden = false;
    }, 120);
  }

  // 长按列表行 → 加歌单。桌面上这条路径是行内那颗「歌单」按钮 / 右键，
  // 手机上 .row-actions 整块被 CSS 藏了，只能靠长按。
  // 细节：① 480ms 触发，挪动超过 10px 视为滚动、直接取消；
  //       ② app.js 有个 document 级 contextmenu（右键菜单）会顺手把这一行选中并弹桌面菜单，
  //          WebView 长按又会自己发一次 contextmenu —— 必须在 #track-list 捕获阶段就
  //          stopPropagation 掐掉，否则长按完列表里会多出一个选中态（实测 S.selectedIdx 被改）；
  //          真机上 contextmenu 比我们的 480ms 定时器晚到，所以它只当兜底触发，1.5s 内不重复开；
  //       ③ 触发后拦掉紧随其后的一次 click，否则会顺手把这一行选中。
  function installRowLongPress() {
    const list = document.getElementById('track-list');
    if (!list || list.__mbLongPress) return;
    list.__mbLongPress = true;
    let timer = null, sx = 0, sy = 0, row = null, killClick = false, lastFire = 0;

    function swallow(ev) {
      ev.stopPropagation();
      ev.preventDefault();
      killClick = false;
      document.removeEventListener('click', swallow, true);
    }

    function fire(rowEl, x, y) {
      if (!MB_IS_PHONE) return false;
      if (!rowEl) return false;
      const idx = parseInt(rowEl.dataset.idx, 10);
      let t = null;
      try { t = (S && S.tracks && !isNaN(idx)) ? S.tracks[idx] : null; } catch (err) {}
      if (!t || !t.path) return false;
      lastFire = Date.now();
      killClick = true;
      document.addEventListener('click', swallow, true);
      // 这个"吃掉下一发 click"的口子只开 700ms —— 真机长按其实不产生 click，
      // 不留超时的话它会一直挂在 document 上，把用户随后点菜单的那一下也吞掉
      // （实测：点「+ 新建歌单」没反应、菜单也不关）。
      setTimeout(function () {
        killClick = false;
        try { document.removeEventListener('click', swallow, true); } catch (e) {}
      }, 700);
      try { if (navigator.vibrate) navigator.vibrate(18); } catch (err) {}
      try {
        if (typeof closeAllFloatMenus === 'function') closeAllFloatMenus();
        // 1.0.0 第十四轮：长按不再直接弹 app.js 的「添加到歌单」菜单，改成手机版歌曲操作面板。
        // 面板里的动作全部转发给桌面右键菜单 #context-menu 那套 handler，
        // 但那些 handler 靠 app.js 的 ctxTrackIdx 定位歌曲 —— 所以先合成一发 contextmenu
        // 让 app.js 把 ctxTrackIdx / multiSel / selectedIdx 记好，再把它自己的菜单收掉。
        mbSetCtxTrack(rowEl, x, y);
        mbOpenRowSheet(t);
      } catch (err) {}
      return true;
    }

    function cancel() {
      if (timer) { clearTimeout(timer); timer = null; }
      row = null;
    }

    list.addEventListener('pointerdown', function (e) {
      if (!MB_IS_PHONE) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const r = e.target.closest ? e.target.closest('.track-row') : null;
      if (!r || r.classList.contains('online-row') || r.classList.contains('placeholder')) return;
      row = r;
      sx = e.clientX;
      sy = e.clientY;
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () {
        timer = null;
        fire(row, sx, sy);
      }, 480);
    }, true);
    list.addEventListener('pointermove', function (e) {
      if (!timer) return;
      if (Math.abs(e.clientX - sx) > 10 || Math.abs(e.clientY - sy) > 10) cancel();
    }, true);
    list.addEventListener('pointerup', function () { if (timer) cancel(); }, true);
    list.addEventListener('pointercancel', cancel, true);
    // 触发完的那一下 click 要吃掉（capture，比行自己的监听先跑）
    list.addEventListener('click', function (e) {
      if (!killClick) return;
      e.stopPropagation();
      e.preventDefault();
      killClick = false;
      try { document.removeEventListener('click', swallow, true); } catch (err) {}
    }, true);
    // 长按到底会再来一发 contextmenu：这一发既不能冒到 document（会选中行 + 弹桌面菜单），
    // 也不能让 WebView 自己弹「复制/选择」，所以一律掐掉；定时器没来得及开菜单时由它补开。
    // 例外：mbSetCtxTrack() 自己合成的那一发要放过去，app.js 得靠它记下 ctxTrackIdx。
    list.addEventListener('contextmenu', function (e) {
      if (!MB_IS_PHONE) return;
      if (mbSynthCtx) return;
      const r = e.target.closest ? e.target.closest('.track-row') : null;
      if (!r) return;
      e.preventDefault();
      e.stopPropagation();
      if (Date.now() - lastFire < 1500) return;
      if (timer) { clearTimeout(timer); timer = null; }
      fire(r, e.clientX, e.clientY);
    }, true);
  }

  // ===== 1.0.0 第十四轮：长按歌曲行 → 手机版歌曲操作面板 =====
  // 第十二轮为了加歌单，把长按直接接到 app.js 的 showPlaylistMenu 上，
  // 结果桌面右键那一整套（修改歌曲信息 / 补全信息 / 取封面歌词 / 清缓存重取 /
  // 导入歌词 / 转 MP3 / 删除…）在手机上全没了。这里补一块精简版底部面板：
  // 保留日常真会用的 7 项，砍掉复制歌名、平台外链、同步文件名、打开文件位置这些桌面向的。
  // 动作全部转发给 #context-menu 里对应的 .ctx-item，逻辑一行不重写。
  let mbRowSheet = null;
  let mbSynthCtx = false;

  const MB_RS_ICONS = {
    pl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h13M3 12h13M3 18h13"/><path d="M19 9v8"/><circle cx="19" cy="19" r="2"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
    fetch: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0l-4-4m4 4l4-4M5 21h14"/></svg>',
    clear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z"/><path d="M12 11v6M9 14h6"/></svg>',
    lyrics: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 4v16m8-8H4"/></svg>',
    mp3: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>',
    del: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z"/></svg>'
  };

  function mbSetCtxTrack(rowEl, x, y) {
    if (!rowEl) return;
    try {
      mbSynthCtx = true;
      rowEl.dispatchEvent(new MouseEvent('contextmenu', {
        bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 2
      }));
    } catch (e) {}
    mbSynthCtx = false;
    // app.js 把菜单摆出来了，我们只要它记下的 ctxTrackIdx，菜单自己收掉
    try {
      const cm = document.getElementById('context-menu');
      if (cm) cm.hidden = true;
    } catch (e) {}
  }

  function mbCloseRowSheet() {
    if (mbRowSheet) { mbRowSheet.remove(); mbRowSheet = null; }
    try { document.removeEventListener('pointerdown', mbRowSheetOutside, true); } catch (e) {}
  }

  function mbRowSheetOutside(e) {
    if (!mbRowSheet) return;
    if (mbRowSheet.contains(e.target)) return;
    mbCloseRowSheet();
  }

  // 转发到桌面右键菜单对应项（app.js 的 handler 全挂在那里）
  function mbForwardCtxAction(action) {
    try {
      const el = document.querySelector('#context-menu .ctx-item[data-action="' + action + '"]');
      if (el) el.click();
      else if (typeof toast === 'function') toast('这个功能在当前版本不可用');
    } catch (e) {}
  }

  function mbRowSheetRow(icon, label, sub, danger, onClick) {
    const b = document.createElement('button');
    b.className = 'mb-rs-row' + (danger ? ' danger' : '');
    b.innerHTML = icon;
    const wrap = document.createElement('span');
    wrap.className = 'mb-rs-txt';
    const t = document.createElement('span');
    t.className = 'mb-rs-label';
    t.textContent = label;
    wrap.appendChild(t);
    if (sub) {
      const s = document.createElement('span');
      s.className = 'mb-rs-sub';
      s.textContent = sub;
      wrap.appendChild(s);
    }
    b.appendChild(wrap);
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      e.preventDefault();
      try { onClick(); } catch (err) {}
    });
    return b;
  }

  function mbOpenRowSheet(track) {
    mbCloseRowSheet();
    try { if (typeof closeAllFloatMenus === 'function') closeAllFloatMenus(); } catch (e) {}
    const sh = document.createElement('div');
    sh.id = 'mb-row-sheet';

    const head = document.createElement('div');
    head.className = 'mb-rs-head';
    const title = document.createElement('span');
    title.className = 'mb-rs-title';
    title.textContent = (track.title || '未知歌曲') + (track.artist ? ' · ' + track.artist : '');
    const x = document.createElement('button');
    x.className = 'mb-rs-x';
    x.textContent = '×';
    x.title = '关闭';
    x.addEventListener('click', function (e) { e.stopPropagation(); mbCloseRowSheet(); });
    head.append(title, x);
    sh.appendChild(head);

    const sep0 = document.createElement('div');
    sep0.className = 'mb-rs-sep';
    sh.appendChild(sep0);

    // ① 添加到歌单：走 app.js 现成的歌单菜单（含新建歌单），位置贴着面板上方
    sh.appendChild(mbRowSheetRow(MB_RS_ICONS.pl, '添加到歌单', '选一个歌单，或新建', false, function () {
      mbCloseRowSheet();
      const vw = window.innerWidth, vh = window.innerHeight;
      try {
        if (typeof showPlaylistMenu === 'function') {
          showPlaylistMenu({ clientX: Math.round(vw / 2), clientY: Math.round(vh - 360) }, track.path);
        }
      } catch (e) {}
    }));

    const sep1 = document.createElement('div');
    sep1.className = 'mb-rs-sep';
    sh.appendChild(sep1);

    // ② 改信息 / ③ 取封面歌词 / ④ 清缓存重取 / ⑤ 导歌词 / ⑥ 转 MP3
    const acts = [
      [MB_RS_ICONS.edit, '修改歌曲信息', '标题 / 歌手 / 专辑', 'edit-title'],
      [MB_RS_ICONS.fetch, '一键获取封面和歌词', '', 'fetch-all'],
      [MB_RS_ICONS.clear, '清除海报歌词并重新获取', '', 'clear-refetch'],
      [MB_RS_ICONS.lyrics, '手动导入歌词', '', 'import-lyrics'],
      [MB_RS_ICONS.mp3, '转换为 MP3（320kbps）', '', 'convert-mp3']
    ];
    acts.forEach(function (a) {
      sh.appendChild(mbRowSheetRow(a[0], a[1], a[2], false, function () {
        mbCloseRowSheet();
        mbForwardCtxAction(a[3]);
      }));
    });

    const sep2 = document.createElement('div');
    sep2.className = 'mb-rs-sep';
    sh.appendChild(sep2);

    // ⑦ 删除（红）：仍走 app.js 的删除弹窗，源文件勾选、回收站都还在
    sh.appendChild(mbRowSheetRow(MB_RS_ICONS.del, '删除歌曲', '', true, function () {
      mbCloseRowSheet();
      mbForwardCtxAction('delete-track');
    }));

    document.body.appendChild(sh);
    mbRowSheet = sh;
    setTimeout(function () { document.addEventListener('pointerdown', mbRowSheetOutside, true); }, 0);
  }

  function installImmoControls() {    const pf = playerFullEl();
    const col = pf && pf.querySelector('.pf-cover-col');
    if (!col) return;
    if (!document.getElementById('pf-immo-ctl')) {
      const box = document.createElement('div');
      box.id = 'pf-immo-ctl';
      box.innerHTML =
        '<button class="pf-immo-btn" id="pf-immo-shuffle" title="随机播放">' + IMMO_ICON.shuffle + '</button>' +
        '<button class="pf-immo-btn" id="pf-immo-prev" title="上一首">' + IMMO_ICON.prev + '</button>' +
        '<button class="pf-immo-btn pf-immo-play" id="pf-immo-play" title="播放/暂停">' +
          '<span class="i-play">' + IMMO_ICON.play + '</span>' +
          '<span class="i-pause">' + IMMO_ICON.pause + '</span>' +
        '</button>' +
        '<button class="pf-immo-btn" id="pf-immo-next" title="下一首">' + IMMO_ICON.next + '</button>' +
        (MB_IS_PHONE ? '<button class="pf-immo-btn" id="pf-immo-fav" title="收藏">' + IMMO_ICON.fav + '</button>' : '');
      col.appendChild(box);

      // 点击一律 stopPropagation：不拦的话会冒到 #player-full 上触发 pfWake，
      // 表现就是「点一下播放，画面自己跳出沉浸态」（跟 #mb-pf-fs 当年同一个坑）。
      const forward = function (selfId, targetId) {
        const b = box.querySelector('#' + selfId);
        if (!b) return;
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          const t = document.getElementById(targetId);
          if (t) t.click();
        });
        ['pointerdown', 'mousedown', 'touchstart', 'touchend', 'mousemove'].forEach(function (ev) {
          b.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true });
        });
      };
      forward('pf-immo-prev', 'pf-prev');
      forward('pf-immo-play', 'pf-play');
      forward('pf-immo-next', 'pf-next');
      // 手机端：右边那颗收藏 → 直接转发给首页那颗 #mb-fav（收藏逻辑、曲库落盘都在那边）
      if (MB_IS_PHONE) {
        forward('pf-immo-fav', 'mb-fav');
        syncImmoFav();
        // #mb-fav 的收藏态是靠 mb-fav-on 这个 class 表达的，盯住它，切换歌曲/收藏后同步高亮
        const mbFavEl = document.getElementById('mb-fav');
        if (mbFavEl && mbFavEl.__immoFavWatch !== true) {
          mbFavEl.__immoFavWatch = true;
          try {
            new MutationObserver(syncImmoFav).observe(mbFavEl, { attributes: true, attributeFilter: ['class'] });
          } catch (err) {}
        }
      }

      const sh = box.querySelector('#pf-immo-shuffle');
      sh.addEventListener('click', function (e) {
        e.stopPropagation();
        if (MB_IS_PHONE) {
          // 手机端：跟普通态那颗共用三态轮转（list→shuffle→one），不再单独做开/关
          mbCycleModeSafe();
          syncImmoShuffle();
          try { syncHomeKeys(); } catch (err) {}
          try { syncPFKeys(); } catch (err) {}
        } else {
          // 平板端（HD 原样）：随机是无脑开/关 —— 已经是随机就切回列表循环，不是就一路 cycleMode 到随机。
          try {
            const target = (typeof S !== 'undefined' && S.mode === 'shuffle') ? 'list' : 'shuffle';
            const realToast = window.toast;
            window.toast = function () {};
            try {
              let guard = 0;
              while (typeof S !== 'undefined' && S.mode !== target && guard++ < 5) cycleMode();
            } finally {
              window.toast = realToast;
            }
            if (typeof realToast === 'function') {
              realToast('播放模式：' + (target === 'shuffle' ? '随机播放' : '列表循环'));
            }
          } catch (err) {}
          syncImmoShuffle();
        }
      });
      ['pointerdown', 'mousedown', 'touchstart', 'touchend', 'mousemove'].forEach(function (ev) {
        sh.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true });
      });

      // 普通态那排按钮里改了模式，也把这里的随机高亮跟上
      const modeBtn = document.getElementById('pf-mode');
      if (modeBtn) modeBtn.addEventListener('click', function () { setTimeout(syncImmoShuffle, 0); });
    }
    syncImmoShuffle();
    // 进入沉浸、切歌、暂停播放都会改 #player-full 的 class，顺手同步一次高亮
    if (pf && pf.__mbImmoCtlObserver !== true) {
      pf.__mbImmoCtlObserver = true;
      try {
        new MutationObserver(syncImmoShuffle).observe(pf, { attributes: true, attributeFilter: ['class'] });
      } catch (e) {}
    }
  }

  // ---------------- 平板端：专辑页精简布局（对齐手机端交互） ----------------
  // 1) 顶部原文/翻译/逐字工具条整条隐藏（CSS），逐字默认常开；
  // 2) 下方补一颗「译」字钮控制翻译，开启时原文+翻译同一竖列上下叠放；
  // 3) 左下角原来的全屏键换成返回键，位置与歌单页左下角专辑缩略图一致。
  function mbTabTransHasContent() {
    try {
      if (typeof pfHasModeContent === 'function') return pfHasModeContent('trans');
      return !!(typeof pf !== 'undefined' && pf.lyrics && pf.lyrics.some(function (l) {
        return l && l.ttext && String(l.ttext).trim();
      }));
    } catch (e) { return false; }
  }
  function mbTabTransOn() {
    try {
      return !!(typeof pf !== 'undefined' && pf.lyricModes &&
        pf.lyricModes.indexOf('trans') >= 0 && mbTabTransHasContent());
    } catch (e) { return false; }
  }
  function syncTabletTransBtn() {
    const b = document.getElementById('mb-tab-trans');
    if (!b) return;
    const on = mbTabTransOn();
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.title = on ? '隐藏翻译' : '显示翻译';
  }
  function mbSetTabletTrans(on) {
    if (MB_IS_PHONE) return;
    try {
      if (typeof pf === 'undefined') return;
      if (on && !mbTabTransHasContent()) {
        if (typeof toast === 'function') toast('本首暂无翻译歌词');
        syncTabletTransBtn();
        return;
      }
      pf.lyricModes = on ? ['orig', 'trans'] : ['orig'];
      MB_TAB_LYRIC.modes = pf.lyricModes.slice();
      mbSaveTabLyricPrefs();
      if (typeof syncPFLyricModeButtons === 'function') syncPFLyricModeButtons();
      if (pf.lyrics && pf.lyrics.length && typeof renderPFLyrics === 'function') {
        renderPFLyrics(pf.lyrics);
      }
      if (typeof saveConfig === 'function') saveConfig();
    } catch (e) {}
    syncTabletTransBtn();
  }
  // 返回键跟歌单页左下角专辑缩略图严格对齐：读 #player #cover 的实际矩形，
  // 换算成视口坐标（fixed 定位），无论横竖屏 / 折叠屏都贴在同一位置。
  function syncTabletBackPos() {
    if (MB_IS_PHONE) return;
    try {
      const cover = document.querySelector('#player #cover');
      if (!cover) return;
      const r = cover.getBoundingClientRect();
      if (!r || r.width < 1) return;
      const st = document.documentElement.style;
      st.setProperty('--mb-tab-back-left', r.left + 'px');
      st.setProperty('--mb-tab-back-bottom', (window.innerHeight - r.bottom) + 'px');
      st.setProperty('--mb-tab-back-size', r.width + 'px');
    } catch (e) {}
  }
  function installTabletAlbumSimp() {
    if (MB_IS_PHONE) return;
    syncTabletBackPos();
    if (!window.__mbTabBackResize) {
      window.__mbTabBackResize = true;
      window.addEventListener('resize', syncTabletBackPos);
      window.addEventListener('orientationchange', function () { setTimeout(syncTabletBackPos, 180); });
    }
    // 「译」钮挂在 .pf-center 末尾：左侧 3 键 + 播放键 + 右侧 3 键（下一首/播放列表/译），
    // 播放键仍严格落在屏幕正中，同时「译」出现在播放列表右侧、收藏左侧。
    const center = document.querySelector('#player-full .pf-center');
    if (center && !document.getElementById('mb-tab-trans')) {
      const b = document.createElement('button');
      b.id = 'mb-tab-trans';
      b.className = 'pf-ctl mb-tab-trans';
      b.textContent = '译';
      b.title = '显示翻译';
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        const next = !mbTabTransOn();
        if (next && !mbTabTransHasContent()) {
          try { if (typeof toast === 'function') toast('本首暂无翻译歌词'); } catch (err) {}
          syncTabletTransBtn();
          return;
        }
        mbSetTabletTrans(next);
      });
      ['pointerdown', 'mousedown', 'touchstart', 'touchend', 'mousemove'].forEach(function (ev) {
        b.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true });
      });
      center.appendChild(b);
    }
    syncTabletTransBtn();
    // 左下角返回键：提到 #player-full 下做 fixed 定位，位置对齐歌单页左下角专辑缩略图
    let back = document.getElementById('mb-tab-pf-back');
    if (!back) {
      const pfRoot = document.querySelector('#player-full');
      if (pfRoot) {
        back = document.createElement('button');
        back.id = 'mb-tab-pf-back';
        back.className = 'pf-ctl mb-fs-btn mb-tab-pf-back';
        back.title = '返回';
        back.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5 8 12l7 7"/></svg>';
        back.addEventListener('click', function (e) {
          e.stopPropagation();
          try { if (typeof closePlayerFull === 'function') closePlayerFull(); } catch (err) {}
        });
        ['pointerdown', 'mousedown', 'touchstart', 'touchend', 'mousemove'].forEach(function (ev) {
          back.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true });
        });
        pfRoot.appendChild(back);
      }
    }
    // 底部左侧两枚胶囊：字号倍率、歌词偏移（把右侧隐藏面板里的控件搬进底栏，
    // 复用原数据绑定和事件，不额外造第二套逻辑）。返回键独立定位，不占这里的宽度；
    // 胶囊内部用 CSS order 排成 − 数值 +。
    const side = document.querySelector('#player-full .pf-side-left');
    if (side) {
      let adjust = document.getElementById('mb-tab-adjust');
      if (!adjust) {
        adjust = document.createElement('div');
        adjust.id = 'mb-tab-adjust';
        adjust.className = 'mb-tab-adjust';
      }
      if (adjust.parentElement !== side) side.appendChild(adjust);
      const panel = document.querySelector('#player-full .pf-spacing-panel');
      if (panel) {
        const fsVal = panel.querySelector('[data-fs-val]');
        const loVal = panel.querySelector('[data-lo-val]');
        const fsItem = fsVal && fsVal.closest ? fsVal.closest('.pf-spacing-item') : null;
        const loItem = loVal && loVal.closest ? loVal.closest('.pf-spacing-item') : null;
        if (fsItem && fsItem.parentElement !== adjust) adjust.appendChild(fsItem);
        if (loItem && loItem.parentElement !== adjust) adjust.appendChild(loItem);
      }
      adjust.querySelectorAll('[data-fs], [data-lo]').forEach(function (btn) {
        const attr = btn.hasAttribute('data-fs') ? btn.getAttribute('data-fs') : btn.getAttribute('data-lo');
        const dir = parseInt(attr, 10) || 0;
        if (dir !== 0) btn.textContent = dir > 0 ? '+' : '−';
      });
    }
    if (!window.__mbTabTransTimer) {
      window.__mbTabTransTimer = setInterval(function () {
        syncTabletTransBtn();
        syncTabletBackPos();
      }, 1000);
    }
  }

  function installPosterFs() {
    const ctl = document.querySelector('#player-full .pf-controls');
    if (!ctl) return;
    if (document.getElementById('mb-pf-fs')) return;
    const box = document.createElement('div');
    box.className = 'pf-side pf-side-left';
    const btn = document.createElement('button');
    btn.className = 'pf-ctl mb-fs-btn';
    btn.id = 'mb-pf-fs';
    btn.title = '全屏沉浸（只显示封面和歌词）';
    btn.innerHTML = FS_SVG_IN;
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      setImmersive(!isImmersive());
    });
    // 这颗按钮的按下/触摸事件不能冒到 #player-full —— 那边绑着 pfWake，
    // 一冒上去就是「刚进沉浸立刻被自己这一下点醒」，画面连闪两次。
    ['pointerdown', 'mousedown', 'touchstart', 'touchend', 'mousemove'].forEach(function (ev) {
      btn.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true });
    });
    box.appendChild(btn);
    ctl.insertBefore(box, ctl.firstChild);
    // 播放页被关掉（点返回 / 侧滑）时把沉浸态复位，下次打开还是完整播放页
    const pf = playerFullEl();
    if (pf) {
      try {
        new MutationObserver(function () {
          if (pf.hidden) setImmersive(false);
        }).observe(pf, { attributes: true, attributeFilter: ['hidden', 'class'] });
      } catch (err) {}
    }
    // 沉浸态下点一下歌词空白处也能退出（手上不想找那个小按钮时）
    try {
      const ly = document.getElementById('pf-lyrics');
      if (ly) ly.addEventListener('click', function (ev) {
        if (!isImmersive()) return;
        // 点歌词行是「跳到这句」，只有点空白才退出
        if (ev.target && ev.target.closest && ev.target.closest('.pf-lyric-line, .pf-lyric-row')) return;
        setImmersive(false);
      });
    } catch (err) {}
  }

  function boot() {
    ensureMediaBase();
    pullInsets();
    setTimeout(pullInsets, 1200);
    adaptAndroidUI();
    setTimeout(adaptAndroidUI, 600);
    setTimeout(adaptAndroidUI, 2000);
    // 触屏语义改造（收藏键/单击播放/歌词调节面板/外链确认）—— app.js 建完 DOM 才好装
    adaptTouchUI();
    setTimeout(adaptTouchUI, 600);
    setTimeout(adaptTouchUI, 2000);
    setInterval(syncFavBtn, 1500);
    // 1.0.17：不管在哪儿切收藏（App 内页脚的心 / 列表 / 通知卡片），都立刻把状态推给原生，
    // 让通知卡片那颗心和软件内那颗心永远同步，不用等 1.5s / 3s 的轮询
    try {
      if (typeof window.toggleFavorite === 'function' && !window.__mbFavWrapped) {
        const origToggleFav = window.toggleFavorite;
        window.toggleFavorite = function () {
          const ret = origToggleFav.apply(this, arguments);
          setTimeout(function () { try { syncFavBtn(); } catch (e) {} pushMediaState(true); }, 60);
          return ret;
        };
        window.__mbFavWrapped = true;
      }
    } catch (e) {}
    // 状态栏/导航栏底色跟随当前主题；用户切主题后 2 秒内自动跟上
    syncChromeColors();
    setTimeout(syncChromeColors, 800);
    setInterval(syncChromeColors, 2000);
    setInterval(checkPendingTopLyric, 4000);
    // 均衡器静音兜底：安卓版没有 EQ 界面了，但老配置里可能还留着「已启用」
    guardEqSilence();
    setTimeout(guardEqSilence, 1200);
    setTimeout(guardEqSilence, 3000);
    // 列表左侧缩略封面（1.0.12）
    installRowCovers();
    setTimeout(installRowCovers, 800);
    setTimeout(installRowCovers, 2500);
    // 播放页全屏沉浸按钮（1.0.14）
    installPosterFs();
    setTimeout(installPosterFs, 800);
    setTimeout(installPosterFs, 2500);
    // 平板端专辑页精简交互：下方「译」+ 左下角返回键（顶部工具条由 CSS 隐藏）
    if (!MB_IS_PHONE) {
      installTabletAlbumSimp();
      [500, 1500, 3000, 6000].forEach(function (ms) { setTimeout(installTabletAlbumSimp, ms); });
    }
    // 沉浸态的环境色背景（1.0.35 第八版）：封面放大虚化铺满整屏
    installAmbient();
    setTimeout(installAmbient, 800);
    setTimeout(installAmbient, 2500);
    // 沉浸态海报下方的基础播放控制（1.0.35 第十三版）
    installImmoControls();
    setTimeout(installImmoControls, 800);
    setTimeout(installImmoControls, 2500);
    // 手机端专属：歌词三合一（默认原文 + 常开逐字 + 「译」开关）
    if (MB_IS_PHONE) {
      installPhoneLyricSimp();
      [600, 1500, 3000, 6000].forEach(function (ms) { setTimeout(installPhoneLyricSimp, ms); });
    }
    // 左下角缩略封面「点即出图」（1.0.19）+ 长按重抓封面（1.0.20）
    installFooterCoverFast();
    setTimeout(installFooterCoverFast, 600);
    setTimeout(installFooterCoverFast, 2000);
    installFooterRefetch();
    setTimeout(installFooterRefetch, 800);
    // 设置里的「检查更新」（1.0.21）
    installUpdateCenter();
    setTimeout(installUpdateCenter, 900);
    setTimeout(installUpdateCenter, 2400);
    // 工具菜单合并「自动修复 + 批量下载」（1.0.23）
    installToolboxMerge();
    [500, 1200, 2400, 4000].forEach(function (ms) { setTimeout(installToolboxMerge, ms); });
    // 设置里的「缓存位置」（1.0.30）：路径 + 占用 + 打开 + 清空
    installCachePanel();
    [400, 1200, 3000].forEach(function (ms) { setTimeout(installCachePanel, ms); });
    // 播放模式顺序改成 列表循环 → 随机 → 单曲循环（1.0.27）
    installModeCycleOrder();
    [500, 1200, 2400, 4000].forEach(function (ms) { setTimeout(installModeCycleOrder, ms); });
    // 左上角 logo 点开安卓版 GitHub 仓库（1.0.28）
    installLogoGithub();
    // 手机端专属交互：首页底栏补「随机 / 译」、专辑页脚左端变返回、顶栏「歌单」+ 列表长按面板
    // 平板端保持 HD 原始交互，这一整段不执行。
    if (MB_IS_PHONE) {
      installHomeKeys();
      installPFBackKey();
      installPFKeys();
      [400, 1200, 2500, 5000].forEach(function (ms) {
        setTimeout(function () { installHomeKeys(); installPFBackKey(); installPFKeys(); syncHomeKeys(); }, ms);
      });
      setInterval(function () {
        syncHomeKeys();
        try { syncLibKeys(); } catch (e) {}
      }, 1000);
      installLibKeys();
      installAddFolderItem();
      installRowLongPress();
      installImportSubmenuFix();
      [400, 1200, 2500, 5000].forEach(function (ms) {
        setTimeout(function () {
          installLibKeys();
          installAddFolderItem();
          installRowLongPress();
          installImportSubmenuFix();
          syncLibKeys();
        }, ms);
      });
    }
    [500, 1500, 3000].forEach(function (ms) { setTimeout(installLogoGithub, ms); });
    // 浮层弹窗可拖动、关闭即复位（1.0.33）
    installPanelDrag();
    [400, 1200, 2600, 4500].forEach(function (ms) { setTimeout(installPanelDrag, ms); });
    // 海报封面自动预缓存（1.0.34）：等曲库扫完、缩略图泵跑顺了再开始，别抢首屏
    setTimeout(warmStart, 12000);
    // 均衡器重新上线（1.0.35）：本地音频流开 CORS，否则接进 Web Audio 会被静音
    installAudioCors();
    [300, 1200, 3000].forEach(function (ms) { setTimeout(installAudioCors, ms); });
    installEqEntry();
    [400, 1200, 2600, 4500].forEach(function (ms) { setTimeout(installEqEntry, ms); });
  }

  // ---------------- 1.0.30：设置里的「缓存位置」 ----------------
  // 桌面版那一行是可编辑的缓存路径输入框，安卓上写绝对路径没意义（分区存储），
  // 早就被 hideAndroidOnlyParts() 隐藏了。这里在同一个位置插一块只读信息卡：
  // 封面/歌词目录、缩略图目录、各自占用多少、一键打开、一键清空。
  // 缩略图也从内部 cacheDir 搬到了外部私有目录（见 MusicBridgePlugin.thumbDir），
  // 否则「打开」出去是一块文件管理器根本进不去的地方。
  function fmtBytes(n) {
    n = Number(n) || 0;
    if (n <= 0) return '0 B';
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    if (n < 1024 * 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + ' MB';
    return (n / 1024 / 1024 / 1024).toFixed(2) + ' GB';
  }

  function copyText(text) {
    return new Promise(function (resolve) {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { resolve(true); },
            function () { resolve(fallbackCopy(text)); });
          return;
        }
      } catch (e) {}
      resolve(fallbackCopy(text));
    });
  }

  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function installCachePanel() {
    try {
      const anchor = document.getElementById('set-cache-path');
      if (!anchor) return;
      const row = anchor.closest('.setting-row');
      if (!row) return;
      if (document.getElementById('mb-cache-block')) return;   // 已经装过

      const box = document.createElement('div');
      // 不能挂 .setting-row：style.css 里 `.settings-pop .setting-row{flex-direction:row}` 特异性更高，
      // 会把这块压成横排（1.0.30 第一版就是这么踩的）。用独立类名自己控制布局。
      box.className = 'mb-cache-block';
      box.id = 'mb-cache-block';
      box.innerHTML =
        '<div class="mb-cache-label">缓存位置 <span class="mb-cache-total" id="mb-cache-total"></span></div>' +
        '<div class="mb-cache-item">' +
          '<div class="mb-cache-head">' +
            '<span class="mb-cache-name">封面 / 歌词</span>' +
            '<span class="mb-cache-size" id="mb-cache-size-cover">—</span>' +
            '<button class="btn small ghost" data-mb-open="cover">复制路径</button>' +
          '</div>' +
          '<div class="mb-cache-path" id="mb-cache-path-cover">读取中…</div>' +
        '</div>' +
        '<div class="mb-cache-item">' +
          '<div class="mb-cache-head">' +
            '<span class="mb-cache-name">列表缩略图</span>' +
            '<span class="mb-cache-size" id="mb-cache-size-thumb">—</span>' +
            '<button class="btn small ghost" data-mb-open="thumb">复制路径</button>' +
          '</div>' +
          '<div class="mb-cache-path" id="mb-cache-path-thumb">读取中…</div>' +
        '</div>' +
        '<div class="mb-cache-item">' +
          '<div class="mb-cache-head">' +
            '<span class="mb-cache-name">海报封面预缓存</span>' +
            '<span class="mb-cache-size" id="mb-warm-progress">—</span>' +
            '<button class="btn small ghost" id="mb-warm-btn">暂停</button>' +
          '</div>' +
          '<div class="mb-cache-path" id="mb-warm-tip">后台把每首歌的封面原图存到本地</div>' +
        '</div>' +
        '<div class="mb-cache-actions">' +
          '<button class="btn small ghost" data-mb-clear="cover">清空封面歌词</button>' +
          '<button class="btn small ghost" data-mb-clear="thumb">清空缩略图</button>' +
          '<button class="btn small ghost" data-mb-clear="all">全部清空</button>' +
        '</div>' +
        '<div class="mb-cache-hint">文件管理器里进：内部存储 → Android → media → cn.sunmanxu.musicsmx.phone</div>';
      row.parentNode.insertBefore(box, row.nextSibling);

      // 桌面版那句「下方为封面歌词缓存路径」在安卓上不成立（下面改成只读信息卡了）
      try {
        const autoLabel = document.getElementById('set-auto-fetch');
        const span = autoLabel && (autoLabel.closest('label') || autoLabel.parentElement);
        if (span) {
          const t = span.querySelector('span');
          if (t) t.textContent = '自动获取封面与歌词';
        }
      } catch (e) {}

      // 复制路径：Android 11+ 不允许第三方 App 用 intent 打开 Android/media、
      // Android/data 下的目录（系统 documents provider 直接拒，见 1.0.30 排查），
      // 所以这里不做「跳转文件管理器」，改成复制路径 + 告诉用户在哪一层。
      box.querySelectorAll('[data-mb-open]').forEach(function (btn) {
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          const which = btn.getAttribute('data-mb-open');
          mb.cacheInfo().then(function (r) {
            const p = which === 'thumb' ? (r && r.thumbDir) : (r && r.coverDir);
            if (!p) { toastBox('还没拿到路径，稍后再试'); return; }
            copyText(p).then(function (okCopy) {
              toastBox(okCopy
                ? '路径已复制。文件管理器里进：内部存储 → Android → media → cn.sunmanxu.musicsmx.phone'
                : '复制失败，路径：' + p);
            });
          }).catch(function () { toastBox('拿不到路径'); });
        });
      });

      // 清空（二次确认；缩略图重抓要花时间，别让人手滑）
      box.querySelectorAll('[data-mb-clear]').forEach(function (btn) {
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          const what = btn.getAttribute('data-mb-clear');
          const label = what === 'cover' ? '封面与歌词' : what === 'thumb' ? '列表缩略图' : '全部缓存';
          const tip = what === 'thumb' || what === 'all'
            ? '缩略图清掉后，列表滚动时会重新抓一遍封面（已下载的封面文件不受影响）。'
            : '';
          const ask = (typeof showConfirm === 'function')
            ? showConfirm('清空' + label, '确定清空' + label + '吗？' + tip)
            : Promise.resolve(true);
          ask.then(function (ok) {
            if (!ok) return;
            mb.clearCache(what).then(function (r) {
              const freed = r && r.freedBytes ? fmtBytes(r.freedBytes) : '0 B';
              toastBox('已清空，释放 ' + freed);
              refreshCacheInfo();
            }).catch(function () { toastBox('清空失败'); });
          });
        });
      });

      // 海报封面预缓存开关（1.0.34）
      const warmBtn = box.querySelector('#mb-warm-btn');
      if (warmBtn) {
        warmBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          const wasOn = warmEnabled();
          try {
            S.settings.autoWarmCover = !wasOn;
            if (typeof saveConfig === 'function') saveConfig();
          } catch (e) {}
          if (wasOn) { warmStop(); toastBox('已关闭：海报封面不再自动缓存'); }
          else { WARM.stop = false; warmStart(); toastBox('已开启：后台开始缓存海报封面'); }
          setTimeout(warmUpdateUI, 120);
        });
      }
      warmUpdateUI();

      // 面板每次打开都重新统计（清缓存、抓新封面后数字会变）
      const modal = document.getElementById('settings-modal');
      if (modal) {
        new MutationObserver(function () {
          if (!modal.hidden) setTimeout(refreshCacheInfo, 60);
        }).observe(modal, { attributes: true, attributeFilter: ['hidden'] });
      }
      refreshCacheInfo();
    } catch (e) {
      console.warn('[mb] installCachePanel failed', e);
    }
  }

  function refreshCacheInfo() {
    try {
      if (!document.getElementById('mb-cache-block')) return;
      mb.cacheInfo().then(function (r) {
        if (!r || !r.ok) return;
        const set = function (id, v) { const el = document.getElementById(id); if (el) el.textContent = v; };
        set('mb-cache-path-cover', r.coverDir || '—');
        set('mb-cache-path-thumb', r.thumbDir || '—');
        set('mb-cache-size-cover', fmtBytes(r.coverBytes) + ' · ' + (r.coverCount || 0) + ' 张 / ' + (r.lyricsCount || 0) + ' 个歌词');
        set('mb-cache-size-thumb', fmtBytes(r.thumbBytes) + ' · ' + (r.thumbCount || 0) + ' 张');
        set('mb-cache-total', '合计 ' + fmtBytes(r.totalBytes));
        ['mb-cache-path-cover', 'mb-cache-path-thumb'].forEach(function (id) {
          const el = document.getElementById(id);
          if (el) el.title = el.textContent;
        });
        warmUpdateUI();
      }).catch(function () {});
    } catch (e) {}
  }

  // ---------------- 1.0.35：均衡器重新上线 + 沉浸模式 ----------------
  // EQ 在 1.0.6 被整个下线过，原因是「一开就没声」：本地音频走 127.0.0.1 的回环服务，
  // 页面却在 localhost，属于跨源；<audio> 被 createMediaElementSource 接进 Web Audio 之后，
  // 跨源流会被判 tainted，Chromium 直接把 MediaElementSource 的输出静音。
  // 现在 MediaServer 会回 Access-Control-Allow-Origin，这里只要在每次设置 src 之前
  // 把 crossOrigin 标成 anonymous，整条链就是干净的了（analyser 能读到波形、声音也还在）。
  function installAudioCors() {
    try {
      const el = (typeof audio !== 'undefined' && audio) ? audio : document.querySelector('audio');
      if (!el || el.__mbCorsHooked) return;
      const desc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
      if (!desc || !desc.get || !desc.set) return;
      Object.defineProperty(el, 'src', {
        configurable: true,
        enumerable: true,
        get: function () { return desc.get.call(this); },
        set: function (v) {
          try {
            const s = String(v == null ? '' : v);
            // 注意顺序：bridge 早就把 HTMLMediaElement.prototype.src 换成「file:/// → 127.0.0.1」的
            // 转换器了，所以这里拿到的是**转换前**的 file:/// 路径，两种形式都要认。
            // 只给本地流开 CORS：外链电台那边不一定回 CORS 头，乱加反而会放不出来。
            const isLocal = s.indexOf('file:///') === 0 ||
              /^https?:\/\/(127\.0\.0\.1|localhost):\d+\//.test(s);
            this.crossOrigin = isLocal ? 'anonymous' : null;
          } catch (e) {}
          desc.set.call(this, v);
        }
      });
      el.__mbCorsHooked = true;
    } catch (e) { console.warn('[mb] installAudioCors', e); }
  }

  // 工具菜单里的「均衡器」入口（1.0.35 加回）。app.js 的 .batch-item 监听只认它自己那几个
  // action，mb-eq 不匹配所以什么都不做；这里用捕获阶段抢先把面板打开并收起菜单。
  function installEqEntry() {
    try {
      const menu = document.getElementById('batch-menu');
      if (!menu) return;
      menu.querySelectorAll('.batch-item[data-action="mb-eq"]').forEach(function (item) {
        if (item.dataset.mbEqBound === '1') return;
        item.dataset.mbEqBound = '1';
        item.addEventListener('click', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          try {
            menu.hidden = true;
            if (typeof hideMenuOverlay === 'function') hideMenuOverlay();
          } catch (e) {}
          try {
            // 必须走 app.js 的 openEqModal()，不能裸调 showModal：
            // 它除了显示弹窗还要 buildEqBandsUI + ensureEqCtx + syncEqUI + drawEqCurve，
            // 少了后面三步面板打开就是一片空白（滑条停在 0.0、曲线 canvas 一个像素都没画、
            // 预设下拉显示的是 HTML 里的默认项而不是当前 eq.preset）。1.0.35 真机踩过。
            if (typeof openEqModal === 'function') openEqModal();
            else showModal('eq-modal');
          } catch (e) { console.warn('[mb] open eq', e); }
        }, true);
      });
    } catch (e) {}
  }

  // ---------------- 1.0.34：海报封面自动预缓存 ----------------
  // 用户原话：「请自动缓存海报页面的高清海报 而不是每次点击处才会加载」。
  // 之前每切一首歌，全屏海报的大封面都是**当场**去联网抓（fetchAndApplyCover → mb.fetchCover），
  // 网络慢就先白一片、或者显示兜底音符。这里改成后台按顺序把曲库里还没有本地封面的歌
  // 一路抓下来，存成 `<歌手 - 歌名>.jpg`（跟桌面版同一套命名，原图字节直存、不压缩），
  // 存完 mb.saveCover 会把 key 登记进 S.localCoverFiles；以后切歌走本地分支，读文件即出图。
  //
  // 节流与自我保护：一次只跑一首，播放中 700ms、暂停时 260ms 间隔；失败的在本次进程内
  // 拉黑不再重试（死链别无限打）；关掉开关立即停；曲库没加载完就等着。
  const WARM = {
    queue: [], running: false, stop: false,
    total: 0, done: 0, ok: 0, fail: 0,
    failSet: new Set(), timer: null
  };
  try {
    window.__mbWarmState = function () {
      return { on: warmEnabled(), running: WARM.running, total: WARM.total, done: WARM.done, ok: WARM.ok, fail: WARM.fail, left: WARM.queue.length };
    };
  } catch (e) {}

  function warmEnabled() {
    try { return !(S && S.settings && S.settings.autoWarmCover === false); } catch (e) { return true; }
  }

  function warmQueue() {
    const out = [];
    let tracks = [];
    try { tracks = (S && S.tracks) || []; } catch (e) {}
    for (let i = 0; i < tracks.length; i++) {
      const t = tracks[i];
      if (!t || !t.path || t.isPlaceholder) continue;
      if (!t.title) continue;
      const key = cacheKeyOf(t.artist, t.title);
      if (S.localCoverFiles && S.localCoverFiles.has(key)) continue;   // 已经有本地封面
      if (WARM.failSet.has(key)) continue;                             // 本轮拉黑过
      out.push(t);
    }
    return out;
  }

  function warmStart() {
    if (!warmEnabled() || WARM.running) return;
    let n = 0;
    try { n = (S && S.tracks) ? S.tracks.length : 0; } catch (e) {}
    if (!n) { WARM.timer = setTimeout(warmStart, 6000); return; }   // 曲库还没扫完
    WARM.queue = warmQueue();
    WARM.total = WARM.queue.length;
    WARM.done = 0; WARM.ok = 0; WARM.fail = 0;
    warmUpdateUI();
    if (!WARM.queue.length) return;
    WARM.running = true; WARM.stop = false;
    warmStep();
  }

  function warmStop() {
    WARM.stop = true;
    WARM.running = false;
    if (WARM.timer) { clearTimeout(WARM.timer); WARM.timer = null; }
    warmUpdateUI();
  }

  function warmStep() {
    if (WARM.stop || !WARM.running) { WARM.running = false; warmUpdateUI(); return; }
    if (!warmEnabled()) { WARM.running = false; warmUpdateUI(); return; }
    const t = WARM.queue.shift();
    if (!t) { WARM.running = false; warmUpdateUI(); return; }
    const artist = t.artist || '', title = t.title || '';
    const key = cacheKeyOf(artist, title);
    let p;
    try { p = mb.fetchCover(artist, title); } catch (e) { p = Promise.reject(e); }
    p.then(function (r) {
      if (!r || !r.ok || !r.dataUrl) throw new Error('no cover');
      const saveDir = (S && S.settings && S.settings.cachePath) || '';
      return mb.saveCover(r.dataUrl, saveDir, artist, title);
    }).then(function () {
      WARM.ok++;
    }).catch(function () {
      WARM.fail++;
      WARM.failSet.add(key);
    }).then(function () {
      WARM.done++;
      const gap = (S && S.playing) ? 700 : 260;
      WARM.timer = setTimeout(warmStep, gap);
      if (WARM.done % 5 === 0 || !WARM.queue.length) warmUpdateUI();
    });
  }

  function warmUpdateUI() {
    try {
      const p = document.getElementById('mb-warm-progress');
      const tip = document.getElementById('mb-warm-tip');
      const btn = document.getElementById('mb-warm-btn');
      const on = warmEnabled();
      if (btn) btn.textContent = on ? '暂停' : '开启';
      if (p) {
        const left = WARM.queue.length;
        if (!on) p.textContent = '已关闭';
        else if (!left) p.textContent = '已全部缓存';
        else p.textContent = (WARM.running ? '缓存中 · 剩 ' : '已暂停 · 剩 ') + left + ' 首';
      }
      if (tip) {
        if (!on) tip.textContent = '关闭后不再自动下载封面，海报页仍会在点开时临时联网抓';
        else if (!WARM.queue.length && !WARM.running) tip.textContent = '曲库里每首歌的封面都已存在本地，点开海报页直接出图';
        else if (WARM.running) tip.textContent = '后台把封面原图存到本地，「缓存位置」里的封面数量会一直涨';
        else tip.textContent = '已暂停，点右侧按钮继续';
      }
    } catch (e) {}
  }

  // ---------------- 1.0.33：浮层弹窗可拖动（松手不记忆，关闭即复位） ----------------
  // 需求原话：「只需要出来弹窗能拖动就行，关闭弹窗重新点开之后位置还是保持跟之前一样，
  // 而不是拖动后的位置」。所以这里做的是「本次打开期间可挪，一关就归位」，故意不做位置记忆。
  //
  // 实现要点：
  //  · 用独立 CSS 属性 `translate`，不用 transform —— .queue-panel 的滑入动画靠
  //    transform:translateX(100%/.open→0)，.modal-box 的入场也吃 transform，
  //    两者混用会把动画顶掉。translate 是另一个独立属性，可以叠加。
  //  · 拖动柄只绑标题栏（.settings-pop-head / .queue-head / .modal-head …），
  //    这样卡片内部的按钮、列表、滑块完全不受影响。
  //  · 位移做视口夹取：面板至少要留 80×60 露在外面，拖不出屏幕。
  //  · 复位靠 MutationObserver 盯 hidden / class：一关就清掉 translate。
  const DRAG_PANELS = [
    { sel: '#settings-modal', handle: '.settings-pop-head' },
    { sel: '#queue-panel', handle: '.queue-head' },
    { sel: '#theme-popover', handle: '.theme-popover-head' },
    { sel: '#desktop-lyric-menu', handle: '.dlm-head, .desktop-lyric-menu-head' },
    { sel: '#mb-mix .mb-mix-card', handle: '.mb-mix-head', watch: '#mb-mix' },
    // 各类 .modal 的卡片：hidden 挂在父级 .modal 上，所以要看父级
    { sel: '.modal-box', handle: '.modal-head', watchClosest: '.modal' }
  ];

  function panelDragOffset(el) {
    const m = /(-?[\d.]+)px\s+(-?[\d.]+)px/.exec(el.style.translate || '');
    return m ? [parseFloat(m[1]), parseFloat(m[2])] : [0, 0];
  }

  function isPanelClosed(el) {
    if (el.hidden) return true;
    // 队列抽屉/主题浮层这类靠 class 开关
    if (el.classList.contains('queue-panel') && !el.classList.contains('open')) return true;
    return false;
  }

  // 拖动柄的 touch-action 必须给「整棵子树」都设上：touch-action 不是继承属性，
  // 只在标题栏容器上设没用 —— 手指按在标题文字那个 <span> 上时，浏览器按 span 的
  // auto 判定手势，一拖就发 pointercancel（1.0.33 第一版 modal 拖不动就是这么来的）。
  function ensureDragStyle() {
    if (document.getElementById('mb-drag-style')) return;
    const st = document.createElement('style');
    st.id = 'mb-drag-style';
    st.textContent =
      '.mb-drag-handle,.mb-drag-handle *{touch-action:none!important;-webkit-user-select:none!important;user-select:none!important;}';
    document.head.appendChild(st);
  }

  // 命中与位移一律用「屏幕坐标」screenX/screenY，不用 clientX/clientY。
  // 原因（1.0.33 实测）：弹窗里有输入框、软键盘弹起时，WebView 的
  // visualViewport 会变成 offsetTop=193 / height=437，此时把手指按在屏幕
  // y=332 的标题栏上，事件报出来的却是 clientY=525（正好多了一个 offsetTop）。
  // 拿 clientY 做命中判断会整体落到卡片外面的遮罩上，拖动永远起不来；
  // 而 screenY 始终是 332，是干净的。屏幕坐标做差值也天然不受这个偏移影响。
  function eventPoint(e) {
    const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || null;
    if (t) return [Number(t.screenX) || 0, Number(t.screenY) || 0];
    let x = e.screenX, y = e.screenY;
    if ((!x && !y) && (e.clientX || e.clientY)) { x = e.clientX; y = e.clientY; }  // 合成事件兜底
    return [Number(x) || 0, Number(y) || 0];
  }

  function isNoDragZone(node) {
    return !!(node && node.closest && node.closest('button, input, a, textarea, select, [data-close]'));
  }

  // 找出手指/光标真正压在哪个可拖标题栏上
  function handleAt(x, y) {
    const live = dragRegs.filter(function (r) { return !isPanelClosed(r.watch || r.el); });
    if (!live.length) return null;
    // 主路径：命中测试用 CSS 坐标，不受事件 clientY 偏移影响
    let hit = null;
    try { hit = document.elementFromPoint(x, y); } catch (err) { hit = null; }
    if (hit && hit.closest) {
      const h = hit.closest('.mb-drag-handle');
      if (h && !isNoDragZone(hit)) {
        for (let i = 0; i < live.length; i++) if (live[i].handle === h) return live[i];
      }
    }
    // 兜底：按标题栏矩形判断（elementFromPoint 在视口位移时也可能不准）
    for (let i = 0; i < live.length; i++) {
      const reg = live[i];
      const r = reg.handle.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
      if (isNoDragZone(hit)) return null;
      return reg;
    }
    return null;
  }

  function applyDrag(dx, dy) {
    const c = dragCtx;
    if (!c) return;
    const el = c.reg.el;
    const r = c.rect;
    const w = r.width, h = r.height;
    const KEEP_X = 80, KEEP_Y = 60;   // 至少要留这么多在屏内
    let minX = -(r.left + w - KEEP_X);
    let maxX = innerWidth - KEEP_X - r.left;
    let minY = -(r.top + h - KEEP_Y);
    let maxY = innerHeight - KEEP_Y - r.top;
    if (minX > maxX) { minX = maxX = (minX + maxX) / 2; }
    if (minY > maxY) { minY = maxY = (minY + maxY) / 2; }
    const nx = Math.min(Math.max(c.bx + dx, minX), maxX);
    const ny = Math.min(Math.max(c.by + dy, minY), maxY);
    el.style.translate = nx.toFixed(1) + 'px ' + ny.toFixed(1) + 'px';
  }

  function startDrag(reg, x, y) {
    const [bx, by] = panelDragOffset(reg.el);
    dragCtx = { reg: reg, x0: x, y0: y, bx: bx, by: by, rect: reg.el.getBoundingClientRect(), moved: false };
    reg.handle.style.cursor = 'grabbing';
  }

  function moveDrag(x, y) {
    const c = dragCtx;
    if (!c) return;
    const dx = x - c.x0, dy = y - c.y0;
    if (!c.moved && Math.abs(dx) < 4 && Math.abs(dy) < 4) return;   // 手抖不算拖
    c.moved = true;
    // rect 是拖动开始时的（已含当时的 translate），所以夹取基准要用未位移的左上角
    applyDrag(dx, dy);
  }

  // 拖动结束后吞掉紧跟的一次 click，避免「拖着标题栏松手」被当成点击
  function swallowClickOnce() {
    const swallow = function (ev) { ev.stopPropagation(); ev.preventDefault(); };
    document.addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(function () { document.removeEventListener('click', swallow, true); }, 350);
  }

  function endDrag() {
    const c = dragCtx;
    if (!c) return;
    dragCtx = null;
    try { c.reg.handle.style.cursor = 'grab'; } catch (err) {}
    if (c.moved) swallowClickOnce();
  }

  let dragCtx = null;
  const dragRegs = [];

  function bindDragEvents() {
    if (window.__mbDragBound === '1') return;
    window.__mbDragBound = '1';

    // 手势一开始就把滚动按住：手指压在遮罩上时 touch-action 是 auto，
    // 不拦住的话浏览器会把手势判成滚动，紧接着发 pointercancel，拖动只走一两帧就断。
    document.addEventListener('touchstart', function (e) {
      if (dragCtx) return;
      const p = eventPoint(e);
      const reg = handleAt(p[0], p[1]);
      if (!reg) return;
      if (e.cancelable) e.preventDefault();
      startDrag(reg, p[0], p[1]);
    }, { capture: true, passive: false });

    document.addEventListener('touchmove', function (e) {
      if (!dragCtx) return;
      if (e.cancelable) e.preventDefault();
      const p = eventPoint(e);
      moveDrag(p[0], p[1]);
    }, { capture: true, passive: false });

    document.addEventListener('touchend', endDrag, true);
    document.addEventListener('touchcancel', endDrag, true);

    // 鼠标路径（桌面浏览器里调试用）
    document.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || (typeof e.button === 'number' && e.button !== 0)) return;
      if (dragCtx) return;
      const reg = handleAt(e.clientX, e.clientY);
      if (!reg) return;
      e.preventDefault();
      startDrag(reg, e.clientX, e.clientY);
    }, true);
    document.addEventListener('pointermove', function (e) {
      if (!dragCtx || e.pointerType !== 'mouse') return;
      moveDrag(e.clientX, e.clientY);
    }, true);
    document.addEventListener('pointerup', function (e) {
      if (!dragCtx || e.pointerType !== 'mouse') return;
      endDrag();
    }, true);
  }

  function makePanelDraggable(el, handleSel, watchEl) {
    if (!el || el.dataset.mbDraggable === '1') return;
    // 优先用标题栏当手柄；没有标题栏的小卡片（如 .confirm-box）退回整卡，
    // 按下落在按钮/输入框上时 handleAt 会直接放行，不会误拖。
    const handle = (handleSel ? el.querySelector(handleSel) : null) || el;
    if (!handle) return;
    ensureDragStyle();
    el.dataset.mbDraggable = '1';
    handle.classList.add('mb-drag-handle');
    handle.style.touchAction = 'none';   // 别让浏览器把拖动当成滚动
    handle.style.cursor = 'grab';

    if (dragRegs.some(function (r) { return r.handle === handle; })) return;
    dragRegs.push({ el: el, handle: handle, watch: watchEl || null });

    // 一关就复位：不记忆位置，下次打开还在原处
    const target = watchEl || el;
    try {
      const mo = new MutationObserver(function () {
        if (isPanelClosed(target)) el.style.translate = '';
      });
      mo.observe(target, { attributes: true, attributeFilter: ['hidden', 'class'] });
    } catch (err) {}
  }

  function installPanelDrag() {
    try {
      bindDragEvents();
      DRAG_PANELS.forEach(function (cfg) {
        document.querySelectorAll(cfg.sel).forEach(function (el) {
          let watch = null;
          // 先就近找父级（.mb-mix / .modal 这类可能还没建出来），再退回全局查询
          if (cfg.watch) watch = el.closest(cfg.watch) || document.querySelector(cfg.watch);
          else if (cfg.watchClosest) watch = el.closest(cfg.watchClosest);
          makePanelDraggable(el, cfg.handle, watch || undefined);
        });
      });
    } catch (e) {}
  }

  // ---------------- 1.0.28：左上角 logo → 安卓版仓库 ----------------
  // app.js 里给 #logo-home 绑的是桌面版仓库（https://github.com/sunmanxu/MusicSMX），
  // 安卓版点进去会跑到隔壁仓库；这里克隆节点换掉那个 handler，改跳安卓版仓库。
  const ANDROID_REPO_URL = 'https://github.com/sunmanxu/MusicSMX-Android';
  function installLogoGithub() {
    try {
      const logo = document.getElementById('logo-home');
      if (!logo || logo.dataset.mbRepoBound === '1') return;
      const clone = logo.cloneNode(true);
      clone.dataset.mbRepoBound = '1';
      clone.title = '打开 GitHub 上的安卓版仓库';
      clone.style.cursor = 'pointer';
      clone.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        try { if (typeof toast === 'function') toast('正在打开安卓版 GitHub 仓库'); } catch (_) {}
        nativeCall('openExternal', { url: ANDROID_REPO_URL }).catch(function () {
          nativeCall('updateOpenPage', { url: ANDROID_REPO_URL }).catch(function () {});
        });
      });
      if (logo.parentNode) logo.parentNode.replaceChild(clone, logo);
    } catch (e) {}
  }

  // ---------------- 1.0.27：播放模式三态顺序 ----------------
  // 用户要求：点顺序播放（列表循环）之后先到「随机播放」，再到「单曲循环」。
  // 桌面版 app.js 里写死 MODE_ORDER = ['list', 'one', 'shuffle']，那是 const，从外面改不了；
  // 但 cycleMode / buildShuffleOrder / renderModeBtn / saveConfig / toast 都是 app.js 顶层的全局函数，
  // 所以这里重写一份 cycleMode（挂在 window 上，app.js 内部的 cycleMode() 调用会解析到这个新函数，
  // 托盘/媒体键那条 cycle-mode 路径也跟着变），再把两个按钮克隆一遍换掉 app.js 绑定的旧 handler。
  const MODE_CYCLE = ['list', 'shuffle', 'one'];
  const MODE_LABEL = { list: '顺序循环', one: '单曲循环', shuffle: '随机播放' };
  function mbCycleMode() {
    try {
      const i = Math.max(0, MODE_CYCLE.indexOf(S.mode));
      S.mode = MODE_CYCLE[(i + 1) % MODE_CYCLE.length];
      if (S.mode === 'shuffle' && typeof buildShuffleOrder === 'function') buildShuffleOrder(true);
      if (typeof renderModeBtn === 'function') renderModeBtn();
      if (typeof toast === 'function') toast('播放模式：' + (MODE_LABEL[S.mode] || S.mode));
      if (typeof saveConfig === 'function') saveConfig();
      const qp = document.getElementById('queue-panel');
      if (qp && qp.classList.contains('open') && typeof renderQueuePanel === 'function') renderQueuePanel();
    } catch (e) {
      console.warn('[mb] cycleMode 失败', e);
    }
  }
  function rebindModeButton(id) {
    const btn = document.getElementById(id);
    if (!btn || btn.dataset.mbModeBound === '1') return;
    const clone = btn.cloneNode(true);
    clone.dataset.mbModeBound = '1';
    clone.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopImmediatePropagation();
      mbCycleMode();
    });
    if (btn.parentNode) btn.parentNode.replaceChild(clone, btn);
  }
  function installModeCycleOrder() {
    try {
      if (typeof window.cycleMode === 'function' && !window.cycleMode.__mbWrapped) {
        mbCycleMode.__mbWrapped = true;
        window.cycleMode = mbCycleMode;
      }
      rebindModeButton('btn-mode');   // 歌单页页脚
      rebindModeButton('pf-mode');    // 播放页（海报页）
    } catch (e) {}
  }
  try { window.__mbModeCycle = mbCycleMode; } catch (e) {}

  // ---------------- 1.0.23：工具菜单「自动修复」合并「批量下载」 ----------------
  // 用户要求：工具按钮里这两个合成一个 —— 点「自动修复」时，修完信息顺手把专辑封面和歌词缓存下来。
  // 不碰 app.js：autoFixAll / startBatchDownload / showConfirm 都是 app.js 顶层的全局函数，
  // 这里把 autoFixAll 包一层（修完接着跑 startBatchDownload），
  // 并把 startBatchDownload 自己那个「批量下载」确认弹窗直接放过 ——
  // 用户刚在「自动修复确认」里点过确定，再弹一次纯属添乱。
  let toolboxMergeTries = 0;
  function installToolboxMerge() {
    try {
      // ① 菜单项：删掉「批量下载」，把「自动修复」改成合并后的说明
      const menu = document.getElementById('batch-menu');
      if (menu) {
        const bd = menu.querySelector('.batch-item[data-action="batch-download"]');
        if (bd && bd.parentNode) bd.parentNode.removeChild(bd);
        const af = menu.querySelector('.batch-item[data-action="auto-fix"]');
        if (af) {
          const t = af.querySelector('.batch-title');
          const d = af.querySelector('.batch-desc');
          if (t) t.textContent = '修复并缓存';
          if (d) d.textContent = '先联网改正歌曲信息，再把封面和歌词存到本地';
        }
      }
      // ② 确认弹窗钩子：记住「自动修复」到底点没点确定；「批量下载」的确认直接放过
      if (typeof window.showConfirm === 'function' && !window.__mbConfirmHooked) {
        const oc = window.showConfirm;
        window.showConfirm = function (title, text) {
          const ti = String(title || '');
          if (ti.indexOf('批量下载') >= 0) return Promise.resolve(true);
          const p = oc.apply(this, arguments);
          if (ti.indexOf('自动修复') >= 0) {
            return Promise.resolve(p).then(function (v) {
              window.__mbAutoFixConfirmed = !!v;
              return v;
            });
          }
          return p;
        };
        window.__mbConfirmHooked = true;
      }
      // ③ 把 autoFixAll 包起来：修完接缓存
      if (typeof window.autoFixAll === 'function' && !window.__mbAutoFixMerged) {
        const origFix = window.autoFixAll;
        window.autoFixAll = function () {
          window.__mbAutoFixConfirmed = false;
          // 1.0.24：修复循环里每首都固定等 200ms（app.js 为了不打断音频），1400 首就是近 5 分钟的纯等待。
          // 命中记忆的歌是零网络的，这 200ms 完全是干等 —— 所以修复期间把 200ms 这个档压到 30ms，
          // 结束时立刻还原（只动这一档，其它定时器不受影响）。
          clampFixTimers(true);
          const run = origFix.apply(this, arguments);
          const next = function () {
            // 在确认框里点了取消 → 不接着下载（不然等于绕过他本人的确认）
            if (!window.__mbAutoFixConfirmed) { clampFixTimers(false); return; }
            const dl = window.startBatchDownload;
            if (typeof dl !== 'function') { clampFixTimers(false); return; }
            try { toastBox('修复完成，开始缓存封面和歌词…'); } catch (e) {}
            // 缓存那段循环里也是每首固定等 200ms（同样压到 30ms），跑完一并还原
            return Promise.resolve(dl.apply(window, []))
              .catch(function () {})
              .then(function () { clampFixTimers(false); });
          };
          return Promise.resolve(run).then(next, next);
        };
        window.__mbAutoFixMerged = true;
      }
    } catch (e) {}
    // app.js 还没跑完时函数还不在，退避再试几次
    if (!window.__mbAutoFixMerged && toolboxMergeTries < 20) {
      toolboxMergeTries++;
      setTimeout(installToolboxMerge, 400);
    }
  }
  try { window.__mbToolboxMerge = installToolboxMerge; } catch (e) {}

  /** 修复循环期间把 200ms 这一档的定时器压到 30ms（只影响 setTimeout(…, 200) 这一种） */
  function clampFixTimers(on) {
    try {
      if (on) {
        if (window.__mbFixT0) return;
        const orig = window.setTimeout;
        window.__mbFixT0 = orig;
        window.setTimeout = function (fn, ms) {
          const args = Array.prototype.slice.call(arguments);
          if (ms === 200) args[1] = 30;
          return orig.apply(window, args);
        };
      } else if (window.__mbFixT0) {
        window.setTimeout = window.__mbFixT0;
        window.__mbFixT0 = null;
      }
    } catch (e) {}
  }

  // ---------------- 1.0.24：自动修复别把「已经核对过」的歌再联网查一遍 ----------------
  // 现象：app.js 的 autoFixAll 只跳过「已修复过(fixedTracks)」「已锁定」「占位缺失」三种，
  // 对「查完发现信息本来就对」的歌**不留任何记录** —— 于是每点一次自动修复，这些歌都要重新联网搜一遍
  // （一首 0.5~2 秒 + 循环里固定 200ms 间隔，1400 首就是四十分钟起步）。
  // 这里在 mb.autoFixTrack 上做一层本地记忆：核对通过的直接命中记忆、零网络返回 needFix:false；
  // 一条都没搜到的只记 7 天（可能只是当时网络抖了），过几天还会再试。
  const AUTOFIX_MEMO_KEY = 'mb_autofix_memo_v1';
  const AUTOFIX_GOOD_TTL = 30 * 24 * 3600 * 1000;   // 核对通过：30 天内不再重复查
  const AUTOFIX_MISS_TTL = 7 * 24 * 3600 * 1000;    // 一条都没搜到：7 天后再说
  let autofixMemo = null;
  let autofixMemoDirty = false;
  let autofixMemoTimer = 0;
  function loadAutoFixMemo() {
    if (autofixMemo) return autofixMemo;
    try { autofixMemo = JSON.parse(localStorage.getItem(AUTOFIX_MEMO_KEY) || '{}') || {}; }
    catch (e) { autofixMemo = {}; }
    return autofixMemo;
  }
  function autoFixFp(artist, title, album, duration) {
    const n = function (s) { return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase(); };
    return n(artist) + '|' + n(title) + '|' + n(album) + '|' + Math.round(Number(duration) || 0);
  }
  function readAutoFixMemo(fp) {
    const m = loadAutoFixMemo()[fp];
    if (!m) return null;
    const ttl = m.v ? AUTOFIX_GOOD_TTL : AUTOFIX_MISS_TTL;
    return (Date.now() - (m.t || 0) < ttl) ? m : null;
  }
  function flushAutoFixMemo() {
    autofixMemoTimer = 0;
    if (!autofixMemoDirty) return;
    autofixMemoDirty = false;
    try { localStorage.setItem(AUTOFIX_MEMO_KEY, JSON.stringify(loadAutoFixMemo())); } catch (e) {}
  }
  function writeAutoFixMemo(fp, v) {
    const m = loadAutoFixMemo();
    m[fp] = { v: v ? 1 : 0, t: Date.now() };
    const keys = Object.keys(m);
    if (keys.length > 5000) {
      keys.sort(function (a, b) { return (m[a].t || 0) - (m[b].t || 0); });
      for (let i = 0; i < Math.floor(keys.length / 2); i++) delete m[keys[i]];
    }
    // 一首一写 localStorage 太贵（1400 首就是 1400 次全量序列化）→ 攒 3 秒或 20 首写一次
    autofixMemoDirty = true;
    const pending = (writeAutoFixMemo._n = (writeAutoFixMemo._n || 0) + 1);
    if (pending % 20 === 0) flushAutoFixMemo();
    else if (!autofixMemoTimer) autofixMemoTimer = setTimeout(flushAutoFixMemo, 3000);
  }
  // 与 app.js 里生成 coverKey / lyricsKey 的 safeKey 保持完全一致
  function cacheKeyOf(artist, title) {
    return (String(artist || '') + ' - ' + String(title || ''))
      .replace(/[\\/:*?"<>|]/g, '_').trim().slice(0, 120).toLowerCase();
  }

  // ---------------- 应用内更新（1.0.21） ----------------
  // 流程：查 GitHub Release → 比版本号 → 下载到 cache/updates（带进度）→ 交系统安装器。
  // 签名/包名先在原生下载日志里验过，不一致就不往系统安装器里送，免得只留一句"未安装"。

  const UPD = {
    phase: 'idle', info: null, path: null, apk: null, busy: false, installed: false,
    latest: '', percent: 0, error: '', autoChecked: false
  };

  function verParts(v) {
    // 'MusicSMX-Android-v1.0.20' / 'android-v1.0.20' / 'phone-v1.0.0' / 'v1.0.20' / '1.0.20' / '1.0.3-beta' 都能吃
    const s = String(v || '').replace(/^(?:musicsmx-)?(?:android|phone)-/i, '').replace(/^v/i, '');
    const m = s.match(/^(\d+(?:\.\d+)*)/);
    if (!m) return null;
    return m[1].split('.').map(function (x) { return parseInt(x, 10) || 0; });
  }
  function cmpVer(a, b) {
    const A = verParts(a), B = verParts(b);
    if (!A || !B) return 0;
    const n = Math.max(A.length, B.length);
    for (let i = 0; i < n; i++) {
      const x = A[i] || 0, y = B[i] || 0;
      if (x !== y) return x > y ? 1 : -1;
    }
    return 0;
  }
  function fmtMB(bytes) {
    const b = Number(bytes) || 0;
    return b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB';
  }

  function updLine(text, kind) {
    const el = document.getElementById('mb-update-line');
    if (!el) return;
    el.textContent = text;
    el.setAttribute('data-kind', kind || '');
  }
  function updBar(pct, show) {
    const box = document.getElementById('mb-update-bar');
    if (!box) return;
    box.hidden = !show;
    const i = box.querySelector('i');
    if (i) i.style.width = Math.max(0, Math.min(100, Number(pct) || 0)) + '%';
  }
  function updBtn(text) {
    const b = document.getElementById('btn-check-update');
    if (b) b.textContent = text;
  }

  // Release 正文是 Markdown：这里只做"能读"的降级（去标题井号、去行内加粗/代码标记），
  // 不引 markdown 渲染器 —— 手机上这只是一段说明文字。
  function notesToPlain(md) {
    return String(md || '')
      .replace(/\r\n/g, '\n')
      .replace(/^#{1,6}\s*/gm, '')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/^\s*[-*]\s+/gm, '· ')
      .replace(/^\s*---+\s*$/gm, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
  // ---- 更新说明弹窗（1.0.3）----
  // 之前把 Release 正文塞在设置面板状态行下面，手机上又挤又看不全；
  // 现在检查完单独弹一张：标题=版本，副标题=当前版本/包大小，正文可滚，底部两个按钮。
  const UPD_MODAL = { onOk: null, wired: false };
  function closeUpdateModal() {
    const m = document.getElementById('mb-update-modal');
    if (m) m.hidden = true;
    UPD_MODAL.onOk = null;
  }
  function wireUpdateModal() {
    if (UPD_MODAL.wired) return;
    const m = document.getElementById('mb-update-modal');
    if (!m) return;
    UPD_MODAL.wired = true;
    ['mb-update-modal-x', 'mb-update-mask', 'mb-update-modal-later'].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', closeUpdateModal);
    });
    const ok = document.getElementById('mb-update-modal-ok');
    if (ok) ok.addEventListener('click', function () {
      const cb = UPD_MODAL.onOk;
      closeUpdateModal();
      if (typeof cb === 'function') cb();
    });
  }
  function openUpdateModal(opt) {
    opt = opt || {};
    wireUpdateModal();
    const m = document.getElementById('mb-update-modal');
    if (!m) return;
    const t = document.getElementById('mb-update-modal-title');
    const sub = document.getElementById('mb-update-modal-sub');
    const notes = document.getElementById('mb-update-modal-notes');
    const later = document.getElementById('mb-update-modal-later');
    const ok = document.getElementById('mb-update-modal-ok');
    if (t) t.textContent = opt.title || '更新';
    if (sub) { sub.textContent = opt.sub || ''; sub.hidden = !opt.sub; }
    if (notes) {
      const body = notesToPlain(opt.notes);
      notes.textContent = body || '这一版没有写更新说明。';
      notes.scrollTop = 0;
    }
    if (later) { later.textContent = opt.laterText || '稍后'; later.hidden = !!opt.hideLater; }
    if (ok) ok.textContent = opt.okText || '下载并安装';
    UPD_MODAL.onOk = opt.onOk || null;
    m.hidden = false;
  }

  function updCurrentVersion() {
    return (mb && mb.version ? String(mb.version).replace(/-android$/, '') : '');
  }

  /** 平板端顶栏版本胶囊（对齐 PC 端 update-chip 状态机） */
  function renderTabVer() {
    const el = document.getElementById('mb-tab-ver');
    if (!el) return;
    const ver = updCurrentVersion() || el.dataset.version || '1.1.1';
    el.dataset.version = ver;
    let text = 'v' + ver;
    let cls = '';
    let title = '当前版本 v' + ver + '（已是最新，点一下检查更新）';
    if (UPD.phase === 'checking') {
      title = '正在检查更新…';
    } else if (UPD.phase === 'ready') {
      text = '有更新版本';
      cls = 'avail';
      title = '发现新版本 ' + (UPD.latest || '') + '（当前 v' + ver + '），点击查看更新并下载';
    } else if (UPD.phase === 'downloading') {
      text = '下载中 ' + UPD.percent + '%';
      cls = 'avail busy';
      title = '新版本 ' + (UPD.latest || '') + ' 正在下载…';
    } else if (UPD.phase === 'downloaded') {
      text = '安装 ' + (UPD.latest || '新版本');
      cls = 'avail';
      title = '新版本 ' + (UPD.latest || '') + ' 已下载好，点击安装';
    } else if (UPD.phase === 'sigMismatch') {
      text = '去网页下载';
      cls = 'avail';
      title = '安装包签名不一致，点击打开网页手动下载';
    } else if (UPD.phase === 'error') {
      title = '上次检查更新失败：' + (UPD.error || '网络错误') + '（点一下重试）';
    } else if (UPD.phase === 'latest') {
      title = '当前版本 v' + ver + '（已是最新，点一下重新检查）';
    }
    el.textContent = text;
    el.className = 'mb-tab-ver' + (cls ? ' ' + cls : '');
    el.title = title;
    el.dataset.phase = UPD.phase;
  }

  function openUpdateReleasePage() {
    const url = (UPD.info && UPD.info.htmlUrl) || 'https://github.com/sunmanxu/MusicSMX-Android/releases';
    mb.openUpdatePage(url);
  }

  function showUpdateFoundModal(r, cur) {
    const size = r && r.asset ? fmtMB(r.asset.size) : '';
    const latestShow = UPD.latest || ('v' + String((r && r.tag) || '').replace(/^v/i, ''));
    openUpdateModal({
      title: '发现新版本 ' + latestShow,
      sub: '当前版本 ' + cur + (size ? ' · 安装包 ' + size : ''),
      notes: r && r.notes,
      okText: '下载并安装',
      laterText: '稍后',
      onOk: doDownloadAndInstall
    });
  }

  function bindTabVer() {
    const el = document.getElementById('mb-tab-ver');
    if (!el || el.dataset.bound === '1') return;
    el.dataset.bound = '1';
    el.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (UPD.busy) {
        if (UPD.phase === 'downloading') {
          try { toast('新版本正在下载 ' + UPD.percent + '%'); } catch (_) {}
        }
        return;
      }
      if (UPD.phase === 'downloaded') { installDownloaded(); return; }
      if (UPD.phase === 'sigMismatch') { openUpdateReleasePage(); return; }
      if (UPD.phase === 'ready' && UPD.info) {
        const cur = (UPD.info.current && UPD.info.current.versionName) || updCurrentVersion();
        showUpdateFoundModal(UPD.info, cur);
        return;
      }
      doCheckUpdate();
    });
    renderTabVer();
  }

  function mbAutoCheckUpdate() {
    if (typeof MB_IS_PHONE !== 'undefined' && MB_IS_PHONE) return;
    if (UPD.autoChecked || UPD.busy || UPD.phase !== 'idle') return;
    UPD.autoChecked = true;
    setTimeout(function () {
      if (!MB_IS_PHONE && UPD.phase === 'idle' && !UPD.busy) doCheckUpdate({ silent: true });
    }, 1500);
  }

  /** 点第一下：去 GitHub 看有没有新版本；silent=true 时启动静默检查，不弹窗 */
  function doCheckUpdate(opts) {
    opts = opts || {};
    const silent = !!opts.silent;
    if (UPD.busy) return;
    UPD.busy = true;
    UPD.installed = false;
    UPD.error = '';
    UPD.phase = 'checking';
    renderTabVer();
    if (!silent) {
      updBtn('检查中…');
      updBar(0, false);
      updLine('正在查 GitHub 上的最新版本…', 'warn');
    }
    mb.checkUpdate().then(function (r) {
      UPD.busy = false;
      updBtn('检查更新');
      if (!r || !r.ok) {
        const msg = (r && r.error) || '检查失败';
        UPD.error = msg;
        UPD.phase = 'error';
        renderTabVer();
        if (!silent) updLine('检查失败：' + msg + '（网络不通或仓库还没发过 Release）', 'bad');
        return;
      }
      UPD.info = r;
      const cur = (r.current && r.current.versionName) || updCurrentVersion();
      const latest = r.tag || '';
      const latestShow = String(latest).replace(/^(?:musicsmx-)?(?:android|phone)-v/i, 'v');
      UPD.latest = latestShow;
      if (cmpVer(latest, cur) > 0) {
        UPD.phase = 'ready';
        renderTabVer();
        const size = r.asset ? fmtMB(r.asset.size) : '';
        updLine('发现新版本 ' + latestShow + '（当前 ' + cur + (size ? '，安装包 ' + size : '') + '）', 'good');
        updBtn('下载并安装');
        // 静默检查只把顶栏胶囊点亮成「有更新版本」，不打扰正在听歌
        if (!silent) showUpdateFoundModal(r, cur);
      } else {
        UPD.phase = 'latest';
        renderTabVer();
        updLine('已是最新版本（' + cur + '，GitHub 上最新是 ' + latestShow + '）', 'good');
        if (!silent) openUpdateModal({
          title: '已是最新版本',
          sub: '当前版本 ' + cur + ' · GitHub 最新 ' + latestShow,
          notes: r.notes,
          okText: '知道了',
          hideLater: true
        });
      }
    }).catch(function (e) {
      UPD.busy = false;
      updBtn('检查更新');
      const msg = String(e && e.message || e);
      UPD.error = msg;
      UPD.phase = 'error';
      renderTabVer();
      if (!silent) updLine('检查失败：' + msg, 'bad');
    });
  }

  /** 点第二下：下载 + 校验 + 安装 */
  function doDownloadAndInstall() {
    if (UPD.busy) return;
    const info = UPD.info;
    if (!info || !info.asset) { updLine('没拿到安装包地址，重新检查一次', 'bad'); return; }
    UPD.busy = true;
    UPD.phase = 'downloading';
    UPD.percent = 0;
    renderTabVer();
    updBtn('下载中…');
    updLine('开始下载…', 'warn');
    updBar(0, true);
    mb.downloadUpdate(info.asset.url, info.asset.name, info.asset.size, function (p) {
      const pct = Number(p.percent) >= 0 ? Number(p.percent) : 0;
      UPD.percent = Math.max(0, Math.min(100, Math.round(pct)));
      renderTabVer();
      updBar(pct, true);
      updLine('下载中 ' + pct + '%（' + fmtMB(p.bytes) + ' / ' + fmtMB(p.total) + '）', 'warn');
    }).then(function (r) {
      updBar(100, false);
      if (!r || !r.ok) {
        UPD.busy = false;
        UPD.phase = 'ready';
        renderTabVer();
        updBtn('重试下载');
        updLine('下载失败：' + ((r && r.error) || '未知错误'), 'bad');
        return;
      }
      UPD.apk = r;
      UPD.path = r.path;
      if (r.samePackage === false) {
        UPD.busy = false;
        UPD.phase = 'error';
        UPD.error = '安装包不是本应用的安装包（' + (r.apkPackage || '?') + '）';
        renderTabVer();
        updBtn('重新检查');
        updLine('这个包不是本应用的安装包（' + (r.apkPackage || '?') + '），没有安装', 'bad');
        return;
      }
      if (r.sameSigner === false) {
        // 同一个包名、不同签名：系统只会报"未安装"。先讲清楚，给出两条路。
        UPD.busy = false;
        UPD.phase = 'sigMismatch';
        renderTabVer();
        updBtn('去网页下载');
        updLine('包装好了，但签名和当前版本不一致（来自 CI 构建的包），系统不会覆盖安装；'
          + '可以「卸载重装」（配置会清空）或从网页手动下载', 'bad');
        return;
      }
      UPD.busy = false;
      UPD.phase = 'downloaded';
      renderTabVer();
      installDownloaded();
    }).catch(function (e) {
      UPD.busy = false;
      UPD.phase = 'ready';
      renderTabVer();
      updBtn('重试下载');
      updLine('下载失败：' + String(e && e.message || e), 'bad');
    });
  }

  function installDownloaded() {
    if (!UPD.path) return;
    if (UPD.busy) return;
    UPD.busy = true;
    UPD.phase = 'downloaded';
    renderTabVer();
    updBtn('安装中…');
    updLine('交给系统安装器…', 'warn');
    mb.installUpdate(UPD.path).then(function (r) {
      UPD.busy = false;
      if (!r || !r.ok) {
        renderTabVer();
        if (r && r.needPermission) {
          updBtn('已下载 · 继续安装');
          updLine('需要允许「安装未知应用」：已在设置页打开开关位置，打开后回来再点一次这个按钮', 'warn');
          return;
        }
        updBtn('重试安装');
        updLine('安装失败：' + ((r && r.error) || '未知错误'), 'bad');
        return;
      }
      UPD.installed = true;
      renderTabVer();
      updBtn('重新检查');
      updLine('已调起系统安装器，按提示完成安装即可（装完启动就是新版本）', 'good');
    }).catch(function (e) {
      UPD.busy = false;
      renderTabVer();
      updBtn('重试安装');
      updLine('安装失败：' + String(e && e.message || e), 'bad');
    });
  }

  function installUpdateCenter() {
    bindTabVer();
    mbAutoCheckUpdate();
    const old = document.getElementById('btn-check-update');
    if (!old || old.getAttribute('data-mb-upd') === '1') return;
    // app.js 里那句"即将上线"的占位 handler 是匿名函数，摘不掉，
    // 所以整颗按钮换成一个克隆（克隆节点不带任何 listener），再挂自己的。
    const btn = old.cloneNode(true);
    btn.setAttribute('data-mb-upd', '1');
    btn.textContent = '检查更新';
    old.parentNode.replaceChild(btn, old);
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (UPD.busy) return;
      // 状态机：idle/检查完但没新版 → 重新检查；有新版 → 下载安装；签名冲突 → 去网页
      if (UPD.phase === 'ready') { doDownloadAndInstall(); return; }
      if (UPD.phase === 'sigMismatch') { openUpdateReleasePage(); return; }
      if (UPD.path && !UPD.installed) { installDownloaded(); return; }
      doCheckUpdate();
    });
    updLine('点「检查更新」去 GitHub 看有没有新版本', '');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();


/* ==========================================================================
 * 以下三段为手机端专属补丁：常驻安装，内部按当前界面模式实时判断；
 * 平板端保持 HD 原样（不注入软键盘变量、不关自动沉浸、不改点外关闭行为）。
 * 折叠屏展开/折叠切换模式时也能即时生效，不需要重载页面。
 * ========================================================================== */
(function () {
function mbBottomIsPhone() {
  try { return !!(window.mbUi && window.mbUi.isPhone && window.mbUi.isPhone()); } catch (e) { return false; }
}

/* 手机版补丁（2026-12-11）：软键盘遮挡弹窗
 * WebView 是 overlay 键盘模式 —— manifest 的 windowSoftInputMode="adjustResize" 实测无效，
 * 键盘弹起后 innerHeight 仍是 821，只有 visualViewport.height 缩到 502。
 * 于是弹窗按 821 居中、底部按钮整块压进键盘下面。
 * 这里只把「键盘占多高」写进 CSS 变量 --kb-h，由 android.css 的手机块把 .modal 改成
 * calc(100% - var(--kb-h))，布局本身交给 CSS，不在这里动任何几何。
 * ========================================================================== */
(function installKeyboardInset() {
  const vv = window.visualViewport;
  if (!vv) return;
  let raf = 0;
  const apply = () => {
    raf = 0;
    if (!mbBottomIsPhone()) {
      document.documentElement.style.setProperty('--kb-h', '0px');
      document.documentElement.classList.remove('kb-open');
      return;
    }
    const kb = Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop));
    const val = kb > 40 ? kb + 'px' : '0px';
    document.documentElement.style.setProperty('--kb-h', val);
    document.documentElement.classList.toggle('kb-open', kb > 40);
  };
  const schedule = () => { if (!raf) raf = requestAnimationFrame(apply); };
  vv.addEventListener('resize', schedule);
  vv.addEventListener('scroll', schedule);
  apply();
})();

/* 手机版开关：取消播放页「静置 5 秒自动淡出 + 自动进沉浸」。
   app.js 的 pfSleep() 会先看这个标记，为真就直接返回 —— 界面一进去长什么样就一直
   什么样，要沉浸只能自己点右上角那颗 ⛶。 */
try {
  Object.defineProperty(window, '__mbNoAutoImmersive', {
    get: function () { return !!mbBottomIsPhone(); },
    configurable: true
  });
} catch (e) { if (mbBottomIsPhone()) window.__mbNoAutoImmersive = true; }

/* ===== 手机版浮层管家 =====================================================
   两件事，母本都没有：
   1) 点弹窗外面（蒙层）自动收回 —— 母本给每个 .modal 都放了
      <div class="modal-mask" data-close="xxx">，但只有一部分绑了监听，
      手机上蒙层面积大、手指很容易落在框外，点了没反应会以为卡死。
   2) 浮层互斥 —— 设置开着的时候再点排序，两个叠在一起互相遮挡。
   统一在这里兜：点空白收掉全部；任何一个浮层/弹窗被打开时，把其他的关掉。 */
(function installOverlayManager() {
  var POPOVER_SEL = [
    '#settings-modal', '.queue-panel', '#sort-menu', '#context-menu',
    '#online-track-menu', '#lyrics-source-menu', '#audio-device-menu',
    '#radio-context-menu', '#recycle-context-menu', '#import-history-submenu',
    '#search-panel', '#mb-confirm'
  ].join(',');

  function isShown(el) {
    if (!el || el.hidden) return false;
    var cs = getComputedStyle(el);
    // 不看 opacity：浮层有 0.2s 淡入，动画途中的 opacity 是 0，
    // 那一瞬间点外面会被判成"没打开"从而漏关。
    return cs.display !== 'none' && cs.visibility !== 'hidden';
  }

  function closePopover(el) {
    if (!el) return;
    var btn = null;
    if (el.id === 'settings-modal') btn = el.querySelector('.modal-close');
    else if (el.id === 'mb-confirm') btn = el.querySelector('[data-act="cancel"]');
    else if (el.classList && el.classList.contains('queue-panel')) btn = el.querySelector('#btn-queue-close');
    if (btn) { btn.click(); return; }
    el.hidden = true;
  }

  function closeModal(m) {
    if (!m) return;
    var btn = m.querySelector('.modal-close');
    if (btn) { btn.click(); return; }
    var any = m.querySelector('[data-close]');
    if (any) { any.click(); return; }
    m.hidden = true;
  }

  function shownPopovers(except) {
    return Array.prototype.filter.call(document.querySelectorAll(POPOVER_SEL), function (el) {
      return el !== except && isShown(el);
    });
  }
  function shownModals(except) {
    return Array.prototype.filter.call(document.querySelectorAll('.modal'), function (m) {
      return m !== except && isShown(m);
    });
  }

  /* 1) 点空白处收回。按钮/输入框不碰 —— 那些的点击要交给各自的开关逻辑，
        否则点「设置」会先被关掉再被打开，永远关不上。 */
  document.addEventListener('click', function (e) {
    if (!mbBottomIsPhone()) return;
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest(POPOVER_SEL) || t.closest('.modal-box')) return;
    if (t.closest('button, input, textarea, select, label, a')) return;
    // 点在蒙层上：只收最上面那一层弹窗
    if (t.closest('.modal-mask')) {
      var mm = t.closest('.modal');
      if (mm) closeModal(mm);
      return;
    }
    shownPopovers(null).forEach(closePopover);
    var mods = shownModals(null);
    if (mods.length) closeModal(mods[mods.length - 1]);
  }, true);

  /* 2) 互斥：谁刚打开，就把别人收掉 */
  var mo = new MutationObserver(function (muts) {
    if (!mbBottomIsPhone()) return;
    for (var i = 0; i < muts.length; i++) {
      var el = muts[i].target;
      if (!el || !el.matches) continue;
      if (!(el.matches('.modal') || el.matches(POPOVER_SEL))) continue;
      if (!isShown(el)) continue;
      shownPopovers(el).forEach(closePopover);
      shownModals(el).forEach(closeModal);
    }
  });
  var watch = function () {
    Array.prototype.forEach.call(document.querySelectorAll('.modal,' + POPOVER_SEL), function (el) {
      mo.observe(el, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch);
  else watch();
})();

})();
