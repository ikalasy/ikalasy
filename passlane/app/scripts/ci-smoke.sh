#!/usr/bin/env bash
# Installs the APK on the running emulator, launches it and fails if the app
# process is not alive afterwards. Writes the crash-relevant log to smoke-logcat.txt.
set -u
APK="$1"
PKG=com.passlane.app
adb install -r "$APK" || exit 1
adb logcat -c
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1
sleep 40
adb logcat -d > smoke-logcat-full.txt
grep -E "AndroidRuntime|ReactNativeJS|FATAL|libc  *:|DEBUG  *:|SoLoader|$PKG" smoke-logcat-full.txt > smoke-logcat.txt || true
adb exec-out screencap -p > smoke-screen.png || true
if adb shell pidof "$PKG" >/dev/null; then
  echo "SMOKE PASS: $PKG is running"
  if grep -q "FATAL EXCEPTION" smoke-logcat.txt; then echo "but a fatal exception was logged"; grep -A30 "FATAL EXCEPTION" smoke-logcat.txt | head -80; exit 1; fi
  exit 0
fi
echo "SMOKE FAIL: $PKG is not running after launch"
grep -B2 -A40 "FATAL EXCEPTION" smoke-logcat.txt | head -150
grep -E "ReactNativeJS" smoke-logcat.txt | head -60
exit 1
