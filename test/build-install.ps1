# 手机版一键：cap sync → assembleDebug → 会话式安装（自动点「继续安装」）
param([switch]$SkipSync)
$ErrorActionPreference = 'Stop'
$env:JAVA_HOME = 'E:\AI相关\工具\jdk-21'
$env:ANDROID_HOME = 'E:\AI相关\工具\android-sdk'
$root = 'E:\AI相关\工作目录-个人\20261211-MusicSMX-Mobile'
$adb = "$env:ANDROID_HOME\platform-tools\adb.exe"
$serial = (& $adb devices | Select-String '^\S+\s+device$' | ForEach-Object { ($_ -split '\s+')[0] } | Select-Object -First 1)
if (-not $serial) { throw '没找到已授权的设备' }

if (-not $SkipSync) {
  Set-Location $root
  npx cap sync android 2>&1 | Select-Object -Last 4
}
Set-Location "$root\android"
$sw = [Diagnostics.Stopwatch]::StartNew()
$out = .\gradlew.bat assembleDebug --console=plain 2>&1
$sw.Stop()
$out | Select-Object -Last 6
if ($LASTEXITCODE -ne 0) { throw "构建失败 exit=$LASTEXITCODE" }
"BUILD OK  $($sw.Elapsed.TotalSeconds.ToString('0.0'))s"

$apk = "$root\android\app\build\outputs\apk\debug\app-debug.apk"
$size = (Get-Item -LiteralPath $apk).Length
$r = & $adb -s $serial shell pm install-create -r -t -S $size 2>&1
$sid = ([regex]::Match(($r -join ' '), '\[(\d+)\]')).Groups[1].Value
if (-not $sid) { throw "install-create 失败: $r" }
& $adb -s $serial push $apk /data/local/tmp/x.apk 2>&1 | Select-Object -Last 1
& $adb -s $serial shell pm install-write -S $size $sid base /data/local/tmp/x.apk 2>&1

$job = Start-Job -ScriptBlock { param($a, $s, $id) & $a -s $s shell pm install-commit $id 2>&1 } -ArgumentList $adb, $serial, $sid
Start-Sleep -Milliseconds 2200
# HyperOS 会弹「USB 安装提示 → 继续安装」，用 uiautomator 找到按钮中心点一下
& $adb -s $serial shell uiautomator dump /sdcard/ui.xml 2>&1 | Out-Null
$xml = (& $adb -s $serial exec-out cat /sdcard/ui.xml) -join ''
$m = [regex]::Matches($xml, 'text="([^"]*)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"') |
  Where-Object { $_.Groups[1].Value -match '继续安装|安装$' } | Select-Object -First 1
if ($m) {
  $cx = [int](([int]$m.Groups[2].Value + [int]$m.Groups[4].Value) / 2)
  $cy = [int](([int]$m.Groups[3].Value + [int]$m.Groups[5].Value) / 2)
  "tap 继续安装 @ $cx,$cy"
  & $adb -s $serial shell input tap $cx $cy
}
$res = Receive-Job $job -Wait -AutoRemoveJob
"INSTALL: $res"

$pid_ = (& $adb -s $serial shell pidof cn.sunmanxu.musicsmx.phone).Trim()
& $adb -s $serial shell am start -n cn.sunmanxu.musicsmx.phone/cn.sunmanxu.musicsmx.phone.MainActivity 2>&1 | Select-Object -First 1
Start-Sleep -Seconds 4
$pid_ = (& $adb -s $serial shell pidof cn.sunmanxu.musicsmx.phone).Trim()
& $adb -s $serial forward --remove-all 2>&1 | Out-Null
& $adb -s $serial forward tcp:9333 localabstract:webview_devtools_remote_$pid_ | Out-Null
"pid=$pid_  cdp -> tcp:9333"
