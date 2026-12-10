#!/usr/bin/env bash
# Installs the debug APK on the emulator, walks through the main screens and saves screenshots + crash log.
set -u
APK=$1; OUT=$2; PKG=com.resiliencetechlabs.nearby.debug
mkdir -p "$OUT"
shot() { sleep "${2:-3}"; adb exec-out screencap -p > "$OUT/$1.png"; echo "shot $1"; }
tap_text() { # tap the centre of the first view whose text or description contains $1
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb pull /sdcard/ui.xml /tmp/ui.xml >/dev/null 2>&1
  local b; b=$(python3 - "$1" <<'PY'
import re,sys
t=sys.argv[1]; x=open('/tmp/ui.xml',encoding='utf-8').read()
for m in re.finditer(r'<node [^>]*>', x):
    n=m.group(0)
    if t in (re.search(r' text="([^"]*)"',n).group(1)+'|'+re.search(r'content-desc="([^"]*)"',n).group(1)):
        a=list(map(int,re.findall(r'\d+',re.search(r'bounds="([^"]*)"',n).group(1)))); print((a[0]+a[2])//2,(a[1]+a[3])//2); break
PY
)
  if [ -n "$b" ]; then adb shell input tap $b; echo "tap $1 at $b"; else echo "NOT FOUND: $1"; fi
}
tabs() { # get back to the screen with the bottom tabs, without leaving the app
  for i in 1 2 3 4; do
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb pull /sdcard/ui.xml /tmp/ui.xml >/dev/null 2>&1
    if ! grep -q "package=\"$PKG\"" /tmp/ui.xml; then adb shell am start -n $PKG/com.resiliencetechlabs.nearby.MainActivity >/dev/null; sleep 4; continue; fi
    grep -q 'text="Explore"' /tmp/ui.xml && return 0
    adb shell input keyevent KEYCODE_BACK; sleep 2
  done
}
adb install -r "$APK"
adb shell pm grant $PKG android.permission.ACCESS_FINE_LOCATION; adb shell pm grant $PKG android.permission.ACCESS_COARSE_LOCATION
(for i in $(seq 1 60); do adb emu geo fix 73.0551 33.6938 >/dev/null 2>&1; sleep 3; done) </dev/null >/dev/null 2>&1 &   # Islamabad (F-7 Markaz)
GEO=$!
adb shell settings put system screen_off_timeout 1800000
adb logcat -c
adb shell am start -n $PKG/com.resiliencetechlabs.nearby.MainActivity
shot 00-onboarding 10
tap_text "Next"; shot 01-onboarding-2
tap_text "Skip"; shot 02-onboarding-last
tap_text "Use my location"; shot 03-home 20
adb shell input swipe 540 1150 540 550 400; shot 04-home-scrolled 6
tap_text "Pharmacy"; shot 05-results 25
adb shell input tap 400 760; shot 06-place 12
tabs; tap_text "Map"; shot 07-map 20
tabs; tap_text "Explore"; sleep 3; tap_text "Not sure who to call?"; sleep 3; tap_text "Water leaking"; sleep 1
adb shell input text "My%sAC%sis%snot%scooling"; adb shell input keyevent KEYCODE_BACK; tap_text "Find help"; shot 08-ai-help 25
tabs; tap_text "Add"; shot 09-add-signin 5
tabs; tap_text "Account"; shot 10-account 5
adb shell "pidof $PKG" && echo "APP STILL RUNNING" || echo "APP NOT RUNNING"
kill $GEO 2>/dev/null || true
adb logcat -d > "$OUT/logcat.txt"
grep -E "FATAL EXCEPTION" -A25 "$OUT/logcat.txt" > "$OUT/crashes.txt" || echo "no crashes" > "$OUT/crashes.txt"
cat "$OUT/crashes.txt" | head -60
