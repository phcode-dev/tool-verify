import { setTimeout as delay } from 'node:timers/promises';

// Only handle explicitly recognized startup dialogs on the disposable emulator.
// Keep the UI hierarchy in memory. Never log device text, coordinates or URLs.
export function startupButton(xml) {
    for (const [pattern, category] of [
        [/^android:id\/aerr_wait$/, 'system-wait'],
        [/^com\.android\.permissioncontroller:id\/permission_deny_button$/, 'decline-permission'],
        [/^com\.android\.chrome:id\/(signin_fre_dismiss_button|no_thanks_button)$/, 'skip-sign-in']
    ]) {
        for (const [node] of xml.matchAll(/<node [^>]+>/g)) {
            const id = node.match(/resource-id="([^"]*)"/)?.[1];
            const label = node.match(/text="([^"]*)"/)?.[1];
            const skip = id?.startsWith('com.android.chrome:id/') &&
                /^(Use without an account|Continue without an account|No thanks|Not now|Skip)$/i.test(label);
            if (!pattern.test(id) && !(category === 'skip-sign-in' && skip)) continue;
            const bounds = node.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
            if (!bounds || node.includes('enabled="false"')) continue;
            const [, x, y, right, bottom] = bounds.map(Number);
            if (right > x && bottom > y) return { category, x: (x + right) >> 1, y: (y + bottom) >> 1 };
        }
    }
}

// Device messages can include URLs or identifiers. Report only a known
// failure class for the launch command. Never accept a failure as a visit.
export function launchFailure(error) {
    if (error?.killed) return 'timeout';
    const output = [error?.stdout, error?.stderr].join(' ');
    if (/device offline|no devices\/emulators found|device .* not found/i.test(output)) return 'device unavailable';
    if (/SecurityException|Permission Denial/i.test(output)) return 'permission denied';
    if (/Error type 3\b|Activity class .* does not exist|unable to resolve Intent/i.test(output)) return 'activity unavailable';
    if (/Can't find service: activity|Failure calling service activity|DeadObjectException/i.test(output)) return 'activity service';
    if (/device unauthorized|more than one device/i.test(output)) return 'device selection';
    if (/connection reset|transport error|protocol fault/i.test(output)) return 'transport';
    return 'unclassified';
}

export async function launchAndroid(exec, port, ready, log = console.log) {
    const adb = async (...args) => (await exec('adb', args, { timeout: 20000, maxBuffer: 4 << 20 })).stdout;
    await adb('reverse', 'tcp:' + port, 'tcp:' + port);
    await adb('shell', 'am', 'force-stop', 'com.android.chrome');
    const deadline = Date.now() + 240000;
    let nextLaunch = 0;
    while (!ready() && Date.now() < deadline) {
        if (Date.now() >= nextLaunch) {
            log('Android opening local startup page');
            try {
                await adb('shell', 'am', 'start', '-n', 'com.android.chrome/com.google.android.apps.chrome.Main',
                    '-a', 'android.intent.action.VIEW', '-d', 'http://127.0.0.1:' + port + '/startup');
            } catch (error) {
                log('Android Chrome launch failed: ' + launchFailure(error));
                throw error;
            }
            nextLaunch = Date.now() + 45000;
        }
        await delay(3000);
        if (ready()) break;
        const xml = await adb('exec-out', 'uiautomator', 'dump', '/dev/tty').catch(() => '');
        if (ready()) break;
        const button = startupButton(xml);
        if (button) {
            log('Android startup action ' + button.category);
            await adb('shell', 'input', 'tap', String(button.x), String(button.y));
            nextLaunch = Date.now() + 8000;
        } else if (!xml.includes('<node ')) log('Android waiting for UI');
        else if (xml.includes('package="com.android.chrome"')) log('Android waiting for Chrome');
        else log('Android waiting for foreground');
    }
    if (!ready()) throw Error('startup');
    log('Android Chrome reached browser checks');
}
