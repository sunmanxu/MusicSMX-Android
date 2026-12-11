# MusicSMX 手机版（Android 竖屏）

MusicSMX 的手机版：本地音乐播放器，按 **手机竖屏** 重新排过界面，功能与桌面版 / 平板版一致
（SAF 选曲库、通知栏播放控制、封面歌词自动补全、元数据修复、歌单、均衡器等）。

- 包名：`cn.sunmanxu.musicsmx.phone`　应用名：MusicSMX 手机版
- 当前版本：`1.0.0`（versionCode 1）
- 手机版仓库：<https://github.com/sunmanxu/MusicSMX-Android>（本仓库）
- 平板 / 横屏版：[sunmanxu/MusicSMX-Android-HD](https://github.com/sunmanxu/MusicSMX-Android-HD)
- 桌面版：[sunmanxu/MusicSMX](https://github.com/sunmanxu/MusicSMX)

## 与平板版的差异

fork 自平板版，渲染层同源，差异集中在两处：

| 位置 | 作用 |
| --- | --- |
| `www/native/android.css` 末尾 `@media (max-width: 600px)` 块 | 手机竖屏的全部布局 / 尺寸 / 间距覆盖（36.x 分段） |
| `www/native/bridge.js` | 手机专属交互：顶栏键、长按歌曲操作面板、歌单面板、沉浸态、均衡器入口 |

原生侧只改标识：Java 包挪到 `cn.sunmanxu.musicsmx.phone`，`applicationId` / `namespace` / 应用名同步改掉，其余源码相同。
`www/index.html`、`www/app.js`、`www/style.css` 尽量与平板版保持一致。

## 构建与实测

```powershell
npm install
npx cap sync android
cd android; .\gradlew.bat assembleDebug; cd ..
```

真机脚本在 `test/`：`build-install.ps1`（构建+装机+启动+开 CDP 转发）、`m-shot.js`（截 WebView 画面）、
`m-tap.js`（按选择器点/长按）、`m-measure.js`（量几何与越界）、`m-audit.js`（整屏体检）。
截图与一次性探测脚本不进库（见 `.gitignore`）。

---

> 以下为 fork 时沿用的平板版 README 原文，发布流程与 CI 说明对本仓库同样适用（tag 仍走 `android-v*`）。

# MusicSMX 安卓版（HD / 平板）

MusicSMX 的安卓版：本地音乐播放器，主要给平板（横屏）用。支持 SAF 选曲库、通知栏播放控制、
专辑封面与歌词的多源自动补全、元数据批量修复，界面与桌面版保持一致。

- 包名：`cn.sunmanxu.musicsmx`　应用名：MusicSMX
- 下载安装：见 [Releases](https://github.com/sunmanxu/MusicSMX-Android-HD/releases)
- 桌面版：[sunmanxu/MusicSMX](https://github.com/sunmanxu/MusicSMX)

## 仓库与发布

- 仓库：`https://github.com/sunmanxu/MusicSMX-Android-HD`
- **独立仓库**，不和桌面版 `sunmanxu/MusicSMX` 混用：桌面版 tag 是 `v*`（且 `release.yml` 见 `v*` 就打桌面包），
  安卓版走 `android-v*`；两套构建工具链（Electron vs Gradle）和产物（exe vs APK）也完全不同。
- APK **不进版本库**（`.gitignore` 里 `*.apk`），成品统一挂 Release；
- 首个 Release：`android-v1.0.20` → <https://github.com/sunmanxu/MusicSMX-Android-HD/releases/tag/android-v1.0.20>
  （资产 `MusicSMX-1.0.20-debug.apk`，约 4.8 MB，CI 构建、versionCode 21 / versionName 1.0.20）；
- **CI 只编译，不发布**（1.0.21 起）：runner 的 debug 签名每次临时生成，和真机上的签名不同，覆盖安装会失败，
  应用内更新也就没法用。所以 Release 里的 APK 一律由本机签名后上传：

  ```powershell
  cd android; .\gradlew.bat assembleDebug; cd ..
  Copy-Item android\app\build\outputs\apk\debug\app-debug.apk MusicSMX-<版本>-debug.apk
  pwsh -File scripts\publish-release.ps1          # 建/复用 android-v<版本> Release 并上传本机 APK
  ```

  `publish-release.ps1` 的 token 直接问 git 凭据管理器，不落文件。CI 的产物只留 workflow artifact，供编译验证留痕。
- 重跑 CI 的姿势：删远端 tag 再 force 重推

  ```powershell
  git push origin :refs/tags/android-v1.0.20
  git tag -f android-v1.0.20
  git push origin android-v1.0.20
  ```

- CI 踩过的三个坑（都已修好，改 workflow 时别退回去）：
  1. `android-actions/setup-android@v3` 在这台 runner 上装不起来 → 改成用镜像自带 `ANDROID_SDK_ROOT`，
     预写 `licenses/android-sdk-license`、`android-sdk-preview-license`，有 `cmdline-tools/latest/bin/sdkmanager` 才补装
     `platform-tools` / `platforms;android-36` / `build-tools;36.0.0`，没有就交给 AGP 自己下；
  2. **Node 必须是 22**：`@capacitor/cli` 的 `engines` 是 `>=22.0.0`，用 Node 20 会在 `npx cap sync android` 阶段直接失败；
  3. Job 日志接口对未登录请求返回 403，查失败只能看 `/actions/runs/{id}/jobs` 的 step 级结论 ——
     所以失败先按"哪一步"猜，别指望拉日志正文。
- 发布一条命令：

  ```powershell
  git tag android-v1.0.21
  git push origin android-v1.0.21
  ```

- 首次推送（GitHub 上还没建这个仓库时）：

  ```powershell
  # 先在网页新建同名空仓库 MusicSMX-Android-HD，不要勾 README / .gitignore（避免首次推送冲突）
  git push -u origin main
  ```

  本机 git 在 `C:\Program Files\Git\cmd`，凭据走 Git Credential Manager，首次 push 会弹浏览器登录 GitHub。
  直连 `github.com:443` 有时会失败（`api.github.com` 却正常），此时走本机代理：
  `git -c http.proxy=http://127.0.0.1:7890 push`

- 渲染层同步（从桌面版拉 `app.js` / `style.css`，默认只体检不写盘）：
  ```powershell
  pwsh -File scripts\sync-www.ps1            # 只看差异
  pwsh -File scripts\sync-www.ps1 -Apply     # 真覆盖（自动备份旧文件）
  ```

## 本地构建

```powershell
Set-Location <工程根>
npx cap sync android                      # 改了 www/ 之后必须先同步，否则 APK 里还是旧页面
Set-Location android
$env:JAVA_HOME="<JDK 路径>"
$env:ANDROID_HOME="<Android SDK 路径>"
.\gradlew.bat assembleDebug --console=plain
# 产物 android\app\build\outputs\apk\debug\app-debug.apk
```

装到真机：`adb -s <serial> install -r android\app\build\outputs\apk\debug\app-debug.apk`

## 目录结构

```
www/                       渲染层（从桌面版原样拷入）
├── app.js                 业务逻辑（12772 行，未改动）
├── index.html             只加了两个 <link>/<script> 标签
├── style.css              未改动
├── vendor/hls.min.js
└── native/
    ├── bridge.js          安卓桥：重造 window.mb 契约 + 媒体地址改写 + MediaSession 桩 + 安卓 UI 收敛
    └── android.css        手机补充样式（安全区、隐藏窗口控件、触屏手感）

android/app/src/main/java/cn/sunmanxu/musicsmx/
├── MainActivity.java     沉浸全屏、返回键退后台、通知权限
├── MusicBridgePlugin.java  window.mb 的原生实现（Capacitor 插件 MusicBridge）
├── SafLib.java           SAF 目录树 ⇄ 虚拟路径、遍历扫描、删除/重命名/复制/查重
├── TagReader.java        ID3v2/ID3v1、FLAC、Ogg(Vorbis/Opus)、MP4-m4a 标签 + 内嵌封面
├── StorageHelper.java    应用沙盒读写、封面/歌词缓存（.jpg / .lrc / .lrc.json 边车）
├── MediaServer.java      127.0.0.1 回环 HTTP，带 Range 的音频流（给 WebView 的 <audio> 用）
└── PlaybackService.java  前台服务 + 系统 MediaSession（通知栏/锁屏/耳机线控/拔耳机暂停）
```

## 现在能做什么（P1 + P2）

1. 首次启动点侧栏 `+` 选一个音乐目录（系统目录选择器 SAF），问「是否包含子文件夹」，曲库分批入库并显示进度；
2. 列表/搜索/排序/收藏/歌单/队列/回收站/歌词面板/均衡器——全部是桌面版原逻辑，直接可用；
3. 播放：进度条可拖动（Range 流），暂停/续播/上下首/倍速/随机，标签里的封面和标题歌手专辑正常显示；
4. 切到后台继续放：前台服务保活，通知栏与锁屏有上一首/播放暂停/下一首 + 进度，耳机线控生效，拔耳机自动暂停；
5. 重启后曲库、收藏、歌单、队列、上次播放位置都在（`filesDir/config.json` + `saf-roots.json`）。
6. **联网补齐元数据（1.0.2 起可用）**：自动取专辑封面、歌词（原文/翻译/逐字），跑「工具 → 自动修复」能联网校验标题/歌手/专辑并**回写 MP3 的 ID3 标签**、按「歌手 - 标题」改名；
7. **状态栏/刘海让位（1.0.2）**：内容容器按 `WindowInsets` 加内边距，横竖屏都不会再被系统时间压住；
8. **竖屏播放页（1.0.2）**：桌面版 ≤700px 会把全屏封面整块隐藏，安卓端改成「封面在上、标题歌手、歌词工具栏、歌词」的竖排，触屏上按钮常显不淡出。

## 关键设计（踩坑点，改之前先读）

**虚拟路径**：安卓没有 `E:\Music` 这种全局路径，SAF 给的是 `content://…/tree/primary%3AMusic`。
为了让「路径是全局主键」这条铁律成立（收藏/歌单/歌词偏移全按路径存），把 SAF 文档 ID 映射成对渲染层
看起来像普通绝对路径的字符串：

```
真实树 docId  primary:Music   ->  虚拟根路径  /内部存储/Music
真实文件 docId primary:Music/周杰伦/晴天.mp3  ->  /内部存储/Music/周杰伦/晴天.mp3
```

根 → 树 Uri 的对应关系落在 `filesDir/saf-roots.json`（同时用 `takePersistableUriPermission` 长期持有权限，
万一 json 丢了还能从系统的持久化权限里补回来）。因此同一文件跨会话路径恒定，收藏不会丢。

**音频怎么喂给 `<audio>`**：WebView 既读不了 `file:///` 虚拟路径，也连不了 `content://`
（媒体加载走 Chromium 自己的数据源，不经过 `shouldInterceptRequest`）。做法是：
`MediaServer` 在 `127.0.0.1` 开一个带 token 的本地 HTTP 服务，按 Range 从 SAF 流式吐字节；
`bridge.js` 只改 `HTMLMediaElement.prototype.src` 这一处（app.js 所有播放地址都经 `fileURL()`
转成 `file:///…`，这是唯一必经收口点），把虚拟路径换成 `http://127.0.0.1:<port>/a/<b64url(路径)>?k=token`。
所以进度条能拖、能续播，也不用把音频复制进沙盒。

**系统媒体控制**：桌面版的托盘/缩略图按钮/任务栏歌词在安卓没有对应物，语义替换为 MediaSession。
`bridge.js` 给渲染层造了一个 `navigator.mediaSession` 桩 + `MediaMetadata`，app.js 自己调
`setActionHandler('play'|'pause'|'nexttrack'…)` 注册的处理函数被完整捕获；通知栏/锁屏/耳机按下时，
`PlaybackService` 通过 `window.__mbMediaAction()` 把指令**回送给这些同一个处理函数**，
所以 `S.playing`、媒体键切换语义不会和界面脱节（`mediaKeyToggle` 那套逻辑原样生效）。

**标签解析**：不用 `MediaMetadataRetriever`（上千首会慢到不可接受），照 `src/metadata.js` 的解析思路
用 Java 重写：只读文件头部若干 KB，ID3v2.2/2.3/2.4 + ID3v1 兜底、FLAC VorbisComment/Picture、
Ogg(Opus/Vorbis) comment、MP4 ilst（含 `covr` 封面）。读不到就按 `歌手 - 歌名` 文件名兜底，与桌面一致。

**配置**：`mb.getConfig/setConfig` 是整份读写（渲染层「读出→改→整体写回」），桥里绝不做字段合并。

**分批扫描**：每批 20 个文件解析标签，批与批之间推 `done/total` 进度并 `Thread.yield()`，
避免上千首同步遍历把 WebView 顶死（桌面版老坑）。

**联网元数据（1.0.2）**：`www/native/online.js` 与桌面版 `src/online.js` 逐字同步（只换了三样东西）：
网络走原生 `httpFetch`（WebView 里 `fetch` 跨域会被 CORS 拦，抓别家 API 必须走原生）、
酷狗逐字歌词 KRC 的 XOR+inflate 走原生 `decryptKrc`（浏览器没有 zlib）、`fs/path` 变空实现
（封面/歌词落盘统一由 `mb.saveCover` / `mb.saveLyrics` 处理）。
匹配算法、QQ 封面 300/500/800 规格、`duration` 权重、`.lrc.json` 边车全部原样保留（这三处是定案）。

**写标签（1.0.2）**：桌面靠 node-id3 直接改文件；安卓文件在 SAF 后面，自己实现了 `Id3Writer`：
只替换 `TIT2/TPE1/TALB` 三个帧，**其它帧（含 APIC 内嵌封面）原样复制，音频字节整段平移不动**，
读不进的超 64MB 文件、非 MP3、v2.2 标签一律拒绝（回 `ok:false`），宁可不改也不写坏。
离线验证过：重写后音频段与原文逐字节相同。

## 还没做的

- **P4 剩余**：格式转换（原版靠内嵌 ffmpeg，安卓端 `convertToMp3/convertFormat` 仍回 `ok:false`）；
  桌面小部件。写标签只做了 **MP3/ID3v2**（FLAC/OGG/M4A 回 `ok:false` 并提示，不去动人家的文件）。
- **批量下载 / 歌单导入**：`getDownloadLink`、`fetchPlaylist` 的桥接已经接好，但小体积下载与歌单落盘还没实测。
- 平板大屏播放页仍是桌面双列布局（能用，只是没专门为触屏重排）。

## 构建

工具链（Java 21 + Android SDK，路径按自己的环境改）：
`<JDK 路径>`（OpenJDK 21）、`<Android SDK 路径>`（platform-36 / build-tools 36 / platform-tools）。
`android/local.properties` 已指向该 SDK。

```powershell
# 1) 改了 www/ 里的代码后先同步进 android 资源
npx cap sync android

# 2) 出包（工程路径含中文，已在 gradle.properties 里关掉 AGP 的非 ASCII 检查）
cd android
$env:JAVA_HOME="<JDK 路径>"
.\gradlew.bat assembleDebug        # 产物：android/app/build/outputs/apk/debug/app-debug.apk
```

说明：本机 `services.gradle.org` 不通，`gradlew.bat` 首次会卡在下发行包。已改用本机缓存的
Gradle 8.14.3 直接构建（`~\.gradle\wrapper\dists\gradle-8.14.3-bin\…\bin\gradle.bat`）。
要恢复 `gradlew.bat`，把 `android/gradle/wrapper/gradle-wrapper.properties` 的 `distributionUrl`
换成国内镜像（如 `https://mirrors.cloud.tencent.com/gradle/gradle-8.14.3-bin.zip`）即可。

正式包需要在 `android/app/build.gradle` 加 signingConfig（jks），再用 `assembleRelease`。

## 安装

`app-debug.apk` 直接传手机安装（debug 签名）。首次进入允许通知（要通知栏播放控制）；
点侧栏 `+` 授权音乐目录后才会看到歌曲。

## 无手机时的渲染层冒烟测试

`test/` 目录是一个只在电脑上跑的假原生壳：`mock-native.js` 伪造 `window.Capacitor`，
`index.html` 是从 `www/index.html` 改写来的副本（路径指到 `../www/`），`server.js` 是静态服务。
用来在没有真机的时候验证「渲染层 + 桥」这一半不会崩：

```powershell
node test/server.js           # 127.0.0.1:8123
# 另开一个窗口，浏览器打开 http://127.0.0.1:8123/test/index.html
```

已跑过的结论：`app.js` 零异常启动、曲库列表正常渲染、`navigator.mediaSession` 桩生效、
`file:///` → `http://127.0.0.1:<port>/a/<base64url>` 的地址改写对中文路径和含 `#` 的路径都正确。

## 模拟器实测（Android 14 / API 34，x86_64）

本机装了完整模拟器环境，专门用来验 Java 那一半：

- SDK：`<Android SDK 路径>`（emulator 37.3.10 + `system-images;android-34;google_apis;x86_64`）
- 加速：AEHD 内核驱动（`extras;google;Android_Emulator_Hypervisor_Driver`，`sc query aehd` 应为 RUNNING）
- AVD：`musicsmx`

```powershell
# 启动（无窗口，靠 adb 截图/操作）
& "<Android SDK 路径>\emulator\emulator.exe" -avd musicsmx -no-snapshot -gpu swiftshader_indirect
# 万一 userdata 镜像又报 "Image is not in qcow2 format"，加 -wipe-data 重建一次即可
```

实测结论（push 了 30 首真实 mp3，目录结构与 PC 端 `D:\SMX-音乐` 一致，全部在子文件夹里）：

| 项目 | 结果 |
| --- | --- |
| SAF 授权目录 + 递归扫描 | 通过，`scan ... found=30` |
| ID3 标签 / 内嵌封面 | 通过，歌名歌手专辑、封面都能出来 |
| 出声播放（本地 HTTP + Range） | 通过，MediaSession 位置持续推进，AudioFlinger 有活动 track |
| 通知栏播放控制 | 通过，3 个动作（上一首/暂停-播放/下一首）+ 媒体样式 |
| 耳机/蓝牙键、锁屏、媒体键 | 通过，keyevent 85 暂停/恢复、87 下一首都生效，meta 同步到系统 |
| 暂停后通知消失问题 | 已修：暂停也保留前台服务（否则 MediaSession 被销毁，耳机键失效） |

## 已修的坑（复现原因记录）

1. **「导入和 PC 端一样的文件夹却提示没有发现新曲目」** —— 根因是 `SafLib.Doc.isDir()` 判错：
   ExternalStorageProvider 给的 mime 是 `vnd.android.document/directory`，而代码判的是
   `endsWith(".directory")`（结尾其实是 `/directory`，没有点）。于是用户选的**目录被当成一个文件**，
   文件名又不是音频扩展名，`collect()` 一首都没收。改成按 `MIME_TYPE_DIR` 或 `/directory` 结尾判定，
   同一目录立刻扫出 30 首。为定位这类问题还加了 `scan` 的 `debug` 诊断（授权根、tree、docId、
   mime、子项样本），扫空时打进 logcat 并 `console.warn` 出来。
2. **暂停状态下媒体键无效** —— 服务只在 `playing=true` 时启动，暂停后服务被回收、MediaSession 消失。
   改为「有曲目且界面在前台」就启动前台服务，暂停保留通知与会话，媒体键随时可恢复播放。
3. 手机竖屏布局：底部播放栏是浮在列表上的设计，不能给列表加 `padding-bottom`（会打乱可见行窗口，
   末尾空一大块）；空状态说明文字改成可换行、收窄。viewport 补了 `viewport-fit=cover`。


## 1.0.3 这一轮（状态栏同色 / 顶部歌词 / 匹配率 / 按钮自检）

**系统栏同色**：原先主题是 `Theme.AppCompat.Light.DarkActionBar` 系，`MainActivity` 只做 insets 内边距、
不设 `statusBarColor`/`navigationBarColor`，让出来的那条就露出 decor 的浅底——这就是「上面任务栏灰白、
跟深色播放页不搭」的根因。现在三处一起改：`MainActivity.applyChromeColors(top,bottom,lightIcons)` 同时设
状态栏/导航栏/窗口底色并强制深色图标（`setAppearanceLightStatusBars/NavigationBars(false)`）；
`styles.xml` 的 `AppTheme.NoActionBar`/`NoActionBarLaunch` 补 `#ff12141a` + `windowLightStatusBar=false`；
渲染层每 2 秒采样一次 `#topbar/.topbar/.app/body` 的计算背景色（半透明就压到深底上算等效色），
有变化才推 `mb.setChromeColors`——所以切主题/透明背景时系统栏也跟着走。实测竖屏、横屏都是同色、图标白色。

**顶部歌词条**：安卓没有可写的任务栏，等价物只能是悬浮窗。`TopLyric.java` 用
`TYPE_APPLICATION_OVERLAY` 做一条 38dp 高的通栏（`FLAG_NOT_FOCUSABLE|FLAG_NOT_TOUCHABLE`，
实底 `#1a1d26` + 1px 底边线，15sp 白字单行省略），脱离 App 也常显。渲染层不新造 UI，
直接复用桌面版那套「词」按钮与歌词菜单：`off` 关闭、`桌面/任务栏` 都落到这条悬浮条。
细节三处：(a) 歌词条占住顶部 38dp，`MainActivity.setExtraTopPx()` 让 App 内容整体下移，不压搜索框；
(b) 当前句由 `bridge.js` 的 `currentLyric()` 自己按 `S.lyrics` + `audio.currentTime` + 偏移算，
不依赖播放页是否打开；(c) LRC 头部的「作词：/作曲：/编曲：…」是元信息行，`isLyricMeta()` 过滤，
不会当成歌词显示。授权不会在启动时甩给用户：首次启动 10 秒内静默等待，用户真点「词」才要
「显示在其他应用上层」权限，授权回来 4 秒内自动补挂。

**封面/歌词匹配率**：抽 30 首真实曲库定位，失败清单全是同一形状——`"陈奕迅" / "无条件 - 无条件"`、
`"Bazzi" / "Beautiful - Beautiful"`，即无标签文件的文件名是「歌手 - 标题 - 专辑」，
旧正则把专辑拼进了标题，标题分卡在 0.62 阈值下。两层修：原生 `guessFromName` 优先按「空格-空格」切三段，
第三段写进 `album`；`www/native/online.js` 加 `titleVariants()`（原样 / ` - ` 前段 / 去括号注记 /
去 feat. 署名 / 去注记后的前段），`searchCover`/`searchCoverCandidates`/`searchLyrics` 都补了第二轮变体重试
（变体不覆盖第一轮已拿到的原文）。离线抽样 30 首→30/30，扩到 60 首仍 60/60。

**配置自愈**：测试期间模拟器崩过，`config.json`/`config.json.bak` 都成了 0 字节，`folders` 丢失 →
启动后 0 首、背景退回半透明 → 整页变灰白。现在 `getConfig` 走
`config.json → .good → .tmp → .bak` 兜底链，`folders` 为空时按 `saf-roots.json` 自愈；
`setConfig` 拒写空内容、写 tmp 校验长度再 rename、成功后另存 `config.json.good`；
`MainActivity` 给 WebView 设 `0xFF12141A` 背景 + `android.css` 给 `html` 兜底色。

**按钮自检（WebView CDP 程序化点击，非截图点按）**：`adb shell input tap` 的坐标和页面 CSS 坐标错位
（WebView `screenY=136`、DPR≈2.748），点出来的结论不可信，改用
`adb forward tcp:9333 localabstract:webview_devtools_remote_<pid>` + 零依赖 CDP 客户端
`test/cdp.js`（手写 WebSocket 握手，`Runtime.evaluate{awaitPromise,userGesture}`）。
覆盖并通过：排序菜单/排序键、工具菜单、个性化浮层、设置面板、搜索（30→2 首）、上一首/下一首、
循环模式、播放列表抽屉、歌词面板、均衡器、播放页原文/翻译/逐字、A+/A−、单双列、播放页返回、
列表单击选中/双击播放、收藏、侧栏分类、通知栏歌词同步。
自查结论里有几条**不是真 bug**，属于脚本口径问题，一并记下来省得下次再查：`#btn-fav`/`#btn-cover-mini`
这两个 id 不存在（真实是 `#pf-fav`、页脚 `#cover`）；翻译开关的真值在 `pf.lyricModes`（不是 `S.lyricsMode`）；
搜索清空是快照时序问题（清空后列表已回 30 首）；播放键偶发 `false` 是无用户手势 `play()` 被拒，
补 `mousedown` 后三态（`paused:false`→`true`→`false`）全对。

**遗留**：手机尺寸的横屏（≈800×350 CSS px）播放页偏挤，歌词和控件会互相压；平板/3:2 大屏（如用户截图）正常。
模拟器在 `swiftshader_indirect` 下连着跑 CDP 一个多小时会整机崩（`adb devices` 里消失），重启 AVD
数据保留，但每次重启后需要重新 `install -r` + 重做 `adb forward`。

### 1.0.3 补丁：触屏尺寸（图标/可点区/滚动条/进度条）

用户反馈「平板上图标太小点不准」「列表右侧那条拖动条太细、拖起来不跟手」。改的全在 `www/native/android.css`（§10–§13），没动桌面版骨架：

- **按钮与图标**：`.ctl` 从 32px → 38px、图标 20px（原 14/16）；播放键 46px、图标 24px；平板（≥900px 宽）再放大一档：按钮 44px、图标 23px、播放键 54px/28px。尺寸走 `--touch-ctl / --touch-icon / --touch-big` 三个变量，想再大只改变量。`.btns::before` 那个保持播放键居中的等宽占位也同步改了，播放键仍然几何居中。
- **列表滚动条**：9px → 18px（平板 22px），滑块视觉 12px、圆角 8px、颜色更淡（32% 透明度，拖动时 62%）；`touch-action:none` 关掉原生滚动抢占。`app.js` 里 `left` 是内联写死的 `right-9`，这里用 `left:auto !important; right:0 !important` 改掉，不用改共享的 app.js。
- **底部进度条**：轨道 3px → 5px，拖动点从「只有 hover 才露出」改成常显 14px；命中区用 `.seek::after` 上下各外扩 8px（视觉不增高，行高保持 14px——一开始直接把 `.seek` 调到 26px，横屏底栏被撑高、进度条被手势条压住了，已回退）。
- 音量条同样 5px 轨道 + 16px 滑块。

### 1.0.4：系统栏真融合 + 11 项触屏交互修复（versionCode 5）

用户一次性提了 11 条硬需求。改动落在 `MainActivity` / `TopLyric` / `MusicBridgePlugin` / `StorageHelper`
加 `www/native/bridge.js`、`www/native/android.css`；`www/app.js` 依旧逐字不动。

1. **状态栏那条深灰横条** —— 根因是原生给 `android.R.id.content` 加 insets padding，让出来的那一条永远是一块纯色。
   正解是 edge-to-edge：WebView 铺到状态栏底下，留白由网页自己加。
   踩坑：只调 `WindowCompat.setDecorFitsSystemWindows(false)` 没用 —— 实测 DecorView 仍自带 `padTop=136`（状态栏高度），
   内容区被裁到 2138。真正生效的是**把 `ViewCompat.setOnApplyWindowInsetsListener` 装在 DecorView 上并返回 insets**
   （装饰视图默认的 padding 逻辑就不再执行），配 `decor.setFitsSystemWindows(false)` + `requestApplyInsets`。
   之后 `decor padTop=0 / content 2340 / wvTop=0`，insets 经 `__mbInsets` 推给网页。
   单位坑：Java 推的是物理像素，网页要 CSS px —— `pushInsetsToWeb` 统一按 `density` 折成 dp（否则 136 被当成 136px，顶栏被顶到 240px 处）。
   `html` 背景改成 `var(--mb-chrome-bg)`（bridge 每次同步状态栏配色时写入同一个主题色）；播放页 `#player-full` 自己加 padding，
   `.pf-bg` 的 `inset:-40px` 把封面渐变一路铺到状态栏里，顶上不再是一条纯深灰。
2. **去掉均衡器、并入歌词调节** —— `#btn-eq` / `#pf-eq` 在捕获阶段拦掉（先于 app.js 的监听器，`stopPropagation` + `preventDefault`），
   改为弹「歌词调节」卡片。卡片里装的是**渲染层真实的那根 `.pf-spacing-panel`**（整节点搬进 `#mb-mix-body`，关掉再搬回原位），
   所以滑块拖动、数值记忆、每首歌单独的歌词延迟、字号缩放全走原版逻辑。播放页右侧那根竖轨在 Android 上藏掉
   （`#player-full .pf-spacing-panel{display:none}`），它原来会压住歌词和进度条。
3. **工具栏抽搐** —— `.pf-lyrics-toolbar` 原本是 `position:absolute; translateY(-100%)` 悬在歌词框上方，触屏常显后布局重算会插一帧。
   现在全宽度 `position:static` + 固定 42px 高 + `transition:none`（实测 toolbar top=326、歌词 top=367，不再重叠）。
4. **全屏键 / 音量条** —— `#pf-fs` 隐藏；`#pf-volume` 加长到 `clamp(170px,38vw,340px)`，轨道 6px、滑块 20px。
5. **底栏收藏键** —— `#btn-next` 后面插 `#mb-fav`（`.ctl` 尺寸，和专辑页 `#pf-fav` 同一套爱心，实心=已收藏），
   1.5 秒轮询同步状态，点了调渲染层自己的 `toggleFavorite()`。
6. **单击即播** —— `#track-list` 上挂捕获监听，行内单击 → `playAt(idx)`（占位/网络行跳过并提示）；同行再点因 `playAt` 有
   「同索引直接 return」不会打断。
7. **单击歌手/专辑进筛选** —— 同一个捕获监听识别 `.t-artist` / `.t-album`，`stopPropagation` 后调 `toggleTrackFilter()`
   （内部已 `pushNav()`），不再需要桌面版的双击。
8. **跳浏览器前确认** —— `mb.openExternal` 与 `window.open` 都包一层，先出 `#mb-confirm`（显示域名 + 留在 App / 去浏览器），
   确认才走原生 `openExternal`；返回键也能关掉它。
9. **回退层级** —— `window.__mbBack()` 逐层退：自己的面板（调节卡/确认框）→ 播放页 → 渲染层浮层（借 app.js 的 Esc 处理器，
   关不掉的再点它自己的关闭按钮）→ 筛选态 `clearTrackFilter()` → `navHistory` 的 `navBack()` → 都没有才 `'exit'`
   （`onBackPressed` 收到 exit 才 `moveTaskToBack`）。实测调节卡→播放页依次 handled，根页面 exit。
10. **启动不再全库重扫** —— 两份缓存落在 `files/`：`library-cache.json`（曲目表，落盘时逐条剥掉 `cover`）、
    `tag-index.json`（`path → size+mtime → 标题/歌手/专辑` 指纹）。`mb.scan` 首次调用带 `preferCache:true`：
    命中直接返回缓存（logcat `scan: served cached library, 30 tracks`），同时起后台线程重扫校正，
    只有增删改才写盘并 `emit('__libraryChanged')`（渲染层收到后走自己的 `refreshAllFolders()`），没变只打 `library unchanged`。
    `trackFrom()` 改走指纹：size/mtime 没变就不拆 ID3/FLAC（重扫真正慢的就是这一步）。
11. **顺手修的 bug** —— ①0 字节封面文件会让渲染层拼出 `data:image/jpeg;base64,` 空 data URL、界面上一张碎图标
    （`readCoverFile` 按"没有封面"返回，bridge 再兜一道过滤）；②顶部悬浮歌词条在「没有歌词文本」时也占 38dp，
    正好是状态栏下面那条空灰带 —— 现在没文本就 `INVISIBLE` 且不占位，歌词条本身也去掉 1px 描边；
    ③播放页底部控制区 grid 三列在手机宽度下右侧那组会**压到中间那组上面**（1.0.2 起的老问题），
    ≤820px 改成单列两行：第一行播放控制，第二行收藏/音量。

**关于「自动修复是不是每次启动都跑」**：查过 `app.js` 的启动流程 `init()` —— 只有 `mb.getConfig` →
`mb.scanLocalCache(封面/歌词缓存目录)` → `addPaths(cfg.folders,true)`，**没有**调 `autoFixAll()`；
自动修复只在工具菜单/按钮（`app.js:10326`）手动触发。所以「每次进软件都要修复」的观感，
其实来自「每次进软件都要重扫曲库」—— 就是第 10 条修掉的那个。

**已知取舍**：缓存里**不存内嵌封面**（单张最大 4MB，1380 首会把缓存撑到上百 MB）。缓存命中启动时曲目没有 `cover`，
封面由渲染层自己的封面缓存/联网补（`settings.autoCover` 那条链路）。真觉得"刚进软件封面空一下"难看，再加一份按 path 散装的封面文件缓存。

**验证**（模拟器 Android 14 / 1080×2340 / DPR 2.75）：insets 49/24/0/0 推到网页、顶栏 top=49；
播放页工具栏与歌词不重叠、音量 170px、`#pf-fs` 已隐藏；收藏键 42px 且在 `btn-next` 之后、点击能收藏；
单击行 `cur=2 / playing=true`；单击歌手 `filterField=artist` 且播放不中断；`__mbBack` 逐层 handled→exit；
外链确认框能开能关；`library-cache.json`(9966B) / `tag-index.json`(6011B) 已落盘，第二次启动走缓存。
截图：`test/v104-2-列表.png`、`test/v104-6-播放页.png`、`test/v104-8-播放页.png`、`test/v104-10-播放页调节.png`。


### 1.0.5：修「播放没声音」+ 返回层级彻底重做（versionCode 6）

这一轮只针对两条反馈，`www/app.js` 依旧逐字未改，改动全在原生插件与 `www/native/bridge.js`（另加 `index.html` 一个版本标签）。

**① 播放没有任何声音 —— 元凶是上一版留下的均衡器**

桌面版的 EQ 不是"调几个旋钮"，它是一张真的 Web Audio 图：`ensureEqChain()` 里 `createMediaElementSource(audio)`
把 `<audio>` 的输出接管到 `ctx.destination`。一旦这张图搭起来，**音频元素本身就不再直连扬声器**；
而 WebView 里的 `AudioContext` 默认停在 `suspended`（自动播放策略），于是「进度在走、波形在动、一点声没有」。
安卓版 1.0.4 已经删掉了均衡器界面，但老配置 `settings.eq.on` 还是 `true`，`init()` 里 `initEqFromSettings()`
照样会把这条静音的链搭起来——用户遇到的正是这个。三层防线：

1. **原生读配置时清掉**（`MusicBridgePlugin.sanitizeEq()`）：`getConfig` 发现 `settings.eq.on==true` 就改成
   `on:false / preamp:0 / preset:"flat" / gains 全 0`，并把改后的配置写回磁盘（logcat
   `MusicBridge: getConfig: 旧配置的均衡器已强制关闭（避免 AudioContext 静音）`，只修一次，下次启动就是干净的）。
2. **原生写配置时再拦一道**：`setConfig` 落盘前同样过 `sanitizeEq`，防止渲染层把 `on:true` 又写回来
   （实测：CDP 里硬写 `eq.on=true; saveConfig()`，磁盘上仍然是 `"eq":{"on":false…}`）。
3. **渲染层兜底**（`bridge.js` 的 `guardEqSilence()`，启动后 0 / 1.2s / 3s 各查一次）：万一配置没走过原生那道，
   就把内存里的 `eq.on/chainOn` 关成平坦 + 写回配置 + 一条 toast；已经搭起来的上下文不拆（拆了更没声），
   改为在**首次触摸屏幕**时 `ctx.resume()`。

实测（模拟器）：把设备 `files/config.json` 手改成 `"eq":{"on":true…}` 后重启 —— logcat 打出上面那条警告，
磁盘配置被改回 `on:false`，运行时 `eq.on=false / chainOn=false / eq.ctx=不存在`（链根本没搭，不存在静音路径）。

**② 从歌单/专辑页侧滑返回会退出软件**

先确认现象：**1.0.4 里「收藏视图」上按返回是真的退出**（CDP 里 `switchView("favorites")` 后 `__mbBack()` 返回 `exit`），
因为旧的 `__mbBack` 只认 `navHistory`——而它在重启后是空的，任何"不在 navHistory 里"的视图（收藏、文件夹、歌单、搜索、
多选、电台页）都会一路兜到"退出"。旧实现还有个致命的形状：整个函数一个 `try` 包到底，`return 'exit'` 在 `catch` 里，
**任何一层抛异常（比如 `#pf-close` 的处理器内部报错）都会被当成"到顶了"**，直接把用户踢出 App。重做后：

- 每一层独立 `try`，某层坏了只跳过那一层，兜底是 `'exit'` 只出现在函数最末尾（判断完所有层之后）。
- 层级：自己的面板（歌词调节/外链确认）→ **播放详情页**（`#pf-close`，并且 420ms 后再校验一次，防止它的
  `pf.open` 标记没跟上、点了没反应）→ 渲染层浮层（借 app.js 自己的 Esc 处理器 + 它自己的关闭按钮）→
  多选（`clearMultiSel` / `exitRadioMultiMode`）→ **非根视图归位** → `navHistory` 的 `navBack()` → `exit`。
- 「非根视图归位」（`appState()` + `goRootView()`）覆盖：搜索词、歌手/专辑筛选、收藏视图、文件夹、歌单、电台页。
  能复用 app.js 自己的入口就复用（`showAllMusicView()` 一次把收藏/文件夹/歌单/筛选全退掉、还带重渲染），
  不自己拼状态，免得又出"卡在筛选页"那种各写一份的问题。
- 原生 `MainActivity.onBackPressed` 从 `value.contains("exit")` 改成**只认精确的 `"exit"`**，
  JS 抛异常/返回 null 一律当"已处理"，logcat 留一行 `back -> "handled"` 方便下次定位。
- 顺带修 `appOverlayOpen()`：原来只看 `[hidden]` 属性，元素被 `display:none` 藏着也会被当成"有浮层"，
  返回键会被白白吞掉；改成逐个候选做 `isShown`（display/visibility 一起看）。

实测（模拟器，逐层）：收藏视图 `__mbBack()` → `handled` 且 `showFavorites` 变 `false`（改前是 `exit`）；
收藏视图里打开播放页 → 返回只关播放页、仍留在收藏视图；再按一次 → 回全部音乐；真机键 `KEYCODE_BACK` 在根页面才 `exit`。

**版本可辨识**：设置面板标题后面加了 `安卓 1.0.5` 小标签（`#mb-ver-chip`），`mb.version` 同步改成 `1.0.5-android`，
`build.gradle` 为 `versionCode 6 / versionName "1.0.5"`。

**顺带说明**：设备配置里 `volume` 只有 `0.05`（5%）也记一笔 —— 那是测试期拖动进度留下的，不是默认值；
真觉得"偶尔没声"，先看这条：设置里的音量条如果贴在 5% 附近，手机媒体音量又不高，听起来就和静音差不多。

### 1.0.6：小米平板 6S Pro 适配 + 返回层级真正生效 + 砍掉均衡器/歌词菜单（versionCode 7）

目标机改成小米平板 6S Pro（3048×2032，CSS ≈1524×1016，DPR 2），四条反馈逐条处理。

**① 去掉「歌词调节」按钮**
`#btn-eq`（底栏）与 `#pf-eq`（播放页）一起藏掉（`android.css` §23 `display:none !important`），
bridge 里原来"点击打开歌词调节卡片"的接管也一并撤掉。播放页中间组因此从 7 键变 6 键，
所以补了一个等宽隐形配重 `#mb-pf-spacer`，让「播放」重新落在窗口几何中心（实测 764px / 屏宽中点 762px）。

**② 平板比例下的专辑页：底部按钮不再重叠**
根因：桌面版 `.pf-controls` 是 grid 三列（左 1fr 空列 / 中间播放组 / 右侧收藏+静音+音量），
平板上右侧那组（收藏+静音+音量条≈470px）比 1fr 列还宽，被 `justify-end` 顶到中间组头上，
于是心形/静音/音量条全叠在「上一首/下一首」上。按平板写了两套（`android.css` §22、§24）：
- 横屏（≥900px + landscape）：中间组继续居中，右侧组改成 `position:absolute; right:` 贴右缘，几何上不可能相交；
  音量条 `#pf-volume.pf-volume` 用 `clamp(150px,17vw,300px)`（必须带 `!important` 才压得住 §15 那条 id+class 规则）；
  按钮放大到 46~64px、播放键 58~76px。
- 竖屏（≥900px + portrait）：宽度不够贴边，改成两行（第一行播放控制、第二行收藏+音量，音量条 45vw）。
实测（模拟器按 `wm size 3048x2032 / wm density 320` 复刻平板）：横屏 center 528–996 / right 1070–1448，
两者间隔 74px；竖屏两行不重叠。

**③ 侧滑返回还是会直接回桌面 —— 这次找到了真原因**
之前只实现 `onBackPressed()`。Android 13 起「侧滑返回」走的是 **OnBackInvokedDispatcher**，
App 没注册 `OnBackInvokedCallback`（且 Manifest 没开 `enableOnBackInvokedCallback`）时，
这次手势会被系统当成"结束 Activity"，不管在哪一层都是直接回桌面——这正好解释了"改了也没用"。
这一版：
- `AndroidManifest.xml` 加 `android:enableOnBackInvokedCallback="true"`（不写这个，注册的回调根本收不到事件）；
- `MainActivity.setupBackCallback()` 在 `onCreate` 里注册 `OnBackInvokedCallback`（API 33+），
  `onBackPressed()` 仍保留给旧系统，两条路都进同一个 `handleBack()`，并用 250ms 去抖防止 ROM 重复派发；
- 退出前的第二道闸：JS 里新增只读判断 `__mbAtRoot()`（播放页/浮层/筛选/搜索/收藏/歌单/多选/电台/未退干净的
  导航历史任意一条存在就返回 false），原生只有「网页说 exit **且** 已在根页面」才 `moveTaskToBack`，
  所以即使某层状态判断漏了，也不会把人踢出 App。
实测（`input keyevent KEYCODE_BACK`，logcat 会打 `MusicSMX: back(gesture) -> "handled"`）：
播放页 → 只关播放页、留在列表；设置面板 → 只关面板；收藏视图 → 回全部音乐；根页面 → `exit` 才回桌面。

**④ 「词」按钮精简成顶部悬浮歌词开关**
桌面版那套三档菜单（桌面/任务栏/关闭 + 字号/颜色/逐字/锁定）在平板上纯属噪音：现在点「词」= 开/关顶部悬浮歌词，
`#desktop-lyric-menu` 用 CSS 永久隐藏，bridge 在捕获阶段接管点击（`setDesktopLyricMode('taskbar'|'off')`），
按钮开着时显示主题色（`#btn-desktop-lyric.mb-top-on`）。

顺带修的：顶部歌词条让位高度改成**实测**——`TopLyric` 记录 overlay 的真实底边（`bottomPx()`），
`extraTop = 底边 − 状态栏高度`，旋转/密度变化时 `remeasure()` 重算。
以前按 38dp 猜，在本机上 overlay 实际 y 比 status_bar 多出 97px，导致歌词条压住顶栏/返回键（竖屏截图可见）。

截图：`test/v106-7-平板列表.png`、`test/v106-8-平板播放页.png`、`test/v106-4-竖屏播放页.png`。


---

## 1.0.7（versionCode 8）— 顶部歌词条下线

**① 顶部那条「歌词条」整个去掉（用户："太丑了"）**
那条其实是原生悬浮窗（`TYPE_APPLICATION_OVERLAY`），贴在状态栏下面通栏一条灰带，
既压掉一条内容高度，又在深色界面里显出一块不搭的实底色。这一版直接把功能下线，不是"关掉开关"：

- `MusicBridgePlugin`：`topLyricShow` 一律不绘制并回 `shown:false`、`topLyricCanDraw` 回 `can:false`、
  `topLyricSet` 变成空操作、`show`/`hide` 都先 `TopLyric.hide()` 清掉残留窗口；`applyLyricTop()` 永久置 0。
  插件 `load()` 里启动就 `TopLyric.hide()` 兜底一次。
- `bridge.js`：`pushTopLyric` / `topLyricEnable` 全部改空实现，`setDesktopLyricMode` 永远回 `'off'` 并顺手调用
  `topLyricHide`；启动时把老配置里残留的 `settings.desktopLyric: 'taskbar'` 压成 `'off'`，不再请求悬浮窗权限。
- 顶部让位高度（`--mb-extra-top`）因此恒为 0：App 内容直接从状态栏下方开始，没有那条空白带。
  实测平板横屏 `extra=0px / #app paddingTop=59px`（只有状态栏），手机 `extra=0px / paddingTop=49px`。

**② 「词」按钮一并隐藏**
它唯一的作用就是开关那条歌词条，条没了按钮就是死键，所以 `#btn-desktop-lyric` 直接 `display:none`，
底栏右侧恢复成「队列 / 音量」两项（播放页里的 原文 / 翻译 / 逐字 歌词面板不受影响，仍可用）。

**验证**
- 平板（`wm size 3048x2032` + `wm density 320`）：列表页顶栏紧贴状态栏、无灰带；
  播放页底部按钮仍不重叠；`dumpsys window windows` 里已无本应用的 `APPLICATION_OVERLAY` 窗口（只剩 `MainActivity`）。
- 权限反向验证：`appops set ... SYSTEM_ALERT_WINDOW deny` 后功能照常，说明不再依赖悬浮窗权限。
- `mb.setDesktopLyricMode('taskbar')` 调用后仍然是 `desktopLyric='off'`、`--mb-extra-top=0px`。
- 手机尺寸（`wm size reset`，393×851）：布局无回归。
- 设置面板版本号显示「安卓 1.0.7」。

截图：`test/v107-1-平板列表.png`、`test/v107-2-平板播放页.png`、`test/v107-3-设置版本.png`、`test/v107-4-手机.png`。


---

## 1.0.8（versionCode 9）— 真机（小米平板 6S Pro）联调

设备实测参数（与模拟器差异要注意）：
- 串号 `473cafba`，Android 16 / API 36，物理分辨率 2032×3048（竖屏基准），density 400；
- 因此横屏 CSS 是 **1219×813、DPR 2.5**（不是之前按 `wm density 320` 假设的 1524×1016 / DPR 2）；
  ≥900px 的平板规则仍生效，但所有 clamp 值是按真实 vw 算的，比模拟器偏小一圈，视觉上没出问题。

**真机发现并修掉的问题：根页面残留一条导航历史，导致「回到根后还得多划一次才退出」**
现象：收藏/文件夹视图划一次 → 正确回到全部音乐，但此时 `navHistory` 还留着 1 条旧快照，
`__mbAtRoot()` 一直 false，于是再划一次只是把这条快照丢掉，第三下才退到桌面；
更糟的情况是历史里存的是「文件夹 A」，在根页面划返回会**又跳回文件夹 A**。

修法（`bridge.js` 的 `__mbBack` 第 6 步）：已经站在根页面（`appState()` 判断 view=music、
无收藏/文件夹/歌单/筛选/搜索/多选/电台多选）时，直接清空 `navHistory`/`navFuture` 再返回 `'exit'`，
不再 `navBack()` 跳回旧页面。真机复测：文件夹 → 划一次回根 → 再划一次直接退出，全程没有跳回。

**真机逐条验证（`adb` 直连，`input swipe` 从边缘划）**
- 播放页 → 划一次：只关播放页，`topResumedActivity` 仍是 `MainActivity`；
- 设置面板 → 划一次：只关面板；
- 收藏/文件夹视图 → 划一次：回全部音乐；
- 根页面 → 划一次：`back(gesture) -> "exit"`，退到桌面（真正的侧滑手势，不是 `keyevent`）；
- 播放页布局：播放键居中（794/1584）、底部一行不重叠、无顶部歌词条、`--mb-extra-top=0px`；
- 竖屏（813×1219）：两行控制布局，不重叠；
- 播放：`playAt(1)` 后 `audio.paused=false`、`currentTime` 递增、`MediaSession` 状态 `PLAYING`、
  通知栏 `channel=smx_playback` 标题跟随曲目；logcat 无 `FATAL`；
- 设置面板版本号显示「安卓 1.0.8」。

**顺带发现（未改动，等用户决定）**
曲库 1380 首里有 96 首是 `placeholder://qqmusic_…` 占位条目（没有本地文件，点了播不出），
侧栏显示「96 首缺失（占位）」。要清掉或默认隐藏的话说一声，我下一版处理。

截图：`test/d1-真机启动.png`、`test/d6-真机列表.png`、`test/d4-真机播放页.png`、`test/d5-真机竖屏.png`、`test/d2-侧滑后.png`。


---

## 1.0.9（versionCode 10）— 工具箱浮层返回、角落版本号、UI 精修

**① 工具箱点开的菜单侧滑回不去（真机反馈）**
根因：`appOverlayOpen()` 只认 `.modal / .theme-popover / .float-menu / .ctx-menu` 这几类，
工具箱的 `#batch-menu`（class 是 `.batch-menu`）根本没被登记，于是 `__mbBack` 判定"没有浮层"，
一路走到 `exit`——划一下就回桌面。修法：
- 新增 `POPUP_IDS` 白名单（设置 / 外观 / 工具箱 / 排序 / 歌词面板 / 播放队列 + 右键菜单家族 8 个）并补 `POPUP_SEL`（含 `.submenu`、`.menu-overlay`）；
- `closeAppOverlay()` 改成先调 app.js 自己的总闸 `closeAllFloatMenus()`（它本来就是互斥总闸），再补收 `queue-panel`(open class)、`lyrics-panel`、`settings-modal`、动态创建的歌单二级菜单（`playlistMenuEl`）与遮罩，最后 Esc 兜底。
真机复测：`#batch-menu` 打开时 `__mbAtRoot()` 为 false → 侧滑 `back(gesture) -> "handled"`、菜单收起、`topResumedActivity` 仍是 MainActivity、`atRoot` 回 true。

**② 角落版本号**
bridge 启动时往侧栏底部插 `#mb-corner-ver`（`position: sticky; bottom: 0`），文字「安卓 v1.0.9」，
11px、45% 透明、不挡点击；手机竖屏（≤700px，侧栏收起）自动隐藏。

**③ 列表页（歌单页）去掉「歌词」按钮与功能**
`#btn-lyrics` 与 `#lyrics-panel` 一起下线（CSS `display:none !important` + bridge 里 `aria-hidden`），
页脚右侧只剩「静音 + 音量」，音量条终于有位置加长。播放页里的 原文/翻译/逐字 保留（那是歌词主界面）。

**④ UI 精修（用户：按钮"傻大粗"）**，新增 `android.css` §25：
- 尺寸档整体收一档：`--touch-ctl` 42→36（平板 48→40）、图标 22→17（26→19）、播放键 50→44（60→50）；
  播放页 `.pf-ctl` 46~64 → 38~46，播放键 58~76 → 50~58，图标 28/34 → 20/24；
- 滑轨统一「4px 轨道 + 12px 拇指」：底栏进度条 5→4px、拇指 14→12px；底栏音量 5→4px、拇指 16→12px；
- 播放页音量条：长度 `clamp(200px, 24vw, 380px)`（竖屏 `clamp(240px, 52vw, 460px)`），
  粗细与页面里的进度条一致（4px），不再 6px/20px 拇指；
- 歌词工具栏按钮改成 28px 高圆角胶囊（原 32px 方块）；`.btn`（设置面板里的"检查更新/保存设置"）
  padding 收窄到 7×13、字号 12px；`.modal-close` 收成 26px 圆点。

**真机验证**
- 工具箱菜单 → 侧滑只收菜单，留在 App；根页面 → 侧滑 `exit` 回桌面；
- 横屏 1219×813：页脚只剩进度条与音量，音量条明显变长、变细；播放页音量条与进度条同为 4px；
- 竖屏 813×1219：两行布局，音量条 `52vw` 长，不重叠；
- 侧栏底部「安卓 v1.0.9」角标可见，设置面板里显示「安卓 1.0.9」。

截图：`test/e5-列表角标.png`、`test/e4-工具箱菜单.png`、`test/e7-精修播放页.png`、`test/e8-精修竖屏播放页.png`、`test/e6-设置面板.png`。

---

## 1.0.10 — 图标与电脑端统一

**改动**

- 图标不再是重新画的，直接复用桌面版原始素材
  <桌面版工程>\build\icon.png（1024×1024）：
  深蓝底（`#0C1F3D`）+ 橙色 S，与电脑端一模一样。
- 生成方式：先把原图按 22% 圆角做遮罩（原图四角是不透明的 `#1A1D26`，不裁掉会在
  launcher 上露出方角），再由这一张母版派生全部尺寸，保证各处图标完全同源：
  - `mipmap-{mdpi48,hdpi72,xhdpi96,xxhdpi144,xxxhdpi192}/ic_launcher.png`、`ic_launcher_round.png`
  - `mipmap-*/ic_launcher_foreground.png`（108dp 画布，logo 占 90% 居中留安全边）
  - `values/ic_launcher_background.xml` 由 `#FFFFFF` 改成 `#0C1F3D`
  - 11 个 `drawable*/splash.png` 重画为深蓝底 + 居中 logo（0.34×短边），启动画面不再突兀
- 版本号按惯例同步递增：`#mb-ver-chip`「安卓 1.0.10」、`mb.version = '1.0.10-android'`、
  `build.gradle` `versionCode 11 / versionName "1.0.10"`、侧栏角标「安卓 v1.0.10」。

**真机验证（小米平板 6S Pro `473cafba`）**

- 桌面 launcher 与 Dock 栏图标已是深蓝底橙色 S，与电脑端一致（`test/f1-桌面图标.png`、`test/f2-dock图标放大.jpg`）；
- 启动后侧栏左下角显示「安卓 v1.0.10」，曲库 1380 首与播放状态全部正常（`test/f3-启动后.png`）。

**包**

`MusicSMX-1.0.10-debug.apk`（6,009,316 B）

---

## 1.0.11 — 列表改「网易云」两行 + 版本号标 HD + 海报页音量条对齐

**改动**

1. **列表行改成两行（歌单页/全部音乐等所有列表）**
   原因：三列表格布局时，单击行的右侧空白很容易命中「歌手/专辑」单元格，
   一点专辑名就跳去筛选该专辑，想"点一下播这首"经常失败。
   现在：第一行是歌名（+缺失/音质徽标），第二行是 `歌手 · 专辑` 小字，
   缩在左侧，**右侧整块空出来都是该行自己的点击区**。
   - 网格：`30px | fit-content(150px) | 1fr`，两行；`t-index` 跨两行居中；
   - `t-title` 跨第 2~3 列（第一行），`t-artist` 第 2 列、`t-album` 第 3 列（第二行，
     都 `justify-self:start`，按内容宽度收缩，不再撑满）；
   - **行高仍然是 44px**：虚拟列表按 `ROW_H = 44`（app.js:1374）用固定 px 定位每行 top，
     改高会整体错行——这里只改内部排版，不动高度；
   - 表头 `#track-head` 从四列网格改成一行紧凑图例（`# 标题 歌手 专辑`，排序功能保留）。

2. **版本号标记「HD」，表示这是平板版本**
   - 侧栏角标：`安卓HD v1.0.11`（设置面板标题旁：`安卓HD 1.0.11`）；
   - `mb.version = '1.0.11-android'`、`build.gradle` `versionCode 12 / versionName "1.0.11"`。

3. **播放页（海报页）音量条长度对齐歌单页**
   - 从 `clamp(200px, 24vw, 380px)` 收到 `clamp(120px, 13vw, 190px)`，
     与页脚 `#volume` **完全同一个公式**；真机实测两者都是 158.5px；
   - 粗细仍为 4px（与播放页进度条一致），拇指 12px。

**真机验证（小米平板 6S Pro `473cafba`）**

- 横屏：列表每行两排文字，右侧空白可单击即播；播放页右侧音量条长度 158.5px = 页脚音量条；
- 竖屏 813×1219：两行布局正常，右侧同样留空；
- 角标显示「安卓HD v1.0.11」，设置面板显示「安卓HD 1.0.11」。

**包**

`MusicSMX-1.0.11-debug.apk`（6,010,328 B）
截图：`test/g1-两行列表.png`、`test/g2-两行-播放页.png`、`test/g3-竖屏两行.png`

---

## 1.0.12 — 列表左侧加缩略封面 + 页脚播放条改网易云式一排

**1. 列表每行最左边加专辑缩略封面**

三级取图（全部只留 96px 小图，不把原图塞进 WebView）：

- ① 已落盘的「专辑缩略图」：native `cache/thumbs/<md5(key)>.jpg`，key = `alb:歌手|专辑`，命中秒出；
- ② 文件内嵌封面：新增原生 `readThumb`（`MusicBridgePlugin`），解 ID3/FLAC/MP4 标签 →
  居中裁方 → 缩到 96px → JPEG(q78) 落盘（约 4KB/张），后台线程跑，不堵 UI；
- ③ 都没有才联网补（沿用 `S.settings.autoCover`），抓回来用 canvas 缩到 96px 再
  `saveThumb` 写回磁盘。**按「专辑」去重、并发压到 2**，一个专辑只抓一次，
  避免 1380 首把接口打爆；抓不到就留 ♪ 占位块。

实测这台机器的曲库几乎都是纯音频（抽样 24 首内嵌封面 0 首，只有个别 mp3 带图），
所以主要靠 ③ 联网按专辑补；已有的 25 张已落盘，重启后直接读盘。

**2. 页脚播放条改成网易云式一排**

原先是「按钮一行 + 进度条另起一行」上下两层；现在一排到底：

`[封面 + 歌名/歌手] [当前时间 —— 进度条 —— 总时长] [播放模式/上一首/播放/下一首/收藏/列表] [静音 + 音量]`

- `#player` 改三列 `240px | 1fr | 210px`，高 66px；
- `.controls` 内部改成两列网格：进度条占 1fr 列、按钮组靠右；去掉桌面上那个让播放键居中的隐形配重；
- 竖屏平板（700~900px）单独收窄：信息区 176px、音量区 158px、时间字号 9.5px。

**3. 版本号**：`安卓HD 1.0.12`（`versionCode 13`）

**真机验证（小米平板 6S Pro `473cafba`）**

- 横屏 1219×813：每行左封面 36px + 序号 + 两行文字；页脚一排，进度条横贯中段；
- 竖屏 813×1219：同样正常；重启后封面从磁盘缓存直接出图；
- 部分冷门专辑仍是 ♪ 占位（联网搜不到封面），不影响播放。

**包**

`MusicSMX-1.0.12-debug.apk`（6,074,930 B）
截图：`test/k1-横屏终态.png`、`test/k2-竖屏终态.png`、`test/h2-封面列.png`

---

## 1.0.13 — 歌单页缩略封面「加载速度」专项优化

**根因（不是接口慢，是我们自己把请求排成了队）**

`MusicBridgePlugin.httpFetch` 原来在**插件线程里同步**做阻塞式 `HttpURLConnection` 请求，
Capacitor 的插件方法是排队执行的 → 所有网络请求实际是**串行**。后果：

- `searchCoverFast` 号称「5 个源并发抢」，实际是一个源一个源排队跑，
  5 个源 25 个请求逐个过 → 单个专辑要等 6~8 秒，预算 3.2s 全部超时；
- 实测同一时刻发 5 首歌的快搜：第 1 首 1698ms 命中，其余 4 首全部 3200ms 超时；
- 于是「谁先发谁赢、后发的全超时」，冷启动 12 秒只出 5 张封面（可见 24 行）。

**改法**

1. **`httpFetch` 挪进独立线程**（`MusicBridgePlugin`）：请求在 `new Thread` 里跑，
   完成后 `call.resolve()`。这一改并发才真的并发——同样 5 首歌快搜，**总耗时 451ms、4/5 命中**。
2. **`online.js` 新增 `searchCoverFast(artist, title, budgetMs)`**：5 个封面源同轮并发竞速，
   谁先给出 `url/thumbUrl` 就用谁，不再让 iTunes 的超时独吞 6 秒（原来串行时它排第一）。
3. **只下小图**：直接用源给的 `thumbUrl`（200/300px），不再下 600~800 大图，
   canvas 居中裁方缩到 96px（约 4KB）再 `saveThumb` 落盘。
4. **落盘缓存 + 预取**：`cache/thumbs/<md5(专辑key)>.jpg` 命中直接出图；
   可见区之后 30 首涉及的专辑提前排队；行被扫到不足 2 次不排队（快速滑动不白花流量，
   停住后 350ms 补扫一次再取）。
5. **负缓存不再一票否决**：连失败 3 次才记「这专辑没封面」，7 天有效；
   单次网络抖动只算一次失败，下次照旧重试。
6. **诊断口**：`window.__coverSources`（各源单独测延迟）、
   `window.__thumbStats`（`ok / searchFail / dlFail / smallFail` + 最近 30 条失败 key）。

**实测（小米平板 6S Pro `473cafba`，清空 `cache/thumbs` 的冷启动）**

| 场景 | 1.0.12 | 1.0.13 |
|---|---|---|
| 冷启动 1.5s | 0~3 张 | 9 张 |
| 冷启动 4.5s | 5 张 | **22 张（可见 22 个专辑全出齐）** |
| 冷启动 12s | 5 张 | 22 张（另外后台预取了 47 张落盘） |
| 重开 App（有盘缓存） | 逐张补 | **进页面即 22 张** |

单专辑联网取图实测：搜索 500ms + 下小图 242ms。
冷启动整轮只失败 1 个专辑（`周杰伦|十一月的萧邦` 搜不到），其余全中。

**版本号**：`安卓HD 1.0.13`（`versionCode 14`），侧栏角标「安卓HD v1.0.13」。

**包**

`MusicSMX-1.0.13-debug.apk`（6,104,686 B）
截图：`test/m1-1.0.13-列表.png`

---

## 1.0.14 — 缩略图与页脚封面不一致 / 行内小按钮下线 / 海报页歌词放宽 + 沉浸全屏

**1. 「左下角有封面、列表里同一首却没图」**

两条封面链路本来就是各查各的：

- 页脚/海报页走 app.js 的老链路（按**单曲**联网搜，高潮是串行且有比较宽松的预算），
- 列表缩略图走 1.0.12 的专辑流水线（按**专辑**、2600ms 预算、失败还会进负缓存）。

所以一首歌可能在页脚出图、行里还是 ♪。修法三条：

- 行缩略图除了 `t.cover`、专辑磁盘缩略图，**再查 app.js 的 `S.coverCache`（path → dataUrl）**，
  这是页脚那张图最直接的来源；
- 拿到这张图时顺手 `downscale` 到 96px 当「本专辑缩略图」写盘，同一专辑的其他歌下次直接读盘；
- `scheduleThumbPass` 加了一条 2.5 秒的低频补扫：app.js 晚到的封面不会触发任何 DOM 变化，
  没有这条补扫行里就一直空着（实测补上后 24/24 行全部出图）。

**2. 歌单页每行右侧那 4 个隐藏小按钮去掉**
`.row-actions`（收藏 / 歌单 / 播放 / 下一首）整组 `display:none`。
平板是触屏，本来右侧空白就是「点这一行」的点击区，那 4 个按钮只会在滑动时被误触。
右下角那个「筛选/排序」浮动小圆钮属于全局功能，保留。

**3. 海报页歌词区域放大 + 三个开关上移**
- `.pf-lyrics-wrap` 原来的上限是 `clamp(420px, 44vw, 1100px)`，1219 宽下只有 536px，
  右边空一大片；改成 `max-width: none` 让它吃掉剩余宽度，实测从 **536px → 849px**；
- 左侧封面区 `max-width` 收到 40vw，不再抢宽度；
- 原文 / 翻译 / 逐字 三个开关整体再往上提 12px（`translateY(calc(-100% - 12px))`），
  和第一行歌词之间留出明显空隙。

**4. 海报页左下角新增全屏按钮（沉浸态）**
- 按钮插在 `.pf-controls` 第一列（`grid-column: 1`），不影响播放键的几何居中；34×34 圆角方块；
- 点一下进入 `#player-full.pf-immo`：顶栏返回键、歌名歌手、进度条、播放控制、音量、
  三个歌词开关全部收起，**只剩专辑封面 + 歌词**，封面放大到 `clamp(260px, 58vh, 640px)`、
  歌词区高度 `86vh`、歌词字号也放大一档（实测横屏封面 486px、歌词区 665×699）；
- 同步调用原生新方法 `setImmersiveBars(true)`，把系统状态栏和手势条一起隐藏
  （`WindowInsetsControllerCompat.hide(systemBars)`，上滑一次可临时浮出）；
- 退出方式三种：点左下角那颗键、侧滑返回（`__mbBack` 里先进「退沉浸」再进「关播放页」）、
  点歌词空白处；
- 竖屏（813×1219）沉浸态改「封面在上 420px、歌词在下」，修过一次横排导致的封面
  640px 宽把歌词挤出屏幕的问题。

**真机验证（小米平板 6S Pro `473cafba`，横屏 1219×813 / 竖屏 813×1219）**

- 列表：24/24 行出封面，行内 4 个按钮宽度 0（不可见也不可点）；
- 海报页常规：歌词区 849px（原 536px）、三个开关上移、左下角全屏键 34×34 在 (36,752)；
- 沉浸态横屏：系统栏隐藏，封面 486px + 歌词区 665×699，只有一颗退出键；
- 沉浸态竖屏（813×1219）：封面 420px 居中在上、歌词区 757×778 在下；
- 侧滑返回：第一下退沉浸（仍留在播放页）、第二下才关播放页，App 不退出；
- 版本号：`安卓HD 1.0.14`（`versionCode 15`），侧栏角标「安卓HD v1.0.14」。

**包**

`MusicSMX-1.0.14-debug.apk`（6,083,027 B）
截图：`test/n10-列表-1.0.14终态.png`、`test/n9-海报页-常规-1.0.14.png`、`test/n5-沉浸-稳态.png`、`test/n8-沉浸-竖屏-修后.png`

---

## 1.0.15 — 修正 1.0.14：歌词区还原、三个开关只在横屏上提、全屏键改纯线条

1.0.14 里我把「歌词范围大一些」理解成「把歌词区拉宽」（`max-width: none`，536px → 849px），
用户实际说的是横屏下的位置关系，改错了，这一版还原：

- **歌词区宽度还原**：`.pf-body` / `.pf-cover-col` / `.pf-lyrics-wrap` 的 1.0.14 覆盖全部撤掉，
  真机横屏实测回到 **536px（x=508）**，与 1.0.13 及之前一致；
- **三个开关只在横屏上提**：`@media (min-width: 900px) and (orientation: landscape)` 里
  `transform: translateY(calc(-100% - 22px))`（1.0.14 是 -12px），真机实测按钮区 top 从 176 → **131**，
  和第一行歌词之间空出约 40px；竖屏完全不动；
- **全屏键去掉底色**：`background: none`、`border: none`、`border-radius: 0`，
  图标从 17px 放大到 19px，平时 72% 白、按下/悬停变纯白 —— 就是一根简洁的线条图标，
  沉浸态里也不再垫那层浅色底；
- 沉浸态本身不受影响（封面 58vh、歌词区 86vh、系统栏隐藏、三种退出方式都照旧）。

**真机验证（横屏 1219×813）**

- 常规海报页：歌词区 536px、按钮 top=131、全屏键 `background-color: rgba(0,0,0,0)`、边框 0；
- 沉浸态：`player-full playing idle pf-immo`，歌词区 621×699，全屏键仍是透明线条；
- 版本号：`安卓HD 1.0.15`（`versionCode 16`），侧栏角标「安卓HD v1.0.15」。

**包**

`MusicSMX-1.0.15-debug.apk`（6,023,404 B）
截图：`test/n11-1.0.15-海报页.png`、`test/n12-1.0.15-沉浸.png`

---

## 1.0.16（2026-11-23）

用户这一轮提了三件事：海报页三个开关往上挪、桌面图标 S 太大、通知栏要有播放控制。

**1. 「原文 / 翻译 / 逐字」挪到歌词列正上方靠顶（横屏）**

- 用户圈的位置换算成 CSS 是 y≈54–84（横屏 1219×813），就在歌词列正上方、背键右侧。
- 第一次用 `transform: translateY(-105px)` 改的，真机量出来一点没动 —— 查 `document.styleSheets` 才发现 §25 有一条
  `.pf-lyrics-toolbar, .pf-lyrics-wrap .pf-lyrics-toolbar { … position: static !important; transform: none }`，
  `translateY` 被 `!important` 按死（1.0.15 那次「上提 22px」其实也没生效）。
- 最终改成负边距：`margin-top: -80px; margin-bottom: 80px`。牌面视觉上抬 80px，
  它在纵向流里的占位高度不变，所以**第一行歌词位置一点没动**（真机量：按钮 top 137 → **57**，歌词仍 171）。
- 只在 `@media (min-width: 900px) and (orientation: landscape)` 里生效，竖屏（813×1219）实测 margin 0、按钮 top=167，未被波及。

**2. 桌面图标重做（S 收小）**

- 参照歌单页左上角 `.logo-icon`：深底 `#1A1D26` + 橙字 `#FF6B3D` + 细白边 + 圆角 ≈23%。
- scripts：`test/gen-icons-1.0.16.ps1`（System.Drawing 生成，先把 "S" 渲染到透明画布再量像素边界裁切，避免字体框偏心）。
- 产出：`mipmap-*/ic_launcher.png`（48/72/96/144/192，S 高 ≈ 46% 牌高）、`ic_launcher_round.png`（圆形，S 44%）、
  `ic_launcher_foreground.png`（108dp 画布，只放 S，高 42dp 落在安全区内）、`values/ic_launcher_background.xml` 改 `#1A1D26`、
  11 张 `drawable*/splash.png` 重画（深底 + 居中小牌，体积从 ~1.1MB 降到几十 KB，包体因此小了一点）。
- 踩坑：PowerShell 变量大小写不敏感，`$BIG`（画布尺寸）和 `$big`（Bitmap）撞成同一个变量，第二轮改名 `$CV` / `$cvs` 才跑通。

**3. 通知栏（下拉后的播放卡片）：喜欢 / 上一首 / 暂停 / 下一首 + 专辑缩略图 + 歌名**

- 之前只是 `NotificationCompat` 普通通知（3 个 Action），HyperOS 不认，下拉里显示成一条小通知，播放卡片被别的 App 占着。
- 改成 **`android.app.Notification.MediaStyle`**（API 26+，框架自带，不用加 `androidx.media` 依赖），
  `setMediaSession(mediaSession.getSessionToken())` + `setShowActionsInCompactView(...)`，低版本(24/25)保留原 Compat 分支。
- 关键一步：HyperOS 卡片那排按钮是照 **MediaSession 的 PlaybackState** 画的，光加 Notification Action 只会露出「上一首/暂停/下一首」三颗。
  加了 `PlaybackState.CustomAction("smx_like")` + `MediaSession.Callback.onCustomAction` 之后，卡片左侧才多出那颗心（实测 4 个按钮齐了）。
- 封面 + 歌名：`setLargeIcon(cover)` + MediaMetadata TITLE/ARTIST，并补了 `METADATA_KEY_DURATION` —— 之前进度条一直是 `00:00 / 00:00`，补上后正常显示 `02:00 / 04:30`。
- 渲染层：`pushMediaState` 增加 `liked`，并在当前曲没有联网封面时回落到专辑缩略图；`__mbMediaAction` 新增 `like` 分支 → `toggleFavorite` → 60ms 后重推状态。
- 实测：点卡片上的心，`isFavorite(path)` 从 false → true，App 内页脚那颗心同步变红；上一首/暂停/下一首均为系统标准动作。

**真机验证（小米平板 6S Pro，横屏 1219×813 / DPR 2.5）**

- 海报页：按钮 top=57（橙框位置）、歌词 top=171（未变）、竖屏不受影响；
- 通知卡片：封面缩略图 + 歌名 + 歌手 + 进度条 + 心/上一首/暂停/下一首；
- 桌面图标：深色小牌 + 居中小 S。

**包**

`MusicSMX-1.0.16-debug.apk`（5,054,408 B）
截图：`test/m1-1.0.16-海报页.png`、`test/mA-喜欢后.png`、`test/mB-dock.jpg`、`test/mC-竖屏海报.png`

---

## 1.0.17（2026-11-24）

**1. 点歌手 / 专辑格子＝播放这首，不再跳筛选**

- `installListClicks` 里原来那条「点歌手/专辑 → `toggleTrackFilter` 跳筛选」的分支删掉了，改成和点整行一样直接 `playAt(idx)`。
- 但只删不行：`app.js` 里 `.t-album` 自己挂了 click → `toggleTrackFilter`，`.t-artist` 挂的是 **dblclick** → `toggleTrackFilter`（app.js 不能改）。
  所以在我们这个**捕获阶段**监听里补 `stopPropagation()`，事件到不了行内那两个监听；再给 `track-list` 加一个捕获阶段的 `dblclick` 拦截，双击也不会跳页。
- 双击会被拆成两次 click，加 400ms 内同一行去重，避免「点一下就开始、第二下又暂停」自打架。
- 实测：点 `.t-artist` → `S.current` 22→1 正常播放；点 `.t-album` → 1→4 播放，列表条数不变、无筛选标签。

**2. 去掉列表顶上的「# 标题 歌手 专辑」**

- `#track-head` 整行 `display:none !important`（§29.1）。只留文字会变成一条空灰条，所以整行收掉；排序仍可用侧栏「排序」菜单。

**3. 通知卡片那颗心 ↔ 软件内收藏联动**

- 双向都通：通知卡片点「喜欢」→ `__mbMediaAction('like')` → `toggleFavorite` → 立刻重推状态；App 内点页脚的心 → 现在把 `window.toggleFavorite` 包了一层，60ms 内 `syncFavBtn()` + `pushMediaState(true)`，不用等 1.5s/3s 轮询。
- 卡片的图标会跟着变：**未收藏 = 空心、已收藏 = 实心**（HyperOS 会把图标染成白色，橙色染不过去，但实心/空心是对的）。实测截图 `test/x1-heart-before.png`（空心）→ `test/x3-heart-liked.png`（实心）；再点一次 → `isFavorite` 回到 false。

**真机验证**

- 列表页：表头消失、曲库 1380 首、角落「安卓HD v1.0.17」；
- 通知卡片：实心/空心随收藏切换。

**包**

`MusicSMX-1.0.17-debug.apk`（4,782,586 B）
截图：`test/n1-1.0.17-列表.png`、`test/n2-1.0.17-卡片已喜欢.jpg`、`test/x1-heart-before-crop.jpg`、`test/x3-crop.jpg`

---

## 1.0.18（2026-11-24）

用户两个反馈：①桌面图标看着没变；②打上花火的缩略图还是空的。

**1. 桌面图标：S 再收一档 + 换资源名绕过小米桌面缓存**

- 图标 S 比例：普通图标 46% → **36%**，圆形图标 44% → **36%**，自适应前景 42/108 → **31%**。
- 排查发现真机桌面上显示的还是**上一版**的图标比例（量下来 S/牌高 ≈ 46%），说明小米桌面把图标缓存住了：
  `pm disable`（SecurityException 不允许 shell 改）、`am broadcast PACKAGE_CHANGED`（被拦）都不通。
- 最终解法：**换一套新资源名**（`ic_launcher_v18` / `ic_launcher_v18_round` / `ic_launcher_foreground_v18` + 两个 `mipmap-anydpi-v26` 的 adaptive xml），
  Manifest 里 `android:icon` / `android:roundIcon` 指到新名字 —— 资源 ID 变了，桌面必须重新取图，缓存自然失效。
- 真机验证：点 Dock 里那个 S 打开的就是本 App（`mCurrentFocusedWindow = cn.sunmanxu.musicsmx`），S/牌高实测 ≈ **27–31%**（旧版是 46%）。

**2. 缩略图：打上花火那张「假黑胶」**

- 根因有两层：
  a) 有些源（酷狗/酷我）搜不到专辑时返回一张通用「黑胶唱片」占位图，我们把它当封面缩到 96px 存了盘；
  b) 行先把「专辑缩略图」画好了，后来 app.js 按单曲抓到的 **真封面** 到了也不重画（`paintThumb` 直接 return）。
- 修法：
  a) `albumKeyOf` 命名空间加版本前缀（`albv18:`），老的一批错误缩略图自然作废、重新抓；
  b) 新增 `looksLikeDefaultCover()`：缩到 32×32 判断「近白像素 > 12% 且中心亮度 < 110」——黑胶占位图实测 whiteFrac 0.20 / center 64，
     真封面 whiteFrac ≈ 0.01 / center ≈ 160。命中就换「精搜」（`searchCover`，走网易云）再抓一次，精搜也是占位图才认。
  c) 行内封面改成「**单曲真封面优先，后到也覆盖**」（`paintThumb(row, url, true)`），不再被旧的专辑缩略图锁死。
- 实测（1.0.18 首启 12 秒）：`__thumbStats = { ok: 50, searchFail: 1, defaultImg: 6 }`，6 张黑胶占位图全部被替换；
  列表里 **打上花火** 显示真封面、**又三郎** 也从黑胶换成了正确插画。

**真机验证**

- 版本号：`安卓HD v1.0.18`；
- 首个可见页面 7 行缩略图全部有图且正确。

**包**

`MusicSMX-1.0.18-debug.apk`（5,026,759 B）
截图：`test/s1-list-1.0.18.png`、`test/s4-icon-zoom.jpg`

---

## 1.0.19（2026-11-24）

用户反馈：**点一首歌之后，左下角的缩略图要等一秒才出来**。

**根因**

- `app.js` 的 `updateNowPlaying()` 只认 `track.cover` 字段；点歌时这个字段还是空的，于是先画一个渐变底 + ♪ 占位，
- 真封面要等 `fetchAndApplyCover()` 走完 `mb.fetchCover()`（联网）或读本地封面文件才赋值，`applyCover()` 再重画一次 —— 那 1 秒就是这段网络往返。
- 可列表那边其实早就把这首歌的专辑缩略图（96px，存在 `cache/thumbs`）抓好并画在行里了，白白浪费了。

**改法**（只动 `www/native/bridge.js`，`app.js` 一行没碰）

1. `knownCoverFor(t)` 按「单曲封面 → `S.coverCache` → `THUMB.mem` 专辑图 → 行里已画的那张」挑一张现成的；
2. `paintFooterCover()` 把这张直接贴进 `#cover`（打 `data-mb-fast=1` 标记）；`app.js` 的真封面晚到时会自己清空重画（`applyCover` 里 `textContent=''`），高分辨率照样覆盖上来；
3. 挂接点：包装 `window.updateNowPlaying`（切歌/上一首/下一首/通知栏控制全走它）+ 对 `#cover` 的 `MutationObserver` 兜底（任何路径画成占位都补一张）；
4. 连「连专辑图都还没有」的歌也不干等：`primeFooterThumb()` 把当前专辑插到缩略图队列最前面（不排队尾），通常几百毫秒内就有图，再被真封面替换。

**真机实测**（CDP 打点，`test/probe-footer.js`、`test/probe-footer2.js`）

- 点一首封面从未抓过的歌（idx 1「A Rusty Dream」）：`0ms` 就有图（`mb-fast=1`），约 240ms 后换成 600px 真封面；
- 点可见行里已有缩略图的歌（idx 4「雲を抜け風下へ私だけ」）：立即出图，230ms 精度升级；
- 之前同样的操作是「先渐变 ♪ 占位 ≈1s」。

`MusicSMX-1.0.19-debug.apk`；截图 `test/t1-1.0.19-列表.png`、`test/t1-footer-crop.jpg`

---

## 1.0.20（2026-11-24）

用户两件事：①把 `MusicSMX-icon-1024.png` 设为软件 logo；②《发如雪》这类歌抓不到专辑封面，希望多接几个源。

**1. 新 logo（桌面图标 / 启动图 / 应用内左上角）**

- 图标按「深底 `#1A1D26` 牌 + 橙色 S、S 约占牌高 46%」重做，S 是从用户给的 1024 PNG 里**抠出来的原字形**
  （背景是深蓝渐变、S 是橙，按 `R-B` 算软 alpha 抠图，渐变和细节都保留），不是重画。
- 生成：5 套 density 的 `ic_launcher_v20` / `ic_launcher_v20_round` / `ic_launcher_foreground_v20`（自适应前景只放 S，底色走 `@color/ic_launcher_background`），
  11 张启动图（深底 + 居中圆角牌 + S），应用内 `www/native/logo.png`（左上角 `.logo-icon` 由文字 S 换成图片），Manifest 指向 `ic_launcher_v20`。
- **踩坑**：一版直接把整张 1024 铺满自适应画布 → 系统遮罩把外圈裁掉，S 贴边「傻大」；一版缩到 58% → 出现牌中牌的双边框；
  最终走「只放 S + 纯色底」最干净。另 PowerShell 里 `$Src` 和 `$src` 大小写不敏感撞变量，导致像素循环读出乱码（图标一度变成几条橙色横条），
  改用 Pillow（`test/gen-icons-pil.py`）生成，一次过。
- 真机：Dock 图标已是新的渐变 S 牌，点开仍是本 App。

**2. 封面多源（发如雪这种）**

- 先查根因：三个旧源（iTunes / 网易云单曲 / 酷我单曲）对周杰伦全部落空，**QQ 和酷狗其实能拿到**封面；
  真正卡住的是**负缓存**——之前 3 次失败就把一张专辑封了 **7 天**，行里再也不会重试。
- 改动：
  1. **负面缓存**：存储键换 `mb_thumb_neg_v2`（老毒记录直接作废），有效期 7 天 → **12 小时**；
  2. **修好酷我单曲源**：它返回的是 Python 风格单引号 JSON（还夹 `None/True`），原来 `JSON.parse` 一直失败、这个源其实从没工作过 —— 加 `looseJsonParse()` 容错解析；
  3. **新增三个源**：**网易云专辑搜索**（`type=10`，单曲没版权时专辑库里还有）、**酷我专辑搜索**（`ft=album`，240px 图替换成 500px）、**360 图片兜底**（最后一档，要求标题含专辑/歌名 + ≥400px + 长宽比接近方形，宁缺勿滥）；
  4. 专辑级源需要专辑名：`fetchCover` 会先在本地曲库按「歌手+歌名」反查专辑再交给搜索，缩略图流水线也把 `album` 一起带下去。
- **顺手加了手动兜底**：**长按左下角封面 0.65s** = 重抓当前这首（清负缓存 + 清封面缓存 + 重新走一遍流程），以后遇到个别怪歌不用等 12 小时。
- 实测《发如雪》（周杰伦 / 十一月的萧邦，`.ogg`）：命中的是「酷我专辑」，`searchCoverFast` 3.2s 内返回，列表行与左下角都已显示正确封面；
  重装重启后仍在（磁盘缩略图已落盘）。

`MusicSMX-1.0.20-debug.apk`；截图 `test/u7-1.0.20-列表.png`、`test/u6-icon-zoom.jpg`

---

## 1.0.21（2026-11-25）

用户需求：设置里的「检查更新」别只弹"即将上线"，要能真的去 GitHub 看有没有新版本，然后下载、安装。

**做了什么**

- 设置面板底部那颗「检查更新」变成一套完整流程（`www/native/bridge.js` 里新增 `updateCenter`，`app.js` 一行没动）：
  1. 点一下 → 查 `api.github.com/repos/sunmanxu/MusicSMX-Android-HD/releases/latest`，按语义化版本号比较，
     状态行显示「发现新版本 vX.Y.Z（当前 …，安装包 4.8 MB）」或「已是最新版本」；
  2. 有新版时按钮自己变成「下载并安装」，下载时 4px 进度条 + 「下载中 42%（2.1 / 4.8 MB）」；
  3. 下载完先验「是不是本应用 / 签名是否一致」，都过了才交给系统安装器；不一致就明说，不进安装器白挨一句"未安装"；
  4. 没开「安装未知应用」时自动跳系统开关页，回来后按钮仍停在「继续安装」，点一下直接装。
- 原生侧新增 `Updater`（`android/.../Updater.java`）+ 插件方法 `updateCheck` / `updateDownload` / `updateInstall` /
  `updateOpenUninstall` / `updateOpenPage`；下载流式写到 `cache/updates/`，每 2% 通过 `__updateProgress` 事件推给网页；
  安装用已有的 FileProvider（`<包名>.fileprovider`，`file_paths.xml` 的 `cache-path "."` 已覆盖），只多一条 `REQUEST_INSTALL_PACKAGES` 权限。
- 版本号三处同步：`build.gradle` 22 / 1.0.21、设置里 chip「安卓HD 1.0.21」、`bridge.js` 的 `version: '1.0.21-android'`。

**发布口径随之改了（重要）**

- 之前 CI 推 tag 就自动发 Release，但 runner 的 debug 签名是**每次临时生成**的，和真机上装的本机签名不同 →
  应用内更新下下来的包装不上去。所以 1.0.21 起 **CI 只编译验证、只留 workflow artifact**，
  Release 的 APK 一律由本机签名后上传：`pwsh -File scripts\publish-release.ps1`。
- 1.0.20 那个 CI 资产同理：真机上点更新会命中「签名不一致」分支，属正常提示（要么卸载重装、要么走网页）。

**实测记录**

- `checkUpdate` 走真机 CDP：`{"tag":"android-v1.0.20","assets":[["MusicSMX-1.0.20-debug.apk",4999988]]}`，`api.github.com` 2~3.5s 返回；
  资产下载 302 到 `release-assets.githubusercontent.com`，Range 请求 206 正常 —— 下载链路通。
- UI：点按钮 → 状态行立刻变"正在查…"，失败时正确落到红字提示，按钮回「检查更新」，不会卡在「检查中…」。
- 安装：把 APK 塞进 `cache/updates/` 直接调 `mb.installUpdate` → `{"ok":true,"launched":true}`，系统安装器正常调起。
- 顺带发现一个**系统层坑**：重装后 MIUI 的「联网控制」把本应用的网络全拦了
  （`run-as cn.sunmanxu.musicsmx ping 20.205.243.168` → `sendmsg: Operation not permitted`，DNS 也解析不了），
  表现就是状态行红字「Unable to resolve host "api.github.com"」。这不是代码问题，要在
  手机管家 → 网络助手 → 联网控制 里把 MusicSMX 的 WLAN/数据打开。

`MusicSMX-1.0.21-debug.apk`（5,011,856 B）

**端到端实测（真机，1.0.21 装好后）**

- 为了能测「旧版 → 新版」，临时打了个 versionCode 21 / versionName 1.0.20 的测试包（代码就是 1.0.21，只是版本号报旧值），
  装上后点「检查更新」：`发现新版本 v1.0.21（当前 1.0.20，安装包 4.8 MB）`（1.5s 内出结果）；
- 再点一下：`下载中 43%（2.1 MB / 4.8 MB）` → 约 6 秒下完 → 签名校验通过（没走「签名不一致」分支）→ 系统安装器弹出
  `版本：1.0.20 -> 1.0.21`、`安装来源：MusicSMX`；
- MIUI 安装器三道拦：`正尝试安装应用` →`未查询到此应用 ICP 备案信息` → `未经小米安全审核（勾选已了解）`，
  点完「继续更新」后 `dumpsys package` 里 versionName 变成 **1.0.21** —— 全链路真的装上了；
- 收尾：重启 App，chip `安卓HD 1.0.21`、角标 `v1.0.21`，再点检查 → `已是最新版本（1.0.21，GitHub 上最新是 v1.0.21）`。
  截图 `test/v1-1.0.21-设置检查更新.png`。
- 版本号在测试期间改回 21/1.0.20，测完已还原成 22/1.0.21 并重新出包（5,011,856 B，与 Release 上的资产一致）。

## 1.0.22（2026-11-25）

用户反馈：列表里有些歌的专辑缩略图不会自己加载，必须点一下播放才刷新。同时定下两条发布纪律（见文末「发布规则」）。

**根因（不止一个，是五条叠在一起）**

1. `runThumbJob` 一次失败就把专辑塞进 `THUMB.dead`，本次运行永不再试 —— 只能等用户点播放，让 `app.js` 自己那条按「单曲」走的封面链路补上。这正是用户描述的「点了才刷新」。
2. `runThumbJob` 没有超时。`mb.readThumb` / `httpFetch` 任一步挂住 → `inflight` 不归还 → `pumpThumbs` 卡在并发上限不再派活 → 整屏缩略图集体停摆。
3. 负缓存 `mb_thumb_neg_v2`（12 小时、失败 ≥3 次）里囤着上一版留下的毒记录，升级后照样跳过。
4. **酷我图床的证书链在这台设备上和 PC 上都握手失败**（`img1~4.sycdn.kuwo.cn` 的 https 一律 SSL error，同一张图走 http 是 200）。快枪搜索经常先命中酷我，于是每次都在下载这一步挂掉 —— 实测 `dlFail` 占三成以上，全挂在这几个域名。
5. `prefetchAhead` 一次预取「可见区之后 30 首、队列上限 60」，滚动时把队列灌满，可见区那几十行反而排在预取后面等着 —— 表现就是「滚下去一片 ♪，等半天才出图」。

**做了什么（只改 `www/native/bridge.js` 和 `www/native/online.js`，`app.js` 一行没动）**

- 失败改成**退避重试**：最多 3 次，12s / 24s 两轮，第 2 次起走精搜（`searchCover` 的多源多变体）；3 次都空才进 `dead` + 负缓存。
- `runThumbJob` 加 22 秒**看门狗**：超时就当失败、归还 `inflight`，不会再让整个列表停摆。
- 负缓存键换 `mb_thumb_neg_v3`、窗口 6 小时 —— 旧毒记录整体作废；冷却期内 `syncRowCover` / `prefetchAhead` 都不再抢排队。
- 酷我 https 下载失败时**自动降级 http 重试一次**（`downloadCover`）。`dlFail` 从 30%+ 直接归零。
- **可见行优先**：行任务 `unshift` 到队头，预取任务排队尾；预取改成「用户停手 900ms 以上、队列里没活、只预 8 首、队列上限 10」。
- 并发 `THUMB.max` 4 → 8（下载不再空转后可以放开）。
- **揪假封面（1.0.18 白底判据的补强）**：源站搜不到封面会给一张通用唱片图，酷狗/酷我/网易云给的往往是同一张，且有的 `whiteFrac=0`、中心亮度 13，白底判据抓不住。新增「同一张缩略图出现在第二张不同专辑上 → 判为通用占位图」的指纹判据：这种图**先当弱图顶上行**（不落盘、标记 `THUMB.weak`），后台继续退避找真封面，找到后 `forceRepaintKey` 整块换掉。
- 新增兜底：某专辑试满 3 次仍无图时，顺带替它跑一次 `app.js` 的 `fetchAndApplyCover`（点播放走的就是这条路），拿到图会经 `S.coverCache` 回贴到行上 —— 等于「不点播放也能补图」。
- `THUMB_STATS` 增加 `genericImg` / `timeout` / `drop` 计数，方便真机上直接看卡在哪一步。

**真机实测（小米平板 6S Pro，全程不点歌、不播放；每轮先 `run-as rm -rf cache/thumbs` 清成冷缓存）**

- 冷启动首屏：21s 内 **25/25 行全部自动出图**（改之前是「一屏 ♪，点了才刷」）。
- 逐屏下滚（0 → 15% → 35% → 55% → 75%）：停 20s 的实时读数约 **20~30 / 33**，再等一到两轮退避（12s/24s）后补齐到 **33/33**；最慢的一屏约 1 分钟全满，全程没有点过任何一首歌。
- 滚动时不再出现「一片 ♪ 等半天」：任务按可见行优先派发，预取不再抢队。
- 假封面：改前截图里成片出现的「黑胶唱片图」（`Everything I Need` / `Call Me Maybe` / `Julien` / `Girls Like You` 同一张）已被识别为通用图并替换成真封面；见 `test/w3-1.0.22-弱图顶位.png`。
- 统计（一轮冷缓存滚屏）：`ok 843 / searchFail 235 / defaultImg 175 / genericImg 165 / dlFail 0 / timeout 0 / drop 275`。`drop` 里混着确实无封面源的专辑，这部分仍显示 ♪（宁可空着，也不贴假图）。

`MusicSMX-1.0.22-debug.apk`（versionCode 23 / 5,053,486 B）

**发布规则（2026-11-25 用户明确要求，写死在这里）**

- **只有用户明确说「更新到 GitHub」才允许推送 / 打 tag / 发 Release**；平时只在本机构建、本机装机自测，不碰远端。
- **每次发到 GitHub 必须写明这一版更新了什么**：`scripts/publish-release.ps1` 现在默认只打印预览（不发请求），加 `-Publish` 才真的发；
  发布说明自动从本 README 里抽「`## <版本号>`」那一整段，找不到这一段就报错停下（逼着每次写清改动）。
- CI（`.github/workflows/android-release.yml`）仍然只编译验证、只留 workflow artifact，不自动发 Release —— 签名必须本机。

## 1.0.23（2026-11-25）

用户要求：工具按钮里「自动修复」和「批量下载」合成一个，点自动修复的时候顺带把专辑封面和歌词也缓存下来。

**做了什么（仍然只改 `www/native/bridge.js`，`app.js` 一行没动）**

- 工具菜单里删掉「批量下载」那一项，「自动修复」改名为「自动修复 + 缓存封面歌词」，
  说明改成「联网校验/修复歌曲信息，修完接着把专辑封面和歌词缓存到本地（已缓存的自动跳过）」。菜单现在 5 项：
  自动修复 + 缓存封面歌词 / 批量转格式 / 导出缺失歌曲名单 / 检查重复歌曲 / 音乐库合并。
- 串联方式（`installToolboxMerge`）：`autoFixAll`（app.js 的全局函数）包一层，修完自动接着调 `startBatchDownload`；
  同时钩住 `showConfirm`：`startBatchDownload` 自己那次「批量下载」确认直接放过（用户刚在「自动修复确认」里点过确定，
  不该连弹两次）；反过来，如果用户在「自动修复确认」里点了取消，就不再往下走缓存 —— 不绕过他本人的确认。
- 两段进度条复用现成的：先 `autofix-bar`（已修复/无需/失败），再 `batchdl-bar`（封面/歌词/失败），不用重画 UI。
- 版本号三处同步：`build.gradle` 24 / 1.0.23、设置 chip「安卓HD 1.0.23」、`bridge.js` 的 `version: '1.0.23-android'`。

**真机实测（小米平板 6S Pro）**

- 菜单项核对：`['auto-fix 自动修复 + 缓存封面歌词','batch-mp3','export-missing','check-dupes','merge-libraries']`，
  `批量下载` 已不在列表里；见 `test/t1-1.0.23-工具箱合并.png`。
- 接线验证（不动任何音乐文件，`test/probe-toolbox-merge.js`）：
  ① 取消路径 —— 确认框返回 false 时 `batchDownloadCalls = 0`（不会偷偷下载）；
  ② 成功路径 —— 确认后 `batchDownloadCalls = 1`（真的接力去缓存）。
- 缓存能力（这条链路依赖的原生方法，真机逐项验证，以「王靖雯 - 不知所措」为例）：
  `mb.fetchCover` → 真封面 42,703 B；`mb.saveCover` → ok；`mb.fetchLyrics` → 1,238 字 LRC；`mb.saveLyrics` → ok。
  `S.settings.saveCover / saveLyrics` 都是 true，缓存会真的落盘。

`MusicSMX-1.0.23-debug.apk`（versionCode 24 / 5,016,748 B）

**发布规则（沿用 1.0.22 定下的口径，别忘）**

- **只有用户明确说「更新到 GitHub」才推送 / 打 tag / 发 Release**；平时只在本机构建、本机装机自测。
- **每次发到 GitHub 必须写明这一版更新了什么**：`scripts\publish-release.ps1` 默认只打印预览，加 `-Publish` 才真的发，
  发布说明自动从本 README 抽「`## <版本号>`」段，抽不到就报错。

## 1.0.24（2026-11-25）

用户问：自动修复会不会把「已经有缩略图和歌词」的歌再修一遍？那样太费时间。

**查出来的结论：会，而且是双重浪费**

1. `app.js` 的 `autoFixAll` 只跳过三种歌：**占位缺失**、**已锁定**、**已修复过（`S.settings.fixedTracks`）**。
   「有没有缩略图 / 歌词」它根本不看 —— 那本来也不是它的判断依据。
2. 真正的坑：**「查完发现信息本来就对」的歌一条记录都不留**（只有 `fixedTracks` 才被记住）。
   于是每点一次自动修复，这批歌都要重新联网搜一遍。真机实测 331 ms/首，1373 首 ≈ **8 分钟**，而且是**每次都重来**。
3. 缓存那段同理：`startBatchDownload` 跳过靠的是 `S.coverCache`（内存，重启就空）和 `S.localCoverFiles`（启动时扫盘），
   而 `saveCover / saveLyrics` 存完不会往这两个表里补 —— 同一次运行里再点一次，会把刚下过的歌又下一遍。
   当前实测可跳过：封面只有 148/1373、歌词只有 32/1373。

**做了什么（仍然只改 `www/native/bridge.js`）**

- **自动修复本地记忆**：在 `mb.autoFixTrack` 前加一层记忆（`localStorage` 键 `mb_autofix_memo_v1`，按「歌手|歌名|专辑|时长」做指纹）：
  - 核对通过（`titleOk && artistOk && albumOk`）→ 记 30 天，期内**零网络**直接返回「无需修复」；
  - 一条都没搜到 → 只记 7 天（可能只是当时网络抖了），过期后自动再试；
  - 需要修复的**不记忆**（正常走修复 + 写标签 + `fixedTracks`），信息被手动改过后指纹变了，也会重新核对。
  - 记忆按 20 首 / 3 秒批量落盘，不是一首一写（1380 首全量序列化会把主线程拖住）。
- **缓存表补记**：`mb.saveCover` / `mb.saveLyrics` 成功后就往 `S.localCoverFiles` / `S.localLyricsFiles` 补 key（key 规则与 `app.js` 的 `safeKey` 完全一致）—— 同一次运行里再点一次，刚下过的会跳过。
- **循环里的干等压掉**：两段循环每首都固定 `setTimeout(200)`（app.js 为了不打断音频）。修复/缓存期间把 `200ms` 这一档压到 `30ms`，
  跑完立刻还原（只动这一档，其它定时器不受影响）。
- 版本号三处同步：`build.gradle` 25 / 1.0.24、设置 chip「安卓HD 1.0.24」、`bridge.js` 的 `version: '1.0.24-android'`。

**真机实测（小米平板 6S Pro，1478 首曲库 / 98 首占位）**

- 记忆生效：同一批 12 首第一次 12 次网络请求耗时 **4.4 s**，第二次 **0 ms / 12 次全命中**；重启 App 后记忆仍在（`memoSize=12`，命中 24）。
- 单首网络核对成本：40 首实测 **331 ms/首**（其中 3 首需修复、25 首本来就是对、12 首没搜到）。
- 本次点一次会处理多少（`test/probe-merge-cost.js` 实测，不含网络开销的纯统计）：
  自动修复 → 跳过占位 98 / 锁定 0 / 已修复 7，**需联网核对 1373**；
  缓存封面 → 可跳过 148，需下载 1225；缓存歌词 → 可跳过 32，需下载 1341。
- 换算：首次全库约 **8 分钟（修复）+ 20~30 分钟（缓存）**；**第二次起修复只剩 1373×30ms ≈ 40 秒且零网络**，
  缓存只补新歌（已落盘的按文件跳过）。

`MusicSMX-1.0.24-debug.apk`（versionCode 25 / 5,064,063 B）

## 1.0.25（2026-11-25）

用户观察：杀掉进程再打开播放器、翻动歌单的时候，机器上能看到在下载资源 —— 怀疑冷启动会把专辑封面重新下一遍。

**先取证，再下结论**

1. 冷启动后**不动**：`cache/thumbs` 磁盘已有 1181 个文件（5.0M），随机 25 个专辑 key 调 `mb.readThumb('',96,key)` **25/25 命中**；
2. 全库归集：**1297 个不同专辑，1108 个有磁盘缩略图、189 个没有**；
3. 逐屏下滚 6 个位置各停 15s：每屏 ready 约 28~33/33，网络下载（`__thumbStats.ok`）**累计只增 114 次**。

所以不是「整库重下一遍」，磁盘命中率约 85%。但确实有两层重复，冷启动必复发：

- **通用占位图指纹只在内存里**（`THUMB.fp`）。冷启动后第一张撞上通用唱片图（酷狗/酷我/网易云都塞同一张）的专辑会被当成"真封面"落盘，且别的专辑还得重新联网才能再认出它是通用图 → 每次启动抢到它的专辑可能不同，磁盘里混进假封面。
- **弱图不落盘**（1.0.22 的设计），`THUMB.mem` 冷启动又为空 → 那批"只有占位图/搜不到封面"的专辑**每次启动都要重新联网搜一遍**，搜到的还是同一张占位图。只有连败 3 次才写 `mb_thumb_neg_v3`（6h），过期后又来一轮。

**1.0.25 改法（仍只动 `www/native/bridge.js`）**

1. 通用图指纹落 `localStorage` 键 `mb_generic_fp_v1`（最多留 500 条，3 秒批量落盘）。冷启动 `loadGenericFps()` 先把它们灌回 `THUMB.fp`（值记为 `''`），**第一次见到就直接判弱**，不再等第二张专辑来撞，也不会被当强图落盘。
2. 弱图**也落盘**了，独立键 `<专辑key>|weak`（`thumbKey` 走 MD5，含 `|` 安全），并记 `localStorage` 键 `mb_thumb_weak_v1`（key → 时间戳，TTL 72h，超 1200 条按时间戳砍一半）。
3. `runThumbJob` 开头先看弱图记忆：命中就读盘 `<key>|weak` → 标 `THUMB.weak` → `done(url)`，`job.fromWeakMemo=true` 让本次**不再排 12s/24s 退避重试**（否则等于白记）。读不到（文件被系统清了）就清记忆、走原来的网络/文件流程。
4. 拿到真封面时顺手清掉弱图记忆，下次不用再查。
5. `THUMB_STATS` 加 `weakMemoHit`，另挂调试钩子 `window.__mbThumbState()`（weak/mem/fails/fp 计数）。

**实测（真机 小米平板 6S Pro，曲库 1478 首 / 1297 专辑）**

| 场景 | 结果 |
| --- | --- |
| 冷启动后整库从头扫到尾（24 屏 × 3s + 静置 20s，全程不点歌） | `searchCover` **4 次**、`downloadCover` **0 次**、歌词请求 **0 次**；`readThumb` 1635 次（全是本地磁盘） |
| 同上，第二次（另一次冷启动） | `ok` **0** 次网络下载，弱图记忆命中 2 次 |
| 磁盘缩略图 | 从 1181 涨到 1379 个（1.0.22~1.0.24 几轮测试自然补齐） |

结论：**磁盘有图就不联网，一张都不重下**；真正会重复联网的只剩"源站确实没有封面"的那一小批，1.0.25 之后它们 72 小时内也不会再去搜。

## 1.0.26（2026-11-25）

两件事：① 去掉缺失歌曲名上的删除线；② 给「抓不到封面」的专辑补更多下载源。

**① 缺失歌名的横线**

桌面版 `style.css` 里给 `.track-row.placeholder .t-title .txt` 加了 `text-decoration: line-through`（表示"文件缺失"）。
在 `android.css` 里覆盖成 `none` —— 安卓侧覆盖，桌面版下次同步 `style.css` 也不会把它带回来。

**② 更多封面源**

先查清旧链路到底坏在哪（2026-11-25 逐条实测）：

- `songsearch.kugou.com/song_search_v2` → 一律 `total=0`，等于酷狗单曲源**从来没出过结果**；
- `www.kugou.com/yy/html/api/album?album_id=` → 返回 `Access Deny !!!`；
- `imge.kugou.com/stdmusic/600/<FileHash>.jpg` → 不是封面地址（那个 hash 是音频的）；
- `musicbrainz.org` + `coverartarchive.org` → 503（限流），且中文流行命中率低，不做；
- 豆瓣 `douban.com/j/search` → 403。

换上的新源（都在 200ms 内返回，明文接口，设备可用）：

| 源 | 接口 | 拿图方式 |
| --- | --- | --- |
| 酷狗专辑（新） | `mobilecdn.kugou.com/api/v3/search/album` | 返回里的 `imgurl`，把 `{size}` 换成 400 |
| QQ 专辑（新） | `c.y.qq.com/splcloud/fcgi-bin/smartbox_new.fcg?key=` | album `mid` 套 `T002R500x500M000<mid>.jpg` |
| 酷狗单曲（重写） | `mobilecdn.kugou.com/api/v3/search/song` → `album/info` | `imgurl` 模板 |

外加三处匹配逻辑修复：

1. **专辑名完全一致就直接认**。古典/合辑的"歌手"字段是
   `Anne-Sophie Mutter _ Herbert von Karajan _ ...` 这种长串，跟库里歌手永远对不上，
   一刀切要求歌手匹配会把这些专辑全判死。
2. **单字歌名不再整条链路跑空**。`titleVariants()` 有"标题至少 2 个字"的过滤，
   「喂」「醒」「恋」这类单字歌名会得到空数组 → 封面链路一轮都不跑、当场返回 null。
   现在空数组时兜一个原样标题。
3. **专辑名是「未知专辑」时不走专辑库和 360 图片**。360 是按关键词捞图的，
   实测给「科普知识 / My Soul」捞回一张街景照片 —— 宁可不放图，也不放一张错的。

**实测（真机，曲库 1478 首 / 1297 个专辑）**

- 抓不到图的专辑：**189 → 23 → 8**（1.0.22～1.0.25 几轮滚屏自然补齐了大部分，1.0.26 再补 15 个）；
- 拿残存的 23 个硬骨头逐个跑：新链路 **20/23 命中**，老链路只有 4/23；
- 剩下的 8 个：3 个是「未知专辑」（有意留空占位，避免抓错图），
  5 个是源站确实没有（美波 / Kawakiwoameku、Machine Gun Kelly / Bright_ The Album、
  Vitamin String Quartet / Merry Go Round of Life、Anne-Sophie Mutter / Vivaldi 四季、
  A Rusty Dream / 未知专辑）。
- 无谓联网没回潮：冷启动全库扫一遍仍只有个位数搜索请求，磁盘缩略图 1397 个。

**其它**：`window.__coverSources` 里多挂了 `kugouAlbum` / `qqSmartbox`，真机上可逐个源单独打点测延迟。

## 1.0.27（2026-11-25）

用户要求：点「顺序播放（列表循环）」之后要先进**随机播放**，再到**单曲循环**。

桌面版 `app.js` 里写死 `const MODE_ORDER = ['list', 'one', 'shuffle']` —— 是 `const`，从外面改不了，
而 `app.js` 又是纯镜像文件（改了下次同步就被覆盖）。所以这一版仍在 `bridge.js` 里做：

1. 重写一份 `mbCycleMode()`，顺序 `list → shuffle → one → list`；进入随机时照旧 `buildShuffleOrder(true)` 立刻洗牌，
   然后 `renderModeBtn()` 换图标、`toast` 提示、`saveConfig()` 存盘、播放列表面板开着就重排。
2. 把它挂到 `window.cycleMode` 上（app.js 的 `cycleMode` 是顶层函数声明，就是全局属性，内部再调 `cycleMode()`
   会解析到这个新函数 → 托盘小窗 / 媒体键那条 `cycle-mode` 路径自动一起变）。
3. 两个按钮 `#btn-mode`（歌单页页脚）和 `#pf-mode`（播放页）在加载时 `addEventListener('click', cycleMode)`
   **把旧函数值抄走了**，所以克隆节点替换 + 重新绑定（`data-mb-mode-bound` 防重复）。

**真机实测**

| 操作 | 结果 |
| --- | --- |
| 连点 4 次页脚按钮（起始 shuffle） | `shuffle → one → list → shuffle → one`，图标/提示同步，进随机时洗牌 1478 首 |
| 播放页 `#pf-mode` | 走同一套顺序（`one → list`） |
| 杀进程重启 | 模式正确恢复（`list` + 「播放模式：列表循环」） |
| 版本角标 | `安卓HD 1.0.27` |

## 1.0.28（2026-11-25）

**① 左上角 logo → 安卓版仓库**

`app.js` 里给 `#logo-home` 绑的是桌面版仓库 `https://github.com/sunmanxu/MusicSMX`（`mb.openExternal`），
安卓版点进去会跑到隔壁仓库。这一版在 `bridge.js` 里克隆 `#logo-home` 换掉那个 handler，
改跳 **`https://github.com/sunmanxu/MusicSMX-Android-HD`**，并用 `nativeCall('openExternal')` 直接拉起系统浏览器
（不走 `mb.openExternal` 的那层"确认跳转"弹窗，点一下就开）。悬停标题改成「打开 GitHub 上的安卓版仓库」。

**② 仓库简介**

`sunmanxu/MusicSMX-Android-HD` 之前确实没写简介。已通过 GitHub API 补上：

- 简介：`MusicSMX 安卓/平板版（Capacitor 壳 + 复用桌面渲染层）：本地音乐播放器，SAF 曲库、通知栏控制、封面与歌词多源自动补全。桌面版见 sunmanxu/MusicSMX`
- Topics：`music-player, android, capacitor, webview, local-music, tablet`

**真机实测**：点 logo → `com.android.browser` 起来，地址栏是 `github.com/sunmanxu/MusicSMX-Android-HD`；
版本角标 `安卓HD 1.0.28`。

## 1.0.29（2026-12-10）

**① 修「第一次导入曲库快扫完就闪退」**

闪退不是玄学，是堆爆了。崩溃栈很干脆：

```
FATAL EXCEPTION: CapacitorPlugins
java.lang.OutOfMemoryError: Failed to allocate a 301989896 byte allocation
  with 100663296 free bytes and 151MB until OOM, growth limit 402653184
  at org.json.JSONStringer.string
  at com.getcapacitor.PluginResult.toString
  at com.getcapacitor.MessageHandler.sendResponseMessage
  at cn.sunmanxu.musicsmx.MusicBridgePlugin.scan(MusicBridgePlugin.java:471)
```

`<堆上限 384MB>`，而 `scan` 最后那一下 `call.resolve(全部曲目)` 要一次性序列化 **288MB** 的字符串。
根子在这里：`trackFrom()` 把 `meta.cover`（内嵌封面的 base64 data URI，单张动辄 200~400KB）
逐首塞进 track 对象，1509 首凑一起就是几百 MB。

为什么偏偏「第一次」才崩：`tag-index.json` 里按「大小 + 修改时间」存了指纹，第二次起命中缓存、
复用条目时 cover 本来就是空的（`tagsFor()` 早有这条注释），所以只有首扫会带图。
也解释了「扫到快完成才崩」——`saveLibraryCache` 已经落盘成功（它是逐首深拷贝，峰值是单首级别），
崩在紧接着的全量序列化那一步。曲库其实存下来了，重启就能看到 1509 首，正是这个原因。

改法：`trackFrom()` 里 **一律不写内嵌封面**，`cover` 恒为 `null`。封面改走 `readThumb({path})`——
原生按需读标签、缩成 96px 存盘再返回，只给可见行用（1.0.22 建的这条链路本来就干这个）。
顺带在 resolve 前加一行日志，把曲库体积打进 logcat，以后再出 OOM 直接看数。

**真机实测**（小米平板 6S Pro / HyperOS）：

- 修复前：1509 首首扫 → `Failed to allocate 301989896 byte` → 闪退（12-10 03:14、13:50 两次，栈完全一致）
- 修复后：全量重扫 1509 首 **1.0 秒**，`scan done: 1509 tracks, payload ~540 KB`，
  JS 侧收到 542KB，堆前后都是 10MB，进程存活
- 带 cover 字段的曲目 **0 首**；列表封面照常显示（走缩略图/联网链路，无退化）
- 版本角标 `安卓HD 1.0.29`（versionCode 30）

**② 装机坑记录（只影响开发机，不影响用户）**

小米平板开着「USB安装」开关，`adb install` 仍报 `INSTALL_FAILED_USER_RESTRICTED: Install canceled by user`。
绕过方式是不走 `adb install`，改用安装会话：

```powershell
adb push app-debug.apk /data/local/tmp/ms.apk
adb shell "pm install-create -r -t -S <字节数>"
adb shell "cat /data/local/tmp/ms.apk | pm install-write -S <字节数> <sessionId> base"
adb shell "pm install-commit <sessionId>"
```

## 1.0.30（2026-12-10）

**① 设置里加「缓存位置」**

桌面版设置里那一行是可编辑的缓存路径输入框，安卓上早就被 `hideAndroidOnlyParts()` 隐藏了（写绝对路径没意义）。
这一版在原位置插一块只读信息卡，内容：

- **封面 / 歌词**：目录路径、占用大小、文件数（`x 张 / y 个歌词`）
- **列表缩略图**：目录路径、占用大小、张数
- 右上角 `合计 xx MB`
- `清空封面歌词` / `清空缩略图` / `全部清空`（都走二次确认，清完 toast 报「释放 xx MB」，面板数字立刻刷新）
- 面板每次打开自动重新统计（`MutationObserver` 盯 `#settings-modal` 的 `hidden`）

原生侧新增三个方法：`cacheInfo()` 返回两份目录的路径/字节数/文件数，`clearCache(what)` 按 `cover|lyrics|thumb|all` 删，
`openCacheDir(which)` 见下面第③条。

**② 缩略图目录从内部缓存搬到 `Android/media/<包名>/thumbs`**

以前缩略图在 `getCacheDir()/thumbs`——**文件管理器看不见，用户点「清理缓存」或系统省空间时会被整批删掉**，
下次进软件全靠重新联网抓。这正是 1.0.22~1.0.25 反复治的问题，根子一直没动。

现在落在 `getExternalMediaDirs()[0]`，即：

```
/storage/emulated/0/Android/media/cn.sunmanxu.musicsmx/thumbs
```

选 `media` 而不是 `data` 的原因：`Android/data` 下的目录连系统「文件」都拒开（见第③条实测报错），
`Android/media` 至少文件管理器能正常进。封面/歌词的默认目录也跟着换成 `Android/media/<包名>/cache`。

老位置的两个缩略图目录（内部 `cache/thumbs`、上一版的 `Android/data/…/files/thumbs`）在首次进目录时一次性搬过来，
跨分区 rename 失败就复制再删，搬完删空目录。

**③ 「打开目录」在 Android 11+ 上做不到，改成「复制路径」**

先说结论：**第三方 App 没法用 intent 把文件管理器定位到 `Android/data` 或 `Android/media` 下的目录**。三条路都试过：

| 方式 | 结果 |
| --- | --- |
| `ACTION_VIEW` + `com.android.externalstorage.documents` 文档 URI | `SecurityException: UID 10365 does not have permission to content://…/primary%3AAndroid%2Fdata%2F…`（`Android/media` 同样报） |
| `ACTION_VIEW` + `file://` + `resource/folder` / `vnd.android.document/directory` / `inode/directory` | `resolveActivity` 全为 null，这台小米平板上没有应用注册处理目录型 intent |
| `ACTION_OPEN_DOCUMENT(_TREE)` + `EXTRA_INITIAL_URI` | 能拉起文件管理器，但 `Android/media` 是受保护目录，界面顶部直接提示「无法使用此文件夹，请选择其他文件夹」，落回存储根 |

所以按钮做成**「复制路径」**：点一下复制到剪贴板，`toast` 提示「文件管理器里进：内部存储 → Android → media → cn.sunmanxu.musicsmx」。
`openCacheDir()` 的原生实现留着（先试 file:// 再退 documents URI），将来系统放开或换机型能用上。

**④ 踩坑：布局被 `.settings-pop .setting-row` 吃掉**

第一版信息卡挂了 `class="setting-row mb-cache-block"`，结果整块被压成横排、路径文本挤成一列宽。
原因：`style.css` 里 `.settings-pop .setting-row { flex-direction: row }` 特异性 (0,2,0)，高于 `.mb-cache-block` 的 (0,1,0)，
`android.css` 后加载也盖不住。改成独立类名 `mb-cache-block`（不带 `setting-row`）后正常。

**真机实测**（小米平板 6S Pro / HyperOS）：

- 目录：`/storage/emulated/0/Android/media/cn.sunmanxu.musicsmx/{cache,thumbs}` ✅
- `cacheInfo()` 数字与真实文件一致（清空前 24 张 / 60057 B）✅
- 点「清空缩略图」→ 二次确认弹窗 → 确认 → `freedBytes` 精确（60057），面板 2 秒内刷成 `0 B · 0 张`、合计 `0 B` ✅
- 清空后滚动列表 6 屏，缩略图重新生成到 157 张 / 454678 B（清空不影响使用）✅
- 「复制路径」→ toast 显示「路径已复制…」，剪贴板写入成功 ✅
- 版本角标 `安卓HD 1.0.30`（versionCode 31）

## 1.0.31（2026-12-10）

两件事：设置页撤掉「逐字点亮」，修掉海报页右上角「原文 / 翻译 / 逐字」三个开关点了没反应。

### 一、设置页去掉「逐字点亮」

安卓这边海报页右上角已经有一个「逐字」按钮，当场切换更直观；设置页那个复选框是同一份
`settings.wordLyrics`，留着只会让人以为它才是总闸。

改法在 `bridge.js` 的 `adaptAndroidUI()`，把 `set-word-lyrics` 加进已有的隐藏列表：

```js
['set-close-tray', 'set-autostart', 'set-word-lyrics'].forEach(function (id) {
  const input = document.getElementById(id);
  if (input) hideEl(input.closest('label') || input.parentElement);
});
```

**只隐藏整行 label，input 节点必须留在 DOM 里。** `app.js` 的 `openSettings()` 第 8066 行、
`btn-save-settings` 第 8118 行都是直接读 `$('set-word-lyrics').checked`，节点删掉就抛
`null.checked`，整个设置面板连打开都会失败。留着 input 还有个好处：打开设置时它会被
`wordLyricsOn()` 镜像成当前值，点「保存设置」写回的仍是用户在海报页选的那个状态，不会把逐字关掉。

### 二、海报页三个开关点不动（真机复现 + 根因）

现象：按钮看得见、位置也对，点上去毫无反应，翻译列不出现、逐字不亮。

用 CDP 在真机（横屏 1219×813）量出来的证据：

```
.pf-top            rect  [0, 34, 1219, 58]   z-index 3  pointer-events auto
.pf-lyrics-toolbar rect  [508, 51, 536, 40]  z-index 3
翻译按钮 rect       [746, 57, 48, 28]  →  elementFromPoint(770, 71) = DIV.pf-top   ← 不是按钮
```

两条既有规则撞在一起：

1. `android.css` §9 的 `#player-full.idle .pf-top { pointer-events: auto !important }`。
   它本来是给触屏补 hover 用的（桌面版顶栏是「鼠标移入才出现」，平板没 hover 会一直半透明），
   但它作用在**整条 `.pf-top`** 上 —— 那是个 1219×58 的透明空壳容器，里面只有一个返回键。
2. §28.2 用 `margin-top: -80px` 把 `.pf-lyrics-toolbar` 抬到 `y≈51`（原来为了「按钮更靠上」），
   正好钻进这条空壳的 34~92 区间里，于是点击全被空壳接走，`app.js` 的 click 处理器根本收不到事件。

修法（`android.css` §29，追加在末尾）：

```css
/* 容器整条不吃点击，只让子元素（返回键）吃 */
#player-full .pf-top,
#player-full.idle .pf-top,
#player-full.pf-immo .pf-top,
#player-full.pf-immo.idle .pf-top { pointer-events: none !important; }

#player-full .pf-top > *,
#player-full.idle .pf-top > *,
#player-full.pf-immo .pf-top > *,
#player-full.pf-immo.idle .pf-top > * { pointer-events: auto !important; }

/* 兜一层：同 z-index 时工具栏是空壳的下层 */
#player-full .pf-lyrics-toolbar { position: relative; z-index: 4; }
```

视觉位置一点没动（还是靠顶），只改了谁接点击。**别再往 `.pf-top` 上加 `pointer-events: auto`**，
一旦加上这三个按钮立刻失效。

### 真机实测（小米平板 6S Pro / HyperOS，1.0.31 / versionCode 32）

- 设置面板：`逐字点亮` 整行 `display:none`，`#set-word-lyrics` 节点仍在（`checked` 正常镜像），面板其余项不受影响 ✅
- 横屏 1219×813：`.pf-top` 的 `pointer-events` 变 `none`，三个按钮 `elementFromPoint` 全部命中自己 ✅
- 真 tap「翻译」：`pf.lyricModes` `["orig"] ↔ ["orig","trans"]` 互切，按钮 active 同步，双列渲染 ✅
- 真 tap「逐字」：`S.settings.wordLyrics` 翻成 `true`、按钮 `.on`，连点三次逐次翻转、toast 与状态一致 ✅
- 逐字 DOM 确认在跑：当前行 `span.pf-word` 的 `--p` 依次 `1.000 / 1.000 / 0.140 / 0.000`（已唱→正在唱→未唱）✅
- 沉浸态（`pf-immo`）：工具栏按设计隐藏（rect 全 0），无遮挡问题 ✅
- 竖屏 813×1219：两个开关同样命中自己 ✅
- 版本角标 `安卓HD 1.0.31`，`mb.version = '1.0.31-android'`

## 1.0.32（2026-12-10）

全量按钮交互复检，顺手抓到一个真 bug。

### 真 bug：「歌词提前 + / 延后 −」点了完全没反应

现象：播放页右侧竖向轨道那两个按钮点下去，数值永远停在 `0.0s`，歌词时间也不动。

根因是**同名函数互相覆盖**。`app.js` 里有两个 `setLyricOffset`：

| 行号 | 签名 | 用途 |
|---|---|---|
| 7873 | `setLyricOffset(v)` | 歌词同步偏移，单位**秒**，被「提前 / 延后」按钮调用 |
| 12252 | `setLyricOffset(px, skipSave)` | 任务栏歌词的**像素**偏移，被 `#dlm-offset` 滑块调用 |

函数声明会提升，**后出现的那个把前面的整个顶掉**。于是点「提前」实际执行的是像素版：
把秒数 0.1 当成 px 写进 `S.settings.lyricTaskbarOffset`，而 `.lo-val` 读的是秒级那条
`lyricOffset`，永远是 0 → 表现为「按了没反应」。

修法：把像素版改名，调用点一起改（秒级那个保持原名，避免动 7914 / 7926 两个调用点）：

```js
// app.js:12252
function setTaskbarLyricOffset(px, skipSave) { ... }
// app.js:12507
$('dlm-offset').addEventListener('input', (e) => setTaskbarLyricOffset(Number(e.target.value)));
```

顺手用「顶格 `function` 名重复」扫了一遍整个 `app.js`：376 个顶层函数现在无重名，
顶层 `let/const` 也无重名（`appendPage` 有两处，但都是函数内局部作用域，互不干扰）。
桌面仓库 `src/renderer/app.js` 里 `setLyricOffset` 只有一处，说明这个重名是安卓镜像
移植时带进来的，不是上游问题。

### 自检脚本修正（`test/cdp-steps.js`）

原来这套 34 步自检有 9 步「假失败」，全是判据过时，不是功能坏了：

| 步骤 | 原判据问题 | 改法 |
|---|---|---|
| 收藏按钮 | 还在点 `#btn-fav`（安卓早已换成 `#mb-fav`） | 改 `mb-fav` |
| 封面 → 打开播放页 | 还在点 `#btn-cover-mini`（安卓入口是页脚 `#cover`） | 改 `cover` |
| 播放键 → 开始播放 | 断言 `playing===true`，但进测试时歌本来就在播 | 改成「前后状态必须不同」 |
| 搜索清空 | `b.trackCount === a.trackCount`，实际前后本来就不等 | 改成 `keyword===''` 且条数变多 |
| 翻译 / 原文 | 读 `S.lyricsMode`（那是列表歌词面板的），播放页改的是 `pf.lyricModes` | 改读 `pf.lyricModes` |
| 歌词提前 / 延后 | `querySelector('[data-lo="1"]')` 取到的是**歌词面板**里那份（安卓 `display:none`） | 锁定 `.lyric-offset.vertical [data-lo="1"]` |
| 行距滑块 | 固定写 `1.6`，上一次跑完已经是 1.6，值不变 | 按当前值取反（1.5 ↔ 1.9） |

现在 `node test/cdp.js --run` **34/34 全 PASS**，只剩一个 `favicon.ico 404`（Electron 时代残留，无影响）。

判定逻辑也补了两处「设计如此不算失败」：本首没有翻译时点「翻译」只 toast 不报错；
只剩「原文」一列时点原文会被拦下并 toast「至少保留一种歌词显示」。

### 全量遮挡扫描结论

新写了三个探针脚本，用 `cursor:pointer` 当「可点元素」判据（比只查 `button` 标签全得多）：

- `test/probe-hit-all.js` —— 当前屏幕上所有可点元素做 `elementFromPoint`，命中不是自己就报遮挡
- `test/probe-panels.js` —— 逐个打开浮层（排序 / 设置 / 队列抽屉 / 歌词面板）后分别扫
- `test/probe-menus.js` —— 二级子菜单、右键菜单、工具菜单的位置是否掉出视口

实测（横屏 1219×813，1.0.32）：

- 主界面：可点元素 60 个，**0 个被遮挡**（另有十几个 `track-row` 报「中心在视口外」，那是滚动出屏的行，正常）
- 排序菜单 9/9、设置面板 9/9、队列抽屉 14/14，内部按钮全部命中自己，面板 rect 全在视口内
- 二级子菜单 `import-history-submenu` rect `[665,347,220,126]` 在屏内 ✅
- 列表行右键菜单 20 项正常弹出，rect `[288,52,253,439]` 在屏内 ✅
- 播放页：内部按钮全部命中自己（1.0.31 修完 `pf-top` 之后）

**关于浮层能不能拖动**：全都不行，这是设计现状 —— 所有浮层都是 `position: fixed` 写死位置
（设置面板居中、排序/工具菜单挂在按钮下方、队列抽屉贴右边、右键菜单跟鼠标点），
没有任何一个绑了拖动逻辑。真机用 `adb shell input swipe` 在队列抽屉标题上拖 300px，
rect 前后完全一致（`[889,72,330,653]` 纹丝不动）。要做拖动得新写，见下。

### 真机实测（小米平板 6S Pro / HyperOS，1.0.32 / versionCode 33）

- `node test/cdp.js --run`：**34 PASS / 0 FAIL** ✅
- 「歌词提前 +」：`lyricOffset` 0 → 0.1，`.lo-val` 显示 `0.1s`；「延后 −」回到 0.0s ✅
- 测试跑完已把用户设置还原（排序 `addedTime/-1`、行距 `1.0`、逐字 `true`、歌词偏移归零）✅
- 版本角标 `安卓HD 1.0.32`，`mb.version = '1.0.32-android'`


## 1.0.33

**需求（用户原话）**：「只需要出来弹窗能拖动就行 关闭弹窗重新点开之后 位置还是保持跟之前一样
而不是拖动后的位置」。也就是 **只做「本次打开期间可以挪」，明确要求不记忆拖动后的位置**，
一关就归位。所以这版没有任何位置持久化，纯运行时位移。

### 改法

全部写在 `www/native/bridge.js`，`app.js` 一行没动。新增 `installPanelDrag()` /
`makePanelDraggable()` / `handleAt()` / `startDrag()` / `moveDrag()` / `endDrag()`，
在 `boot()` 末尾调用并按 `[400,1200,2600,4500]` 多次重试（面板是动态建的）。

- **位移用独立的 CSS 属性 `translate`**，不用 `transform`。`.queue-panel` 的滑入动画靠
  `transform: translateX(100% → 0)`、`.modal-box` 的入场也吃 `transform`，混用会把动画顶掉；
  `translate` 是另一个属性，可以和动画叠加。
- **拖动柄只绑标题栏**：`#settings-modal→.settings-pop-head`、`#queue-panel→.queue-head`、
  `#theme-popover→.theme-popover-head`、`#desktop-lyric-menu→.dlm-head`、
  `#mb-mix .mb-mix-card→.mb-mix-head`、`.modal-box→.modal-head`。没有标题栏的小卡片
  （如 `.confirm-box`）退回整卡作手柄。标题栏里的 `button / input / a / [data-close]` 一律放行，
  点关闭按钮、点输入框都不受影响。
- **复位靠 MutationObserver 盯 `hidden` / `class`**：面板一关就把 `translate` 清空，
  下次打开自然回到原位。`#mb-mix` 和 `.modal-box` 的 `hidden` 挂在父级，所以看父级（`watchClosest`）。
- **视口夹取**：面板至少要留 80×60 露在屏内，拖不出屏幕；`min > max`（面板比屏还大）时取中值。

### 两个真坑（都是「代码看着对、真机就是不动」）

**坑一：`touch-action` 不是继承属性。** 一开始只在标题栏容器上设 `touch-action:none`，
手指按在标题栏那行文字（里面的 `<span>`）上时，浏览器按 span 的 `auto` 判定手势，
一拖就发 `pointercancel`，拖动只走一两帧。改成给整棵子树设
（`.mb-drag-handle, .mb-drag-handle * { touch-action: none }`）。真机查证：
`getComputedStyle(head span).touchAction === 'none'` 才生效。

**坑二（更隐蔽）：软键盘弹起时，`clientY` 会整体偏移一个 `visualViewport.offsetTop`。**
新建歌单弹窗里有输入框且会自动聚焦，键盘弹起后实测
`visualViewport = { offsetTop: 192, height: 437 }`；此时把手指按在屏幕 y=332 的标题栏上，
事件报出来的却是 **`clientY = 525`（正好 +192）**，但 **`screenY` 仍然是 332**。
拿 `clientX/clientY` 做命中判断，手指明明压在标题栏上，`elementFromPoint` 命中的却是
卡片外面的 `.modal-mask`，`pointerdown` 的 target 也是 mask —— 拖动永远起不来。
所以这版改成：**命中与位移一律走 `screenX/screenY`**，
命中用 `document.elementFromPoint(screenX, screenY)`（命中测试用 CSS 坐标，不受这个偏移影响），
位移用屏幕坐标差值（恒定偏移在差值里天然抵消）。
另外在 `touchstart` 捕获阶段拦一次 `preventDefault()`：手指压在遮罩上时
遮罩的 `touch-action` 是 `auto`，不拦住的话浏览器会把手势判成滚动，紧跟着发 `pointercancel`。

> 顺带发现、**未在本版修**：键盘弹起 + 这个 192px 偏移，会让弹窗里的按钮点击整体偏下约 192px。
> 实测点「×」关（`css 858,332`）实际命中 `modal-mask`（因为遮罩整片都归它，视觉上照样关掉，
> 所以一直没被发现）；点「确定」一类按钮则会打空。这条和拖动无关，单独处理。

### 真机实测（小米平板 6S Pro / HyperOS，1219×813 横屏，全部是 `adb shell input swipe` 真触摸）

| 面板 | 打开原位 | 拖动后 | 关闭 | 重开 |
| --- | --- | --- | --- | --- |
| 设置面板 | `[434,88]` | `[315,159]`（translate `-119px 71.4px`） | translate 清空 | 回 `[434,88]` ✅ |
| 队列抽屉 | `[889,72]` | `[722,172]`（translate `-167.4px 99.6px`） | translate 清空 | 回 `[889,72]` ✅ |
| 新建歌单弹窗（**键盘弹着**） | `[330,304]` | `[178,403]`（translate `-152px 99.5px`） | translate 清空 | 回 `[330,304]` ✅ |

`node test/cdp.js --run`：**34 PASS / 0 FAIL**。测试跑完已把用户设置还原
（排序 `addedTime/-1`、行距 `1.0`、逐字 `true`、歌词偏移归零）。

### 试过但没用的

- `adb install` 直装 → `INSTALL_FAILED_USER_RESTRICTED`（HyperOS 限制，必须走 `pm install-create/write/commit` 会话式）。
- 只在标题栏容器上设 `touch-action` → 点在标题文字上仍然 `pointercancel`（见坑一）。
- 用 `clientX/clientY` 做命中 → 键盘弹起时整体错位到遮罩上（见坑二）。
- `adb shell input swipe` 起点坐标按 `rect 中心 × dpr` 算是准的，但**必须**配合坑二的结论：
  键盘弹起时 `screenY`（= 物理 / 2.5）才是手指真实位置，`clientY` 不是。

## 1.0.34

这一版三件事：① 海报页大封面改成后台自动缓存，不再「点开才联网抓」；
② 工具菜单只留一项，删掉安卓上用不上的四个批处理功能；
③ 那一项的名字改短改直白。

### 一、海报封面自动预缓存

**原来的问题**：每切一首歌，全屏海报的大封面都是**当场**去联网抓
（`updatePlayerFull` → `fetchAndApplyCover` → `mb.fetchCover` → `online.js` 多源搜索），
网络慢就先白一片、或者只剩一个兜底音符；网络断就直接没图。

**现在**：`bridge.js` 新增 `WARM` 后台任务（`warmStart` / `warmStep` / `warmStop` / `warmUpdateUI`），
启动 12 秒后（等曲库扫完、缩略图泵跑顺）开始，按曲库顺序把**还没有本地封面文件**的歌
逐个抓下来，`mb.saveCover` 存成 `<歌手 - 歌名>.jpg` —— 跟桌面版同一套命名规则，
**原图字节直存、不做任何压缩**。存完 `saveCover` 会把 key 登记进 `S.localCoverFiles`，
之后切歌命中 `fetchAndApplyCover` 的本地分支，`readCoverFile` 读文件即出图。

节流与自我保护：

- 一次只跑一首：播放中 700ms 间隔、暂停时 260ms，不跟正在播的那首抢带宽；
- 失败的在本次进程内拉黑（`WARM.failSet`），死链不会无限重试，下次启动再试一遍；
- **不写 `S.coverCache`**（内存 Map）：1500 首的 base64 常驻会直接把 WebView 顶爆，
  只落盘，用时再读；
- 关掉开关立刻停（`warmStep` 每次开头都查 `warmEnabled()`）。

设置 →「缓存位置」里多一行**海报封面预缓存**：`缓存中 · 剩 N 首` / `已暂停 · 剩 N 首` /
`已全部缓存` / `已关闭`，右侧按钮在「暂停 / 开启」之间切，状态存 `S.settings.autoWarmCover`
（默认开）。

**实测（小米平板 6S Pro，曲库 1534 首、已有 62 张本地封面）**：

- 启动 12s 后自动开始，`total` 1437（= 1534 − 62 − 占位/缺文件）
- 25 秒内 `done` 3 → 15，`S.localCoverFiles` 62 → 80，`S.coverCache` 仍是 1（内存没涨）✅
- 挑一首刚缓存好的歌 `playAt(idx)` 后 **350ms**，`#pf-cover` 里已经是 `naturalWidth = 800`
  的本地 jpg（以前这条路径要等联网，通常 1~3 秒）✅
- 暂停 → `running:false`、进度文案变「已暂停」、`S.settings.autoWarmCover=false` 落盘；
  点开启 → 重新排队列、`running:true` ✅
- 整库跑完的估算：1437 首 × 平均 ~2s ≈ 45~50 分钟（Wi-Fi 下，封面总量约 100~150 MB）

### 二、工具菜单只留一项

删掉（`index.html` 里直接删节点，不是隐藏）：

| 删掉的功能 | 安卓上为什么不要 |
| --- | --- |
| 批量转格式 | 靠桌面版 ffmpeg，安卓侧没有二进制，点了也是空转 |
| 导出缺失歌曲名单 | 导出到 SAF 目录要额外授权，手机上没人看 txt |
| 检查重复歌曲 | 全库逐字节比对，1500 首要跑很久还容易 OOM |
| 音乐库合并 | 两个文件夹选优合并，本质是桌面批处理，手机上纯找罪受 |

`app.js` 里这些函数和对应弹窗 DOM 都还在（删函数要牵连上千行），只是**没有入口了**。

改名：这一项是 1.0.23 就合并好的「自动修复 + 缓存封面歌词」，原名字太长、
说明也绕。现在叫 **「修复并缓存」**，说明是「先联网改正歌曲信息，再把封面和歌词存到本地」。
（改名点在 `installToolboxMerge()` 里，不是 `index.html` —— 1.0.23 那段会把菜单重写一遍。）

### 三、被删功能的安卓替代品（推荐给用户）

- **转格式**：Convertit（The Byte Array）—— 全离线、无联网权限、无限批量，
  FLAC / WAV / M4A / AAC / OGG / OPUS / WMA → MP3 都能干，Pro 一次性买断才有无损输出。
- **打标签 / 修信息**：AutomaTag（商店名 Automatic Tag Editor）—— 多库并行匹配、
  音频指纹识别（连 `track01.mp3` 都能认）、批量勾选应用、封面最高 1200×1200。
  和本 App 的「修复并缓存」互补：那边改的是**文件里的标签**，这边改的是**曲库条目**。
- **查重**：SD Maid 2/SE 的 Deduplicator —— 内容校验和（逐字节）+ 媒体指纹（听感相似），
  能扫到 `Android/media`，扫描免费、删除要升级。
- **库合并 / 搬文件**：Material Files（开源）或 Solid Explorer，配批量选中移动。

### 真机实测

- `node test/cdp.js --run`：**34 PASS / 0 FAIL**（跑之前先把手动关掉预热，免得抢时序）✅
- 工具菜单只剩 `[{"a":"auto-fix","t":"修复并缓存"}]` ✅
- 测试跑完已把用户设置还原（排序 `addedTime/-1`、行距 `1.0`、逐字 `true`、歌词偏移归零、
  预热开关恢复开启）
- 版本角标 `安卓HD 1.0.34`，`mb.version = '1.0.34-android'`，versionCode 35

## 1.0.35

这一版两件事：① 把 1.0.6 下线的**均衡器**接回来（这次真的能用了）；
② 海报页按用户口径做**沉浸模式**：静置 5 秒淡出操作层、单击任意处唤回。

### 一、均衡器为什么以前一开就没声，这次怎么修好的

1.0.6 直接把 `btn-eq` / `pf-eq` 两个入口 `display:none`，还写了 `guardEqSilence()` 强制关 EQ，
根因是**跨源 + CORS-taint 静音**：

- 本地音频走 `http://127.0.0.1:<随机端口>/a/<base64url(路径)>?k=<token>`（`MediaServer.java`，支持 Range）；
- 页面本身在 `http://localhost`（Capacitor）—— 属于**跨源**；
- `<audio>` 一旦被 `createMediaElementSource` 接进 Web Audio，跨源且没带 CORS 头的媒体会变成
  **tainted**，Chromium 的处理是把 MediaElementSource 的输出**直接静音**（不是报错，监听器照样跑）。
  实测证据：启用后 `eq.ctx.state='running'`，但在链尾挂 analyser 量到 `peak:0, rms:0`。

这一版从两头补：

1. **服务端**（`MediaServer.java`）：HEAD / GET / `respond()` 三处响应都加 `Access-Control-Allow-Origin: *`
   和 `Access-Control-Expose-Headers: Content-Range, Content-Length, Accept-Ranges`；
   token 校验通过后补一个 `OPTIONS` 预检分支（204 + Allow-Methods / Allow-Headers / Max-Age）。
2. **客户端**（`bridge.js` 的 `installAudioCors()`）：用 `Object.defineProperty` 盖掉 `<audio>` 实例的
   `src` setter，**在真正赋值之前**按地址给 `crossOrigin` 打标：本地流 → `anonymous`，外链 → `null`
   （网络电台不一定回 CORS 头，乱加反而放不出来）。

**踩到的坑（值得记）**：`bridge.js` 早就在 `HTMLMediaElement.prototype` 上重写过 `src`，
职责是把 `file:///` 换成 `127.0.0.1` 的播放地址。所以实例 setter 里拿到的其实是**转换前**的
`file:///` 路径，只按 `^https?://127.0.0.1` 判断会永远不命中 —— 表现是 `crossOrigin` 一直是 `null`、
EQ 照样静音。改成两种形式都认（`file:///` 开头或本机回环）之后就对了。

入口：工具菜单新增一项 **「均衡器」**，说明「十段频响 + 预设音效，调完即时生效并记住」；
点它走的是 app.js 的 `openEqModal()`，**不能裸调 `showModal('eq-modal')`** —— 少了
`buildEqBandsUI / ensureEqCtx / syncEqUI / drawEqCurve` 四步，面板打开就是一片空白
（滑条全停 0.0、曲线 canvas 一个像素都没画、预设下拉显示 HTML 默认项）。这个也真机踩过。

`guardEqSilence()` 改成不再强制关 EQ，只留「ctx 被系统挂起时首次触摸 resume」的兜底。

**实测（小米平板 6S Pro，Adele《Send My Love》，音量 0.26）**：

| 状态 | 观测 |
| --- | --- |
| 播放中 | `audio.crossOrigin = "anonymous"`、`readyState 4`、`paused false` ✅ |
| 启用 EQ | `eq.on/chainOn = true`、`ctx.state = "running"` ✅ |
| 链尾 analyser | `peak 0.242`、`rms 0.0134` —— **有真实音频输出**（1.0.6 时这里是 0）✅ |
| 面板渲染 | canvas `1653×450`、非透明像素 48 592 个、预设下拉与 `eq.preset` 一致 ✅ |
| 预设 flat → bass | `gains [6,5,4,2,0,0,0,0,0,0]`；25~90Hz 平均能量 186.5 → 209.6、700~1500Hz 100.6 → 117.1 ✅ |

（预设那一行中频也涨了 16.5，是因为这段是人声+鼓的段落，8 次采样的自然波动就有这么大；
方向对得上「低频抬得更多」，但别当精确频响曲线看。）

### 二、海报页沉浸模式：5 秒淡出、单击唤回

`app.js` 的 `PF_IDLE_MS` 从 3200 改成 **5000**，进页面（`openPlayerFull`）就先 `pfWake()` 计时，
静置 5 秒 `pfSleep()` 给 `#player-full` 加 `idle`、给 `body` 加 `pf-idle`；
`#player-full` 上监听 `mousemove / mousedown / wheel / touchstart`，触屏上**单点任意区域**即
`pfWake()` 并重设计时。视觉过渡靠原有的 `transition: opacity .45s, transform .45s`，所以是渐变进出。

**真正的拦路虎不在 app.js，在 `android.css` 第 8 节**：1.0.6 时代为了让「手一停按钮就消失」
的抱怨消停，那里写了一条

```css
#player-full.idle .pf-top,
#player-full.idle .pf-bottom,
#player-full.idle .pf-spacing-panel,
#player-full.idle .pf-lyrics-toolbar { opacity: 1 !important; ... }
```

`!important` 一刀把泳浸压死了 —— class 加得再对，computed opacity 也是 1。这版反过来用它：
idle 时显式写 `opacity: 0 !important` / `pointer-events: none !important`（歌词工具栏再补
`visibility: hidden`），因为桌面版 `style.css` 里的同名规则**没有** `!important`，必须在这里压。

另外补一段收口（第 30 节）：§29 曾给 `.pf-top > *` 留了 `pointer-events: auto`（怕返回键点不到），
沉浸态下不收回来的话「第一下点击」会打到看不见的播放键上。现在 idle 时子元素也 `none`，
整页只剩「点哪里都是唤醒」一种行为。

**实测**：进页面 0.8s `class="player-full playing"`、top/bottom/toolbar opacity 全 1；
8s 后 `class="player-full playing idle"`、三者 opacity 全 0（截图只剩封面 + 标题 + 双列歌词）✅；
`adb input tap 600 1600`（屏幕中部空白）→ 0.9s 内 idle 移除、三者 opacity 回 1、
`paused:false` 且 `currentTime` 继续走（**没有误触暂停**）✅；再静置 6s 又回到 idle ✅。

### 三、静置沉浸直接复用左下角那颗全屏按钮（不再另做一套）

用户补充要求：5 秒无操作后的效果要和左下角那颗全屏键**一模一样**——海报放大、歌词范围增加、
连系统状态栏一起收起。所以没再写一套 CSS，而是让 `pfSleep()` 直接调 bridge 暴露的
`window.__mbImmersive.enter()`，走的就是 `setImmersive()` 那条老路：

- `#player-full` 加 `pf-immo` → `android.css` 里原有的那股规则接管：顶栏/歌名/进度/播放控制/
  右侧栏/歌词工具栏全部 `display:none`，`pf-body` 铺满，封面 `clamp(260px,58vh,640px)`，
  歌词区 `height: clamp(320px,86vh,1100px)`、字号同步放大；
- 同时 `nativeCall('setImmersiveBars', { on: true })` 把系统状态栏也收起来（跟手点按钮完全同一条原生调用）。

**归属问题**（不处理就会互相打架）：加了个 `immoAuto` 标记区分「这次全屏是谁开的」——
自动开的，一碰屏幕就跟着 `pfWake()` 一起收回；用户自己点按钮开的，静置计时到了也照样留着，
唤醒只把 `idle` 摘掉。实测：手动开全屏 → 静置 7s → 点屏幕，class 从
`player-full playing pf-immo idle` 变回 `player-full playing pf-immo`（全屏还在）✅。

顺带补了两处 CSS：`#player-full.pf-immo .pf-bottom`（含 `.idle` 分支）强制
`opacity: 1 / pointer-events: auto`——否则沉浸态一静置，`.pf-bottom` 整棵子树被
`opacity: 0` 带走，那颗"退出全屏"的小按钮也跟着看不见，手动全屏的人会找不到出口。

**实测（小米平板 6S Pro 横屏 1219×813）**：

| 步骤 | 观测 |
| --- | --- |
| 进页面 0.9s | `class="player-full"`，封面列宽 **386px** |
| 静置 7s | `class="player-full playing idle pf-immo"`，封面列 **471px**、歌词区高 **699px**、`.pf-center` `display:none`、**截图里系统状态栏已消失** ✅ |
| 播放中静置 | `t` 从 3 走到 10，`paused:false` 全程不停 ✅ |
| 单点空白 | 0.9s 内回到 `class="player-full playing"`，`paused:false`、`t` 继续 +1（**没有误触暂停**）✅ |
| 手动按钮 | 开→关都正常（进沉浸后按钮从 `[134,1925]` 挪到 `[103,1961]`，这是原有布局，不是这版改的） |

### 三之二、把「切换生硬」和「那颗按钮」一起收拾掉（第二版）

用户看完第一版的反馈两条：**切换太生硬**；**沉浸态里那颗全屏按钮可以藏掉，随便一点就能退**。

**生硬的原因**：`pf-immo` 那套样式是用 `display: none` 一刀切的，而 `display` 不可过渡 ——
按下的瞬间顶栏/底栏/播放控制"啪"地消失、封面一步从 293px 跳到 486px。

**改法**（`android.css` §28.4 + 新增 §28.6）：

- 顶栏/底栏从 `display:none` 换成 `position: absolute; left/right: 0; top/bottom: 0`
  ＋ `opacity: 0`。脱离文档流之后占位效果和 `display:none` 一样（封面照样能撑满），
  但透明度可以 0.36s 渐变；
- 歌名 `.pf-meta` 和歌词头部行 `.pf-lyric-head-row` 淡出后收成 `max-height: 0`，
  不然它们透明了还占着 60px，封面居中会偏；
- 给 `.pf-cover-ring`（宽高）、`.pf-lyrics-wrap`（高）、`.pf-lyric-line`（字号）
  各加 `transition: … 0.42s cubic-bezier(.22,.61,.36,1)`，进出都是"慢慢撑开/收拢"。

**实测采样**（50ms 一帧，进沉浸）：

| 时刻 | 封面宽 | 歌词区高 | 顶栏 opacity |
| --- | --- | --- | --- |
| 起始 | 293 | 536 | 1 |
| +50ms | 312 | 545 | 0.99 |
| +150ms | 419 | 640 | 0.44 |
| +250ms | 466 | 682 | 0.10 |
| +400ms | 486 | 699 | 0 |

退出反向同样连续：486 → 471 → 442 → 375 → 338 → 318 → 304 → 297 → 294 → 293，
顶栏 opacity 0 → 0.05 → 0.42 → 0.71 → 0.85 → 0.95 → 1 ✅

**按钮与退出口径**：用户要「随便一点就退出」，所以干脆不再区分全屏是谁开的 ——

- 沉浸态下 `.pf-bottom`（含那颗 `#mb-pf-fs`）连同 `.pf-side-left` 一起
  `opacity: 0 / visibility: hidden / pointer-events: none`，截图里左下角干净了；
- `window.__mbImmersive.leave()` 改成**无条件退出**（上一版还留着 `immoAuto` 区分自动/手动，
  这一版删掉）：`pfWake()` 一跑就把 `pf-immo` 摘掉；
- 副作用是手点按钮进的全屏，点一下屏幕也会退出 —— 这正是用户要的口径，
  实测 `player-full pf-immo idle` → 点一下 → `player-full` ✅。

34 步自检仍然 **34 PASS / 0 FAIL**。

### 三之三、CSS 过渡也不行，换 View Transition 位图补间（第三版）

第二版采样曲线明明是连续的、opacity 也在渐变，用户依旧回「**很生硬**」。
查下来 CSS `transition` 治不了根：封面的 `width/height`、歌词区的 `height` 都是**布局属性**，
每帧都要重排 ＋ 歌词整段重新折行（双列、几百字），掉帧表现出来就是"卡着跳过去"。
渐变的是数值，不是画面。

方案改成 **View Transition API**（Chromium 把改动前后各拍一张位图，只对快照做
transform/opacity 补间，中间不重排）。前提核对过：本机 WebView 是 **Chrome/158**，
`typeof document.startViewTransition === 'function'`、
`CSS.supports('view-transition-name','pf-cover')` 均为 true。

**改动**：

- `android.css` §28.6 把封面宽高、歌词高度、字号的 `transition` **删掉**（留着会和 VT 抢，
  出现"位图补间叠着布局补间"的双重跳），只保留 opacity / visibility / max-height / margin 这些
  不引起重排的过渡；
- 新增 §28.7：给 `#player-full .pf-cover-ring` 打 `view-transition-name: pf-cover`、
  `.pf-lyrics-wrap` 打 `pf-lyrics`；`::view-transition-group(...)` 0.52s
  `cubic-bezier(.32,.72,0,1)`，root 交叉淡入 0.34s；
  `@supports not (view-transition-name: none)` 里再兜回第二版的 CSS 过渡，老 WebView 不至于零动画；
- `bridge.js` 的 `setImmersive()` 拆出内部 `apply`：`#player-full` 可见且浏览器支持 VT 时走
  `document.startViewTransition(apply)`，否则直接 `apply()`。系统状态栏的
  `nativeCall('setImmersiveBars')` 留在 `apply` 里 —— 它发生在快照**之下**，动画结束时新页面
  已经是满屏状态，状态栏这一跳被交叉淡入盖住，不会在动画中途把视口顶一下。

**踩的坑：默认共享元素会"发灰消失"。** 第一版录帧（`Page.startScreencast`，给
`test/cdp.js` 加了 `--cast` 模式）抓到中间帧封面几乎看不见、整屏泛灰 —— Chrome 默认给共享元素做
"old 淡出 ＋ new 淡入"，两块半透明图叠在黑底上就成了鬼影。修法是关掉这两条默认动画，
几何补间只交给 group 一层：

```css
::view-transition-old(pf-cover), ::view-transition-new(pf-cover),
::view-transition-old(pf-lyrics), ::view-transition-new(pf-lyrics) { animation: none; }
::view-transition-old(pf-cover), ::view-transition-old(pf-lyrics) { opacity: 0; }
::view-transition-new(pf-cover), ::view-transition-new(pf-lyrics) { opacity: 1; }
```

**录帧复核**（`node test\cdp.js --cast 1600 'pfSleep()'`，47 帧，横屏 800×506 缩略）：

| 帧 | 画面 |
| --- | --- |
| f06 | 普通态：封面 293、顶栏三个歌词开关、歌名、进度、控制条、左下角全屏按钮俱全 |
| f12 | **中段**：封面长到约 310，歌名半透明淡出，底栏/播放键淡掉，顶栏仍在 |
| f16 | **后段**：封面接近满高、状态栏已消失、歌名和底栏没了、双列歌词撑开 |
| f30 | 稳定沉浸态：干净，无鬼影无发灰 |

`probe-vt.js` 侧同时确认两块共享元素的 `::view-transition-group` 动画真的跑起来了
（`pf-cover@520ms` / `pf-lyrics@520ms` / root `@340ms`，进出各触发一次）。
退出方向同样连续，没有"缩回去的时候抖一下"。

34 步自检 **34 PASS / 0 FAIL**（VT 快照期页面不可交互，但自检步骤间隔 ≥500ms，未受影响）。

### 三之四、点一下就闪 + 五秒又放大（第四版）

装到平板上用户立刻回了两条：**每次点沉浸按钮海报会闪一下**；**五秒后还会二次沉浸（又放大一次）**。
两条各有各的原因。

**「二次放大」是桌面版一条遗留样式叠出来的。** `www/style.css:3252` 有
`#player-full.idle .pf-cover-ring { transform: scale(1.03) }` —— 电脑上是"静置后封面轻轻收一点"
的装饰。可安卓这边静置 5 秒已经等于切进沉浸了，于是封面先按 `pf-immo` 长到 **471**，
5 秒后 `idle` 又套一层 1.03，变成 **486**。实测时序（tap 之后逐秒采样）：

| 时刻 | class | 封面宽 |
| --- | --- | --- |
| +0.4s | `pf-immo` | 471 |
| +2.1s | `pf-immo idle` | 485 |
| +3.0s 起 | `pf-immo idle` | 486 |

修法两条：

- `android.css` §31 新增 `#player-full.pf-immo.idle .pf-cover-ring { transform: none }`，
  沉浸态下关掉那层呼吸缩放；
- 顺手把 `pf-immo` 的尺寸从 `vh` 换成 **`svh`**（`clamp(260px,58svh,640px)` 等，竖屏那条也一样）。
  `vh` 会跟着系统状态栏收放变化（813 → 837 → 819），封面进沉浸后还会再长一截；
  `svh` 取最保守那一档，状态栏在不在都是同一个数，进入过程尺寸恒定。

**「闪一下」有两层原因，都是 View Transition 自己的毛病。**

1. **root 整页缩放。** 状态栏收起后视口高度变了，root 快照前后尺寸不同，Chrome 默认会拿整页位图
   按新尺寸做缩放补间 —— 屏幕上是"整页猛一下放大再复位"。改成 `::view-transition-group(root)
   { animation: none }`，root 只做淡入淡出，几何补间一概不做；
2. **封面整块空了 40ms。** 给封面打了 `view-transition-name` 之后，它会被 VT 从旧画面里**提走**、
   换成独立快照层，而快照层要晚一两帧才上屏。真机逐帧录屏（`--cast`）每次都抓到那一帧：
   歌名、歌词、进度条、控制条全在，就封面那块是纯背景。

第 2 条试过三种补法都没用，记在这里免得以后重复踩：

- 旧帧 `::view-transition-old(pf-cover)` 设 `opacity: 1`（不让它淡出）—— 照样空；
- 在旧画面里垫一张封面底片（fixed + z-index 9999，先 `background-image` 后换 `<img>`，再用两次
  `requestAnimationFrame` 保证它已经画出来）—— 快照里依然没有它，说明那一帧拍的就是
  "元素已经被提走"的合成结果，页面里新插的 DOM 赶不上；
- 把 group 的补间缩短 / 换缓动 —— 只改变空洞持续多久，不改变有没有。

**最终改法是干脆不做共享元素**：去掉 `pf-cover` / `pf-lyrics` 两个 `view-transition-name`，
整个页面退成一张位图的**溶镜**（旧画面原地不动、新画面 0.26s `cubic-bezier(.2,.8,.25,1)` 淡进来）。
封面和歌词的尺寸变化在这张新画面里一步到位，靠淡入盖住；因为没有任何元素被提走，任何一帧都不缺东西。

录帧复核（`--cast 1600`，从 tap 起）：帧大小从 26954 → 28058 → 29873 → 31296 单调爬升，
再没有上一版那种 27007 → 21795 的突降；中间帧（f10）是新旧两幅画面各半透明的溶镜态，
封面、歌词、返回键都在，没有空洞也没有发灰。

**其它一并验证**：

- 点按钮进沉浸只跑一次 `startViewTransition`（hook 计数 `vt=1`），不会出现"进→退→再进"的三连；
- 按钮自身的 `pointerdown/mousedown/touchstart/touchend/mousemove` 全部 `stopPropagation`，
  再加 `window.__mbImmersive.justToggled()`（切换后 700ms）给 `pfWake` 兜底 ——
  之前那一下点击会顺着冒泡跑到 `#player-full`，把刚进的沉浸当场叫醒，这才是"闪一下"的另一半来源；
  注意 guard 只拦"退出"，5 秒计时器照常重置，否则静置会提前到点；
- `setImmersive` 加了幂等短路（`classList.contains('pf-immo') === !!on` 直接返回），
  重复调用不会再拍一次快照；
- 静置 5 秒自动沉浸仍然正常（t=5.6s 进 `pf-immo idle`，封面 471 且此后恒定）。

34 步自检 **34 PASS / 0 FAIL**。

### 三之五、海报收一档 + 把「顿」的元凶揪出来（第五版）

用户两条反馈：**海报占比再小一点**；**切换依旧有顿顿的感觉**。

**海报**：沉浸态封面 `58svh`（471px）→ **`50svh`（406px）**，`.pf-cover-col` 的 `max-width`
52vw → 50vw。歌词区尺寸没动（699 高、`flex:1` 占满右侧），所以画面从"封面霸屏"变成
"封面和歌词各占一边"，右侧两列歌词终于能看全。

**「顿」是 View Transition 自己吃掉的。** 用 rAF 记帧时长，连跑三轮对比（小米平板 6S Pro 横屏）：

| 场景 | max | p95 | 平均 | >32ms 的帧 |
| --- | --- | --- | --- | --- |
| VT 溶镜版 | 42~83ms | 8ms | 9ms | 3~5 |
| 关掉 VT（直接切） | 42~58ms | 8ms | 9ms | 2~4 |
| **改成纯 CSS transition** | **25ms** | 17ms | 9ms | **0** |

VT 每次 `startViewTransition` 都要给整页拍两张位图（这页 61 行双列歌词 + 逐字 span，
再加一张 base64 大封面），在平板上稳定吃一次 40~70ms 的主线程尖峰 —— 就是那"顿一下"。
而且它还会偶发漏出中间帧：有一次录到「封面 + 顶栏 + 底栏全没、只剩歌词」的一帧
（new 层加了 `transform: scale` 之后更明显，因为要重建合成层）。

顺带排除掉两个"嫌疑人"：**歌词重排**不是瓶颈（注入 CSS 让沉浸态字号/宽度不变后，
max 反而从 67 涨到 83）；**系统状态栏收放**也不是（拦掉 `setImmersiveBars` + `pullInsets`
后帧数没变化）。真正的成本就是 VT 的拍照。

所以第五版把 VT 整个撤掉，尺寸过渡交回 CSS：

- `android.css` §28.6：`pf-cover-ring` 的 `width/height`、`pf-lyrics-wrap` 的 `height/max-width`、
  顶栏底栏的 `opacity/max-height/margin`，**统一 0.3s `cubic-bezier(.22,.61,.36,1)`**
  （比早几版的 0.42s 利落，不会"慢吞吞"）；字号也跟着 0.3s 走；
- `bridge.js` 的 `setImmersive` 只剩 `apply()` 一下切 class，幂等短路、点击防自唤醒、
  `pullInsets` 延后到 420ms 这些都保留；
- `24.7`（原 28.7）那段 VT 伪元素样式整段删掉，注释里写清了为什么别再回头试。

录帧复核（`--cast 1500`）：f06 普通态 → f10 过渡中（封面 293→约 300 正在长、歌名和底栏已淡、
返回键还在、画面完整无空洞）→ f30 稳定沉浸（封面 406、双列歌词铺满右侧）。
进出都验过：`enter` → `pf-immo` 封面 406，`touchstart` → 退回 293。

34 步自检 **34 PASS / 0 FAIL**。

### 三之六、封面改走 FLIP：真正让海报「平滑缩过去」（第六版）

上一版虽然帧时长干净了，用户还是说：**"总是一闪一下，然后再放大。"**
于是把过渡期间的每一帧封面位置量出来（rAF 采样 `.pf-cover-ring` 的 `rect`），抓到了两个硬伤：

| 时刻 | 封面 left | 封面 width | `.pf-body` 的 top |
| --- | --- | --- | --- |
| 0ms | 174 | 293 | 34 |
| 8ms | **58（瞬移 -116）** | 293 | **0（整块上跳 34）** |
| 16ms | 58 | 301 | 0 |
| … | 58 | 310→327→… | 0 |
| 300ms | 58 | 406 | 0 |

也就是说：**尺寸是渐变过去的，位置却是"啪"地跳过去的**；同一下里 `.pf-body` 因为原生把安全区
`--mb-top` 从 34 推成 0，整块内容又往上跳了 34px。先跳再长，眼睛看到的就是"闪一下，然后放大"。

**两条修法：**

1. **位置和尺寸都交给 transform。** 新加了 `bridge.js` 的 `flipCover(pf, run)`：
   切换前量一次封面 `rect`（First），执行 `run()` 让布局跳到新样子（Last），
   再用 `translate + scale` 把封面钉回旧位置旧尺寸（Invert），强制同步回流后同帧设
   `transform:none` + 0.3s transition（Play）。因为动的是合成层上的 `transform`，
   起点 `scale < 1` 也不会糊，且**中间每一帧都是连续的**（实测 left 174→165→155→137→…→58，
   width 293→301→310→327→…→406）。
2. **`.pf-body` 的 `padding-top/bottom` 也加 0.3s 过渡**，让它那 34px 的上移和封面的放大同步，
   不再是一帧之内闪跳。

`android.css` §28.6 里 `pf-cover-ring` 的 `width/height` 过渡相应删掉（尺寸由 FLIP 的
transform 负责，两条一起跑会打架）。

**效果**（进场帧时长）：**max 17ms / p95 8ms / 大帧 0**，比 VT 版（42~83ms、3~5 个大帧）
和纯 CSS 版（25ms）都干净；录帧 f04 普通态 → f08 过渡中（封面正在途中、画面完整）
→ f13 稳定沉浸（封面 406），中间没有空洞帧，也不再"跳一下"。

已知残留：切换后**头 40ms 左右封面还没开始动**（class 切换 → 样式计算 → 整页重排 → 光栅化，
这一步在 125Hz 屏上是 5 帧）。试过同步强制回流，压不下去；它是"起手迟"，不是"跳"。

34 步自检 **34 PASS / 0 FAIL**。

### 三之七、切过去之后又闪一下（第七版）

用户验完第六版：**"效果可以，但又恢复了那种一闪一闪的感觉，切过去之后会闪一下歌词和海报。"**
注意用词是「切过去之后」——不是过程里，是收尾那一下。逐帧采样（先稳在普通态 1s，再进沉浸）
抓到三条各自独立的尾巴：

| 时刻 | `--mb-top` | `.player-full` padding-top | 歌词区 | 封面 |
| --- | --- | --- | --- | --- |
| 1017ms（刚切） | 34px | 34px | **536×536 → 686×699 一帧瞬跳** | 174 / 293 |
| 1042ms | **0px** | 34px | 686×699 | 还是 293 |
| 1075ms 起 | 0px | 28.8 → 21.5 → … → 0 | 686×699 | 155→146→128→… |
| 1325ms | 0（**中间还弹回 34 一次**） | 0 | 686×699 | 406（到位） |
| 1367ms 之后 | 0 | 0 | 686×699 | 静止 |

**① 系统栏 insets 在动画尾巴上横跳。** 收起/恢复系统栏不是一步到位，原生会在
175ms / 217ms / 367ms 连推三次 insets（0 → 34 → 0）。因为上一版给 `.player-full` 的
padding 加了 0.3s 过渡，这一串抖动就变成**整块画面上下漂 34px，跑两趟** —— 封面和歌词一起动，
就是用户说的"切过去之后闪一下"。修法：`#player-full.pf-immo` 里把 padding 直接钉成固定值，
进/出各补间一次，之后跟 insets 彻底无关。

**② 歌词区是"啪"地一下铺开的，没有过渡。** 沉浸态原本写的是 `max-width: none`，
而 `none` 不是长度，`transition: max-width` **直接失效** —— 宽度 536 → 686、左边界瞬移 71px
全在一帧里完成。改成一个够大的具体值（`70vw`）：宽度会顺着 max-width 连续长过去，
到 flex 可用宽度 686 被兜住，同时给 `height` 也补上 0.3s 过渡（536 → 699 原本也是瞬跳）。

**③ 封面合成层在收尾时被撤销。** FLIP 的终点写的是 `transform: none`，一归零这层就被撤，
406px 的大封面要按新尺寸重新光栅化一次 —— 表现为"海报到位后又清晰了一下/闪了一下"。
终点改成 `translate(0px,0px) scale(1,1)`（identity 但仍然存在，层不撤、位图不重做），
清理时机从 360ms 推到 **720ms**，避开 420ms 那次 insets 补推。

**修完的采样（同一套探针）**，全链条都是连续的：

```
封面 left   174 → 158 → 142 → 98 → 84 → 67 → … → 49
封面 width  293 → 301 → 310 → 334 → 342 → 365 → … → 406
歌词 left   555 → 547 → 535 → 501 → 491 → 484
歌词 width  536 → 561 → 585 → 653 → 673 → 686
歌词高      536 → 549 → 561 → 596 → 607 → … → 699
padding     34 → 31.4 → 28.8 → 21.5 → … → 0
```

1367ms 之后完全静止（只有歌词按播放进度滚）。录帧 43 帧里 f00~f13 完全相同（普通态），
f14~f18 连续放大，f19 到位，之后只有歌词高亮的正常变化。

34 步自检 **34 PASS / 0 FAIL**。

### 三之八、换掉「补间几何」这条路，改用 Material 的 Fade Through（第八版）

用户验完第七版：「**越做越丑，有没有更好看的方案，看哪里有没有现成的方案可以套用**，
主要是**一直处理不好从正常切换到沉浸式的这个过程**」。

**先认个账**：前七版（CSS transition → View Transition → 整页溶镜 → 纯 CSS → FLIP →
拼收尾）全都在做同一件事 —— 给「封面放大 + 歌词撑开 + 顶底栏收走」这些**布局变化**补间。
而这件事本身就不成立：

> **布局重排不可补间。** 折行、行高、垂直居中位置都是浏览器重算出来的，
> 你能补的是 rect，补不了"文字重新排一遍"。

所以每补一处就冒一处：位置瞬移（FLIP 修）→ 整块上移 34px（padding 过渡修）→
insets 在尾巴上弹（冻结修）→ 合成层撤销（transform identity 修）→
歌词宽度 `max-width: none` 让 transition 直接失效（改 70vw 修）……修到第七版还在冒。

**现成方案**：Material Design 的 Motion System 里对这种情况有专门的名字 ——
**Fade Through**（淡出淡入），官方文档明确写着它用于「两个没有强关联的视图之间」，
做法是旧画面淡出 + 略缩、新画面淡入 + 从略缩展开，**全程只动 opacity 和 scale，不碰布局**。
（同族的 Container Transform 是给"共享容器"用的，Apple Music 那种封面长大就属于这类，
但它在 Web 上等价物就是 View Transition，而 VT 我们已经实测过会吃 40~70ms 尖峰。）

这版的做法，`bridge.js` 的 `fadeThrough()`：

1. **80ms 线性压暗**到 8%（`opacity` 只作用在内容层：`.pf-body`、`.pf-top`、`.pf-bottom`、环境色背景）；
2. 暗着的那一帧里换布局（`apply()`），并 `void pf.offsetHeight` 强制同步回流，让重排发生在看不见的时候；
3. **220ms `cubic-bezier(0,0,.2,1)` 亮回来**。

有个坑必须记下来：**不能给 `#player-full` 本身降 opacity**。它平时的底色是半透明的
`rgba(18,20,26,.12)`，一降不透明度就透出底下的曲目列表 —— 录帧抓到的就是"列表和播放页
叠成一张"，正好是用户之前否掉的那个"溶镜"观感。正确做法是最底下垫一层**不参与淡化**的
不透明遮板 `#pf-shade`，只淡它上面的内容层。

**顺带把沉浸态本身做好看**（之前"纯黑画布上贴一张方图"）：

- 新增 `#pf-ambient` 环境色背景 —— 把当前封面**放大、虚化（blur 64px）、压暗**后铺满整屏，
  进沉浸时 0.55s 淡入。这是 Apple Music / Spotify 全屏播放的通用做法：底色是专辑的颜色，
  整页于是统一在一个色调里。层由 `installAmbient()` 创建，用 MutationObserver 跟着封面
  换歌自动换图。
- 几何过渡全部删掉（`.pf-lyrics-wrap` / 歌词行 / `.player-full` 的 padding 都不再有 transition），
  换版式交给 Fade Through 盖住 —— 也就不会再出现"一边亮回来一边漂"。
- 沉浸态封面恢复 `50svh`（406px）。既然不补间了，放大就不再有风险。

录帧（`--cast 1500`）：f13 普通态 → f15~f18 逐帧变暗（23420 → 16349 字节，画面越暗文件越小）
→ f19 新布局在暗处就位 → f20~f25 亮回来并稳定。**没有再出现一帧"列表透出"或"封面空洞"**。

34 步自检 **34 PASS / 0 FAIL**。

### 三之九、歌词串歌的两个真 bug + 沉浸态动效（第九版）

用户报：**"播放的是下一首，显示的却还是上几首的歌词"**；另外想给沉浸态加点动效。

**bug 1：逐字时间挂错了行，把第一句盖到了"作曲"行上。**
`attachWordsToLines()` 只按时间就近（±150ms）把逐字数据（yrc/krc）贴到 LRC 行上，**完全不看文本**。
而 LRC 头部的「作词 : ../作曲 : ..」时间常常和第一句撞在一起（都在 0.0~0.3s），
于是真机实测拿到：

```
S.lyrics[1].text  = "作曲 : Alan Walker/Sabrina Carpenter/…"
S.lyrics[1].words = ["I'm ", "sorry ", " ", "but"]     ← 第一句的逐字
```

播放页按逐字渲染，这一行就直接显示成 "I'm sorry but"，看上去就像"词还是上一首的"。
修法：元信息行（作词/作曲/编曲/制作/混音/发行…）直接跳过，其余行除时间外再校验文本
（去掉空白后比前 6 个字，任一方以对方开头就算同一句），对不上就不挂，交给
`synthWordTimings` 按本行文本合成。修完逐行比对 66 行，`mismatchCount = 0`。

**bug 2：歌词请求回来时用户早就切歌了。**
`fetchAndApplyLyrics()` / `fetchLyricsFromSource()` 里多处 `await mb.fetchLyrics(...)`
之后直接 `renderLyrics(...)`，没有任何"这还是当前歌吗"的校验。连点几下「下一首」，
先发的请求后回来，就把上一首的词画到新歌上 —— 正是用户描述的现象。
新增两个守卫：`lyricsStillFor(track)`（比 `track.path`）和 `renderLyricsFor(track, data)`，
所有 await 之后的渲染都改走它们；`renderPFLyrics` 的调用点也加了同样的判断。
另外 `S.lyrics` 加了归属标记 `lyricsOwnerPath`：切歌那一瞬间 `S.lyrics` 还停在上一首，
播放页刷新时只看"有没有歌词"就会把旧词画上去，现在必须 path 对得上才行。

压测：连点三次「下一首」，5 秒后 `cur=9 / Somewhere in Ann Arbor`，
DOM 首行与数据首行一致、`owner=true`。

**沉浸态动效**（用户要的"花里胡哨"）。全部只动 transform / opacity / text-shadow，
不碰布局、不触发重排，所以既不会把切换搞脏，也不会在主线程抢时间；只在 `.pf-immo` 下运行：

| 元素 | 动画 | 周期 |
| --- | --- | --- |
| 环境色背景 | 缓慢放大 + 漂移（scale 1.15 → 1.27） | 46s |
| 封面 | 阴影呼吸（~~上下浮动 7px + 放大 1.014~~ 已撤，见下） | 7.5s |
| 当前歌词行 | 白光呼吸（text-shadow 16px → 30px） | 4.2s |

系统开了「减少动态效果」时整套 `animation: none`。

真机核对：`#pf-ambient` 的 `animationName = pf-bg-drift`，当前行 1 个。

**后来撤掉的**：`pf-cover-float`（封面上下浮动 7px + `scale 1.014`）。
用户 2026-12-10 看过实机后说"浮动的那个也去掉" —— 封面是画面上最大的静止物体，
一直在上下漂反而让人分神。这条动效连同 keyframes 一起删了，
`.pf-cover-ring` 现在在沉浸态**完全静止**；阴影呼吸（`pf-cover-glow`）保留。

34 步自检 **34 PASS / 0 FAIL**。

### 三之十、沉浸态也留歌名/歌手/专辑，海报整体上提（第十版）

用户口径：「沉浸模式下的海报下方也添加歌名 歌手 专辑，跟进入沉浸式之前保持一致，
这样的话可能海报得稍微上更靠上一点」。

之前沉浸态是**把 `.pf-meta` 收成 0 高**（`max-height:0; margin:0; overflow:hidden` +
`opacity:0 !important`）—— 当初这么写是为了让 406 的大封面在画面里真正居中。
现在要留着它，改法只有两处，都在 `android.css` 的 §28.4：

1. 把 `.pf-meta` 从「压透明」和「收 0 高」两条规则里**摘出来**，只留
   `.pf-lyric-head-row` 继续收 0 高（那个是「原文/翻译」列头，留着没意义）；
   再单独给 `.pf-immo .pf-meta` 补 `opacity:1; visibility:visible` 和
   `margin-top: clamp(14px, 2.4vh, 26px)`（比普通态的 2.2vh 松一点，别贴着封面）。
2. `#player-full.pf-immo .pf-cover-col` 加 `transform: translateY(clamp(-38px, -3vh, -18px))`，
   把「封面 + 三行文字」整块往上提 —— 否则多出 56px 的 meta 后整体居中，
   封面视觉重心会被压下去一截。

**真机实测（1219×813 横屏，`Somewhere in Ann Arbor / Anson Seabra`）**：

| | 普通态 | 沉浸态 |
| --- | --- | --- |
| `.pf-cover-ring` | 293 × 293，top 216 | 409 × 409，top **154**（原 204） |
| `.pf-meta` | 406 × 56 | 406 × 56，top **584**，`opacity:1`、`visibility:visible` |
| 封面 + meta 整块 | — | 154 → 640，中心 397（画面中心 406，**比居中再高 9px**） |

meta 内容与普通态逐字一致（`#pf-title` = `Somewhere in Ann Arbor` + HQ 角标、
`Anson Seabra` · `Somewhere in Ann Arbor`），对齐方式也一致 —— `.pf-meta` 本来就是
`align-items:center; text-align:center`，普通态看着像左对齐只是因为歌名太长撑满了封面宽度。

`.pf-meta` 在沉浸态**仍可点**（歌名跳详情、歌手/专辑筛库）：它挂在 `.pf-cover-col` 里，
不在被 `pointer-events:none` 的 `.pf-top/.pf-bottom` 子树下，不需要额外放行。

录帧复核（`--cast 900`，46 帧）：f00 普通态 → f20 底栏已隐、顶栏还在 → f40 稳定沉浸态，
中间没有封面鬼影、没有整块白闪；环境色背景和封面浮动的动效照常跑。
34 步自检 **34 PASS / 0 FAIL**。

### 三之十一、加过的视觉特效整体退回（2026-12-10）

当晚加过一批"更有视觉效果"的东西 —— 封面背后的旋转彩色光环（conic 渐变 + blur 34px）、
封面上的双带斜光扫过（`screen` 亮带 + `multiply` 暗带，11s 一轮）、
`#pf-vignette` 暗角 + SVG 颗粒、换歌时封面的 WAAPI 入场 + 环境色淡入。
帧时长实测是满帧（avg 16.6ms / max 23.9ms / 超过 32ms 的 0 帧），技术上没问题。

**但用户看过实机之后一句"这些都不好看"，全部退回**（`git revert a2f517d`）。
同一轮还把第九版留下的封面浮动 `pf-cover-float` 一起删了。

留个记录，免得以后又往这个方向做：**这个播放页的沉浸态要的是"安静的大画面"**，
任何持续在动的东西（尤其是封面本身）都容易让人觉得吵；
暗角、颗粒、彩色光环这类"加质感"的图层也会让它看起来像滤镜过度的短视频而不是播放器。

> 用户 2026-12-10 明确要求：**以后凡是涉及多个方案选择、或大范围改动，先问过再动手。**

### 三之十二、歌词不自动加载的三个坑（第十二版）

用户报「歌词好像不会自动加载，请检查类似的问题」。查下来是三处独立的病，都出在**异步 + 切歌**上：

**坑一（主因）：歌词用的是一把全局布尔锁，连点下一首时把后面几首的请求全饿死了。**

```js
async function fetchAndApplyLyrics(track, silent) {
  if (!track || S.fetchingLyrics) return false;   // ← 全局单例
  ...
  S.fetchingLyrics = true;
  ... await mb.fetchLyrics(...) ...
  finally { S.fetchingLyrics = false; }
}
```

连点「下一首」：第一首还在 `await` 网络，后面几首一进来就被 `S.fetchingLyrics` 挡回去，
等第一首回来松开锁，**也没有任何逻辑再去取后面那首的词**。
实测（改前）：连点三次 → `cur=203 / Die For You`、`lyricsLen: 0`、锁已释放 `false`、
`#pf-lyrics` 永远停在「正在获取歌词...」。

改法：照封面那套（`fetchingCover` 早就是 `Set` + Promise 去重）换成 **按 path 的 Set**：
不同歌互不阻塞，同一首才去重；`finally` 只删自己那把。

```js
fetchingLyrics: new Set(),
...
if (!track) return false;
if (S.fetchingLyrics.has(track.path)) return false;
S.fetchingLyrics.add(track.path);
try { return await fetchAndApplyLyricsCore(track, silent); }
finally { S.fetchingLyrics.delete(track.path); if (!ok) markLyricsMissing(track); }
```

实测（改后）：从 922 连点 923、924 → `cur=924 / The Greatest Show`、`lyricsLen: 81`、
`ownerMatch: true`、DOM 81 行 ✅

**坑二：打开播放页时根本不发请求。**

`openPlayerFull()` 里只做「有 `S.lyrics` 就渲染 / 有缓存就渲染 / 否则写一句『正在获取歌词...』」，
**没有 else 去取**。取词只挂在「切歌」（`playAt` 那条路径）和启动装载上。
于是打开播放页时若这首从没取过词，就是一句假的「正在获取歌词...」，等多久都不会有。

改法：补一个 `else if (S.settings.autoLyrics) fetchAndApplyLyrics(track, true);`
（同一首有 Set 去重，不会重复发请求）。

**坑三：取词失败时什么都不写，界面永远「正在获取歌词...」。**

`silent = true` 的失败路径原本连 toast 都没有。新增 `S.lyricsMissing`（Set of path）：

- 失败 → `markLyricsMissing(track)` 把空态文案换成「未找到歌词，右键可换词源」；
- 成功 → `renderLyricsFor()` 里把它从集合里删掉；
- 空态文案统一走 `lyricsEmptyHtml(track)`，`updatePlayerFull` 也用它，
  这样播放状态变化把 innerHTML 重写一遍时不会又变回「正在获取」。

实测（改后）：切到无词的《Free Loop (口琴版)》→ 等 16s → `missing: true`、
文案 `未找到歌词，右键可换词源` ✅

**顺带排查过的、确认没问题的**：

| 地方 | 结论 |
| --- | --- |
| 封面 `fetchAndApplyCover` | 早就是 `fetchingCover: Set` + `fetchingCoverP: Map`（同曲挂后面等结果），且 `applyCover` 里有「只有当前曲才刷界面」的守卫 |
| `autoFixSingle` 的 `autoFixing` | 全局布尔，但那是**手动单首修复**的防连点，不涉及切歌，合理保留 |
| 歌词翻译补全 `autoFillTranslation` | 内部的写回都走 `renderLyricsFor(track, ...)`，已有归属校验 |

34 步自检 **34 PASS / 0 FAIL**（注意：`播放页 翻译 按钮` 这一步要**当前曲有译文**才稳，
跑之前先切到有词的歌，否则会误报一条失败）。

### 三之十三、沉浸态海报下方加基础播放控制（第十三版）

用户要求：沉浸界面海报下方也要有 **上一首 / 下一首 / 暂停 / 随机播放** 四个基础按钮。

**为什么不直接复用 `.pf-center` 那排按钮**：它在 `.pf-bottom` 里，而 `.pf-bottom` 在沉浸态是
`opacity: 0` —— 父级的 opacity 子元素覆盖不了。硬要显示就得把整条底栏的透明度改回去，
进度条、音量、收藏、均衡器全都会跟着冒出来，那就不是"基础控制"了。

所以由 `bridge.js` 新增 `installImmoControls()`：在 `.pf-cover-col` 里插一个 `#pf-immo-ctl`，
四个圆按钮，只在 `.pf-immo` 下显示（普通态 `display:none`，那边有整条底栏）。

几个实现要点：

| 问题 | 做法 |
| --- | --- |
| 点击会退出沉浸 | 每个按钮都 `stopPropagation`，且 `pointerdown / touchstart / mousemove` 也一并拦 —— 不拦就冒到 `#player-full` 触发 `pfWake`（跟当年 `#mb-pf-fs` 同一个坑） |
| 按钮逻辑 | 不重写，一律转发给原按钮的 `click()`（`#pf-prev` / `#pf-play` / `#pf-next`），切歌、MediaSession、通知栏全按原逻辑走 |
| 播放/暂停图标 | **纯 CSS** 跟 `#player-full.playing` 切（`.i-play` / `.i-pause` 两个 span），不用 JS 同步 |
| 随机按钮 | 不是无脑 `cycleMode`（会从 list→one→shuffle 弹两次 toast）。改成"开/关"：已是随机就回列表循环，否则一路 cycle 到随机；中间把 `window.toast` 临时换成空函数，最后只播一条结果 |
| 随机高亮 | `syncImmoShuffle()` 读 `S.mode`，挂在 `#player-full` 的 class 上做 MutationObserver（进入沉浸、切歌、暂停都会触发），另外监听普通态 `#pf-mode` 的 click 兜一层 |
| **位置不能撑宽封面列** | 这条踩过：一开始 `#pf-immo-ctl` 是普通 flex 子项，`.pf-cover-col` 被撑到 `max-width: 50vw`（610px），封面从 `left 48` 挪到 `150`，右侧歌词区从 686 缩到 483 —— 整个海报"跑右边去了"。改成 `position: absolute; top: 100%; left: 50%; translateX(-50%)` 之后它不参与 col 的尺寸计算，col 宽度仍只由 meta(406) 决定 |

**真机实测（1219×813 横屏）**：

| 元素 | rect |
| --- | --- |
| `.pf-cover-col` | `[49, 158, 406, 482]`（和加按钮之前一致） |
| `#pf-immo-ctl` | `[232, 664, 242, 52]`（封面列居中，挂在 meta 下沿再 +24） |
| `.pf-lyrics-wrap` | `[484, 74, 686, 699]`（没被挤） |

按钮逐个点过：下一首 → `The Ocean` ✅；播放/暂停 → `S.playing` 翻转且 `#player-full` 的
`playing` class 跟着变、图标自动换 ✅；随机 → `list → shuffle`（按钮高亮 `on`）→ 再点回 `list` ✅；
三次点击全程 `#player-full` 都保持 `pf-immo`，**没有退出沉浸** ✅

34 步自检 **34 PASS / 0 FAIL**。

### 三之十四、四个按钮的精细化 + 竖屏沉浸改版 + 沉浸态点歌词不跳进度（第十四版）

用户三段要求：① 四颗键精细修（随机去底圈+半透明+往左靠、播放三角放大、播放键压在封面中线）；
② 平板竖屏沉浸重排（封面可以不完全展示、歌词靠上、歌名歌手专辑和按钮压底、歌名左边小缩略图）；
③ 沉浸态点歌词不要跳进度，点哪儿都是退出沉浸。

**① 四个按钮**

| 要求 | 做法 |
| --- | --- |
| 随机去掉原色底圈 | `border-color / background` 全透明，`.on` 时只点亮颜色（`#7ad0ff`）+ 提到 `opacity .78` |
| 随机半透明 | `opacity: .38`，按下 `.8` |
| 播放三角放大 | 通用图标 55%，播放颗单独 `66%` 且 `margin-left: 8%`（三角视觉重心偏左，不推看着是歪的） |
| 播放键居中于海报 | 容器从"内容宽 + `translateX(-50%)`"改成 `left:0; right:0`（宽度=封面列宽），中间三颗 `justify-content:center` → 播放键压在中线上；实测 play `[326,663,55,55]`，中心 353.5，封面 `[150,158,406,406]` 中心 353 |
| 随机往左靠 | 从 flex 流里抽出去 `position:absolute`，`left: calc(50% - var(--pf-cover-size)/2)` —— 正好落在封面左边界，换封面尺寸也跟着走 |

另外给容器加了 `pointer-events: none`（按钮自身 `auto`）：指头落在按钮之间的空隙上，
事件照旧冒到 `#player-full` → 退出沉浸，跟"点哪儿都退出"的口径一致。

**② 竖屏沉浸重排（`@media (orientation: portrait)`）**

版式换成"整屏封面作背景 + 歌词在上 + 信息压底"：

- `.pf-cover-col` → `position:absolute; inset:0`，`.pf-cover-ring` / `.pf-cover` 铺满、圆角清零，
  封面 `object-fit: cover` 裁边（**这就是用户说的"海报可以不完全展示"**）；
- `col::after` 压暗蒙板：`0.90 → 0.76 → 0.66 → 0.94(72%) → 0.985(100%)`；
- `.pf-lyrics-wrap` 高度 52%、顶部 `padding-top` 留一口气（不留的话"作词/作曲"两行直接贴状态栏边）；
- `.pf-meta` 绝对定位到底部，`bottom: calc(按钮底距 + 68 + 26)` 锁死不会压到按钮排；
- 新增 `#pf-meta-mini`（72×72 圆角小缩略图），由 `installAmbient` 里那个跟着封面 `img` 的
  MutationObserver 同步同一份 `src`；
- `#pf-immo-ctl` → `top:auto; bottom: clamp(46px,7.4vh,62px)`，随机键 `left: calc(50% - 226px)`
  （按横屏同一套间距反推：play 半宽 34 + 间距 30 + prev 半宽 27 + 间隙 54 + 自身半宽 27）。

**踩的坑（两个都是"层叠顺序"）**：

1. `.pf-meta` 拆成「缩略图 + 文本列」两层时，`#pf-meta-mini { display:none }` 写在文件末尾，
   把媒体查询里的 `display:block` 反盖了 → 竖屏沉浸看不到小图（横屏没问题，所以一眼没看出来）；
2. 同一原因，竖屏块里写的 `top:auto / bottom:...` 被后面 §33 的 `top:100%` 盖掉，
   **整排按钮掉到屏幕外**（`#pf-immo-ctl` rect top = 1249 > 视口 1219）。

结论写进规则：这段竖屏覆盖必须放在**文件最末**（现在是 §35），否则同特异性靠后生效。

**③ 沉浸态点歌词不跳进度**

坑在于时机：唤醒绑在 `#player-full` 的 `touchstart / mousedown`（冒泡阶段），
而"点歌词跳进度"是歌词行自己的 `click` —— 手指按下那一瞬 `pfWake` 已经把 `pf-immo` 摘了，
等 `click` 跑到歌词行时 `isImmersive()` 早就 `false`，光在 `click` 里判断状态拦不住。

所以改成在 **capture 阶段**（`document`，比任何冒泡都早）先记一笔"这一下是从沉浸态开始的"
（`pfImmoTapAt`），`click` 里用 `immoTapShouldSkipSeek()` 看 700ms 窗口内的这笔账再决定跳不跳。

真机验证（竖屏 813×1219）：

| 场景 | 结果 |
| --- | --- |
| 沉浸态点 `t=21.199` 的歌词行 | 进度仍 `34.3`（不跳）✅，`pf-immo` 移除、退出沉浸 ✅ |
| 普通态点 `t=229.263` 的行 | 跳到 `229.3` ✅（正常功能没被弄坏） |

**真机实测（竖屏 813×1219 沉浸态）**：

| 元素 | rect | 说明 |
| --- | --- | --- |
| `#pf-meta-mini` | `[34, 991, 72, 72]` | 小缩略图，普通态 `display:none`（竖屏普通态也验过） |
| `.pf-meta` | `[0, 991, 813, 72]` | 歌名/歌手/专辑，左对齐 |
| `#pf-immo-ctl` | `[0, 1089, 813, 68]` | 贴底 |
| `#pf-immo-play` | `[372, 1089, 68, 68]` | 中心 406 = 屏中心 ✅ |
| `.pf-lyrics-wrap` | `[0, 34, 813, 616]` | 上半屏 |

34 步自检 **34 PASS / 0 FAIL**。

### 三之十五、播放三角放大 + 竖屏歌词放开 + 背景散焦，附一轮完整竖屏体检（第十五版）

**① 播放三角放大 —— 之前一直没生效，原因记牢**

原来写 `width: 66%`，改了也不见大。量出来 svg 恒为 **20px**：`.i-play` 是
`display:flex` 的 span，宽度取决于里面的 svg，属于"包含块宽度依赖内容"，
百分比宽度按规范退化成 `auto`，实际吃到 svg 标签上的 `width="24"` 属性。
**改成 `calc(var(--immo-play-size) * 0.74)` 这种 px 换算才生效**：

```css
.pf-immo-btn.pf-immo-play { --immo-play-size: clamp(52px, 6.8vh, 68px); }
.pf-immo-btn.pf-immo-play .i-play svg {
  width: calc(var(--immo-play-size) * 0.74);   /* 竖屏 68 → 50px */
  height: calc(var(--immo-play-size) * 0.74);
  margin-left: calc(var(--immo-play-size) * 0.045);
}
```

实测竖屏 svg `50×50`（三角本体约 27×31）、横屏 `41×41`，跟着按钮尺寸自动走。

**② 竖屏歌词放开**：`.pf-lyrics-wrap` 高度 `52% → 76%`（`max-height: 78%`），
`[0,34,813,901]`。原来只看到 5~6 行、当前行挤在屏幕 1/3 处，下面空一大片；
现在可见 13~16 行，当前行落到屏幕中部，底边离 `.pf-meta`（`[0,991,813,72]`）还剩 56px。

**③ 竖屏背景散焦**：`#player-full.pf-immo .pf-cover img { filter: blur(5px) }`。
**不能用 `transform: scale()` 去躲虚边** —— 试过 `scale(1.06)`，img 盒子被撑到
`[-24,-2,862,1256]`，比视口 813×1219 大一圈，越界审计直接报 `over=1`。
blur 的边缘外扩由 `.pf-cover-wrap { overflow: hidden }` 裁掉就够了。

配套把蒙板一起调轻（否则散焦白做）：

| 层 | 旧 | 新 |
| --- | --- | --- |
| `col::after` 渐变 | `.90 / .76 / .66 / .94 / .985` | `.80 / .56 / .30 / .84 / .97` |
| 歌词背后径向暗团 | `.62 → .32 → 0` | `.52 → .26 → 0`，椭圆 `72%×62% → 74%×60%` |

**④ 竖屏体检（这轮另做的全量检查）**

8 个场景 × 横竖屏逐元素量盒 + 中心点 `elementFromPoint` 遮挡检测：
**所有场景 `over = 0`，无越界**。报出的"被遮挡"全是正常层叠
（播放页盖住底层顶栏、modal 遮罩盖住背景、队列盖住下层列表）。
逐窗真开过：设置 `[425,83,372,495]`、队列 `[483,72,330,1059]`、均衡器 702×480、
外观浮层 `[463,83,296,318]`、右键菜单 `[388,443,253,439]`、新建歌单（键盘弹出后仍在键盘上方）、
搜索（70 条结果，清空 × 在框内）。

**踩的坑（坐标单位）**：`adb shell input tap` 吃**物理像素**，CDP
`getBoundingClientRect` 给的是 **CSS px**，本机 DPR=2.5。不乘 2.5 全会点歪，
一度误判"竖屏按钮点了会退出沉浸"。乘完复测：四颗键各点一次
（下一首 925→926、播放 true↔false、随机 list↔shuffle、上一首 926→925），
`pf-immo` 全程未摘；歌词点击也重验过——沉浸态点 `t=44.64` 停在 10.9（不跳）并退出沉浸，
普通态点同一行 19.3 → 45.4（正常跳）。

**已知没动的地方**：竖屏**普通态**播放页仍是左右分栏，封面被 `min(196px, 28vh)` 压到 196px，
在 813 宽屏上偏小、左上左下一片空——既有设计，要改是另一个话题。

**验证**：34 步自检 **34 PASS / 0 FAIL**；越界审计 8 场景 **over 全 0**。

### 三之十六、沉浸态来回切换一卡一卡（2026-12-10）

用户原话："沉浸式界面来回切换的时候还是一卡一卡的，感觉画面会有奇怪的重构"。

**先量再改**。用 `Long Animation Frame` API（`PerformanceObserver` 的 `long-animation-frame`）
抓切换过程，命中的长帧是这样的：`{ dur: 97, style: 1, scripts: 0, render: 1 }`
—— **主线程只花 1ms，97ms 全在 GPU 合成侧**。所以不是脚本、不是布局（这跟直觉相反，
第一反应都会怀疑那段 flex → absolute 的重排，但重排只要 1ms）。

继续用 rAF 帧间隔做 A/B（10 次进出为一组，本机 120Hz，超过 25ms 就算掉帧）：

| 改动 | over25 | over50 | p99 | max |
| --- | --- | --- | --- | --- |
| 基线 | 27 | 7 | 52.2 | 121 |
| 关掉封面图绘制（`img{opacity:0}`） | 11 | 5 | — | 122 |
| 关掉 blur | 15 | 6 | 34.3 | 119 |

关掉整张封面图绘制，长帧还在 → **瓶颈不是大图光栅化，是"带滤镜的子树被父级 opacity 拖着重绘"**。

**四个真问题**

1. `fadeThrough` 是去淡 `.pf-body`（里面装着整屏封面 + `filter: blur()`）和 `#pf-ambient`
   （inset −10% 的 **64px** 全屏模糊层）。父级 opacity 动画会把这棵子树 flatten，
   每一帧都要重算一次全屏模糊 —— 这就是那 50~120ms。
2. `#pf-ambient` 在竖屏沉浸态**完全被封面盖住看不见**，却还在跑 46s 的 `pf-bg-drift` 动画。
3. `.pf-cover` 挂着 `pf-cover-glow`（对 `box-shadow` 做 7.5s 无限动画）。box-shadow 每帧重绘，
   而竖屏沉浸下 `.pf-cover` 是**整屏大小**，阴影全落在屏幕外，纯浪费。
4. `fadeThrough` 里 `if (pf.__mbFading) { run(); return; }` —— 上一次淡场没跑完再切就直接硬切。
   排队的是一次"没有淡场掩护的布局突变"，用户说的**"奇怪的重构"就是这一下**：
   封面从 196 直接跳成全屏、歌词从右栏跳成整屏，一帧之内面目全非。

**改法**

- `fadeThrough` 换成**纯色遮板**：不再淡内容层，改成一块 `#pf-shade`（`#12141a`，
  `z-index: 9` 压在所有内容之上）在 90ms 内淡到全不透明 → 切布局 + 强制回流 →
  **白等两帧**（第一帧把新布局光栅化出来，第二帧确认上屏）→ 230ms 淡出。
  纯色单层的 opacity 动画成本可以忽略，所有重活都发生在"遮板全不透明"的那两帧里，看不见。
- 动画进行中再切 → **排队**（`pf.__mbPending`），等这次收工后下一帧再执行，不再硬切。
- 竖屏沉浸态 `#pf-ambient { display: none }`（被封面完全遮住）、`.pf-cover { animation: none }`。
- 层提升：`#player-full.pf-immo .pf-body { will-change: opacity }` +
  `#player-full.pf-immo .pf-cover img { will-change: filter }`，避免父级 opacity 把它 flatten。

**结果**（同样 10 次进出）：

| | over25 | over50 | p99 | max |
| --- | --- | --- | --- | --- |
| 改前 | 27 | 7 | 52.2 | 121 |
| 改后 | **1** | **1** | **13.3** | 108.9 |

p99 从 52ms 掉到 13.3ms（基本就是满帧），只剩首次进入时一次 108ms（合成层初始化）。
快速连点压测（150ms 间隔来回 6 轮）最终状态正确、`__mbFading`/`__mbPending` 都清干净、
遮板 opacity 归 0。34 步自检 34 PASS，越界审计 over 全 0。

### 四、其它

- 34 步自检全过（含新增的「均衡器 → 打开 / 关闭」两步）。
- 版本三处同步：`build.gradle` versionCode **36** / versionName **1.0.35**、
  `#mb-ver-chip` 文案 `安卓HD 1.0.35`、`bridge.js` 的 `version: '1.0.35-android'`。
- 遗留未修：软键盘弹起时弹窗内按钮点击整体偏下约 193px（见 1.0.33 段），本版仍未动。
## 1.0.36（2026-12-11）

这一版把竖屏沉浸态的三处观感调到位，顺手把「来回切换一卡一卡」查到了底 —— 结论是 GPU 合成，不是脚本也不是布局。

**竖屏沉浸态观感**

- **播放三角放大**：之前写百分比（66% / 84%）一直不生效，量出来 svg 恒为 20px。原因是 `.i-play` 是宽度由内容决定的 flex 容器，百分比宽度会退化成 `auto`，实际吃到的是 svg 标签上的 `width="24"`。改成按按钮直径换算的 `calc()`：竖屏 68px 的圆里 50px（三角本体约 27×31），横屏 55px 的圆里 41px，跟着按钮尺寸自动走。
- **歌词窗口从 52% 放到 76%**（竖屏实测 `[0,34,813,901]`）：原来只露 5~6 行、当前行挤在屏幕三分之一，下面空一大片；现在可见 13~16 行，当前行落到屏幕中部，底边离歌名还剩 56px。
- **背景散焦**：`filter: blur(5px)` 只糊背景那一层，歌词和歌名在别的节点上不受影响。配套把压暗蒙板调轻（渐变 `.90/.76/.66/.94/.985` → `.80/.56/.30/.84/.97`，歌词背后那团径向暗影 `.62 → .52`）—— 不调的话封面会被压成一整块黑，散焦等于白做。

**沉浸切换不再卡**

用 `Long Animation Frame` 抓到的长帧是 `{dur: 97, style: 1, scripts: 0, render: 1}`：主线程只花 1ms，其余全卡在 GPU 合成侧。顺着查到四个原因：

1. 原来的 `fadeThrough` 是去淡 `.pf-body`（里面装着整屏封面 + `filter: blur()`）和 `#pf-ambient`（inset −10% 的 64px 全屏模糊层）。父级 opacity 动画会把这棵子树 flatten，每一帧都要重新算一次全屏模糊；
2. `#pf-ambient` 在竖屏沉浸态**完全被封面盖住看不见**，却还在跑 46 秒的漂移动画；
3. `.pf-cover` 挂着对 `box-shadow` 的无限动画。阴影每帧重绘，而竖屏沉浸下 `.pf-cover` 是整屏大小、阴影全落在屏幕外，纯浪费；
4. 淡场还没跑完就再切换时，原代码直接 `run()` 硬切 —— 一帧之内封面从 196 跳成全屏、歌词从右栏跳成整屏，面目全非。用户说的「画面奇怪地重构」就是这一下。

改法：淡场从「淡内容层」换成**一块纯色遮板**（`z-index:9`，不碰任何内容层的 opacity）；动画中再切改为**排队**，不再硬切；竖屏沉浸关掉 `#pf-ambient` 和封面阴影动画；给 `.pf-body` / 封面图加 `will-change` 提升层，避免父级 opacity 把带滤镜的子树压平。

遮板最终参数：只压到 **55%**、进 55ms、出 140ms（总约 200ms）。第一版试过盖满 100% 再撤，观感是一次明显的闪屏，已按反馈调薄。

**效果**（同样 10 次进出，本机 120Hz）：

| | 掉帧 >25ms | 严重 >50ms | p99 |
| --- | --- | --- | --- |
| 改前 | 27 | 7 | 52.2ms |
| 改后 | 7 | 1 | 18.1ms |

**其它**

- 34 步自检 **34 PASS / 0 FAIL**；竖屏 8 场景越界审计 **over 全 0**。
- 版本三处同步：`build.gradle` versionCode **37** / versionName **1.0.36**、`#mb-ver-chip` 文案 `安卓HD 1.0.36`、`bridge.js` 的 `version: '1.0.36-android'`。
- 遗留未修：竖屏**普通态**播放页仍是左右分栏，封面被 `min(196px, 28vh)` 压到 196px，在 813 宽屏上偏小、左上和左下一片空白（既有设计，非本版回归）；软键盘弹起时弹窗内按钮整体偏下约 193px（见 1.0.33 段）。

