#!/usr/bin/env bash
set -euo pipefail
phase=setup
trap 'echo "Device setup failed at $phase" >&2' ERR

case "$1" in
  ios)
    phase=select-runtime
    SIMULATOR_ID=$(xcrun simctl list devices available --json | jq -er '
      [.devices | to_entries[] | select(.key | contains(".iOS-")) | .value[] |
        select(.name | startswith("iPhone")) | .udid][0]')
    export SIMULATOR_ID
    phase=boot
    trap 'xcrun simctl shutdown "$SIMULATOR_ID" >/dev/null 2>&1 || :' EXIT
    xcrun simctl bootstatus "$SIMULATOR_ID" -b >"$RUNNER_TEMP/boot.log" 2>&1
    ;;
  android)
    phase=acceleration
    sudo setfacl -m "u:$(id -un):rw" /dev/kvm
    export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
    export ANDROID_AVD_HOME="$RUNNER_TEMP/avd"
    mkdir -p "$ANDROID_AVD_HOME"
    phase=install
    sdk='system-images;android-35;google_apis;x86_64'
    sdkmanager --install emulator "$sdk" >"$RUNNER_TEMP/sdk.log" 2>&1
    phase=create
    avdmanager create avd -n preview -k "$sdk" -d pixel_6 --force <<<no >"$RUNNER_TEMP/avd.log" 2>&1
    phase=boot
    emulator -avd preview -no-window -no-audio -no-snapshot -no-boot-anim -gpu swiftshader_indirect -memory 2048 >"$RUNNER_TEMP/boot.log" 2>&1 &
    pid=$!
    trap 'adb emu kill >/dev/null 2>&1 || :' EXIT
    timeout 120 adb wait-for-device
    for tick in {1..90}; do
      kill -0 "$pid"
      if adb shell getprop sys.boot_completed | grep -q 1; then break; fi
      sleep 3
    done
    adb shell getprop sys.boot_completed | grep -q 1
    phase=chrome
    adb shell wm dismiss-keyguard
    adb shell pm enable com.android.chrome >/dev/null
    adb shell am set-debug-app --persistent com.android.chrome
    adb shell "echo 'chrome --disable-fre --no-first-run --no-default-browser-check' > /data/local/tmp/chrome-command-line"
    ;;
  *) exit 2 ;;
esac
phase=browser
node verify/run.mjs "$1"
