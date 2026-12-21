#!/usr/bin/env bash
set -euo pipefail
phase=setup
trap 'echo "Device setup failed at $phase" >&2' ERR

case "$1" in
  ios)
    phase=select-runtime
    # Use a new phone for this job. The first preinstalled device varies by
    # image. Prefer the paired test runtime when present, then the newest one.
    device=$(xcrun simctl list devices available --json | jq -er '
      [.devices | to_entries[] | select(.key | test("SimRuntime[.]iOS-[0-9-]+$")) |
        .key as $runtime | .value[] | select(.name | startswith("iPhone")) |
        select(.deviceTypeIdentifier | type == "string") |
        {runtime:$runtime,type:.deviceTypeIdentifier,
         version:($runtime | split("iOS-")[1] | split("-") | map(tonumber))}] |
      sort_by([.version == [26,2], .version, .type]) | last |
      select(. != null) | [.runtime,.type] | @tsv')
    IFS=$'\t' read -r runtime model <<< "$device"
    echo "Testing ${model##*.} on ${runtime##*.}"
    phase=create
    SIMULATOR_ID=$(xcrun simctl create "Browser check" "$model" "$runtime")
    [[ "$SIMULATOR_ID" =~ ^[A-Fa-f0-9-]{36}$ ]] || exit 1
    export SIMULATOR_ID
    # Only dispose of the temporary device returned by this create call.
    trap 'xcrun simctl shutdown "$SIMULATOR_ID" >/dev/null 2>&1 || :; xcrun simctl delete "$SIMULATOR_ID" >/dev/null 2>&1 || :' EXIT
    phase=boot
    xcrun simctl bootstatus "$SIMULATOR_ID" -b >"$RUNNER_TEMP/boot.log" 2>&1
    # Launch the blank browser separately from navigation. A launch result
    # does not count as a visit. Only a request to the test server starts QA.
    phase=safari
    node --input-type=module <<'SAFARI'
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { openFailure } from './verify/ios.mjs';
const start = Date.now();
let status = 'accepted';
try {
    await promisify(execFile)('xcrun', ['simctl', 'launch', process.env.SIMULATOR_ID, 'com.apple.mobilesafari'], { timeout: 90000 });
} catch (error) {
    // Safari may still start after a timeout. Let the existing URL and
    // first-visit checks decide. Never expose simulator output or IDs.
    status = openFailure(error);
}
console.log('Safari launch', status, 'after', Math.round((Date.now() - start) / 1000), 's');
SAFARI
    ;;
  android)
    phase=acceleration
    sudo setfacl -m "u:$(id -un):rw" /dev/kvm
    export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
    export ANDROID_AVD_HOME="$RUNNER_TEMP/avd"
    mkdir -p "$ANDROID_AVD_HOME"
    phase=install
    sdk='system-images;android-35;google_apis;x86_64'
    if sdkmanager --install emulator "$sdk" >"$RUNNER_TEMP/sdk.log" 2>&1; then
      echo "Emulator packages installed"
    else
      result=$?
      # Report only a category. Tool output can include environment details.
      log="$RUNNER_TEMP/sdk.log"
      if grep -Eiq 'no space left|disk quota' "$log"; then reason=storage
      elif grep -Eiq 'license.*not accepted' "$log"; then reason=license
      elif grep -Eiq 'failed to find package|package.*not available' "$log"; then reason=package
      elif grep -Eiq 'timed out|connection (reset|refused)|UnknownHostException|HTTP (403|429|5[0-9][0-9])' "$log"; then reason=connection
      elif grep -Eiq 'invalid zip|checksum|archive.*corrupt' "$log"; then reason=archive
      else reason=unknown
      fi
      echo "Emulator installation failed ($reason, exit $result)" >&2
      exit "$result"
    fi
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
