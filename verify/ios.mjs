import { setTimeout as delay } from 'node:timers/promises';

// Keep the ordinary deadline unless Safari is still advancing. The driver
// reports every eight cases. Never extend past the existing ten-minute cap.
export function safariDeadline(normal, lastProgress) {
    return Math.min(600000, Math.max(normal, lastProgress + 120000));
}

export const maxSimulatorOpens = 3;

// An accepted openurl command does not prove that Safari reached the server.
// Wait for its request. Never restart a test after the first visit.
export async function launchIOS(open, visited, sleep = delay, now = () => performance.now()) {
    let remaining = 190000;
    let refusals = 0;
    for (let attempt = 0; attempt < maxSimulatorOpens && !visited(); attempt++) {
        let retry = false;
        // A cold simulator may still be opening Safari at 40 seconds. Spend
        // part of the existing observation window on that first command.
        const started = now();
        try {
            await open(attempt + 1, attempt === 0 ? 120000 : 40000);
        } catch (error) {
            // Stopping simctl cannot cancel a URL already queued in Safari.
            // A second navigation can interrupt an active fetch even on HTTP 204.
            retry = error?.killed !== true;
            if (retry) refusals++;
        }
        if (attempt === 0) {
            const extra = Math.max(0, Math.ceil(now() - started) - 40000);
            remaining = Math.max(0, remaining - extra);
        }
        // A queued URL can still arrive after openurl returns successfully.
        // Only retry a rejection. A second navigation can cancel the first
        // page's script request even when the second response is HTTP 204.
        const waitMs = !retry || attempt === maxSimulatorOpens - 1
            ? remaining : Math.min(remaining, refusals === 2 ? 100000 : 20000);
        remaining -= waitMs;
        for (let elapsed = 0; elapsed < waitMs && !visited(); elapsed += 500) await sleep(500);
        if (!retry) break;
    }
    if (!visited()) throw Error('startup');
}

// Simulator errors may contain the launch URL and device ID. Report only
// recognized system domains and their bounded numeric status.
export function openFailure(error) {
    if (error?.killed) return 'timeout';
    const domain = /\bdomain=(FBSOpenApplicationServiceErrorDomain|SBSOpenApplicationErrorDomain|NSOSStatusErrorDomain|NSPOSIXErrorDomain|com\.apple\.CoreSimulator\.SimError), code=(-?\d{1,6})\)/.exec(error?.stderr || '');
    return domain ? 'rejected ' + domain[1] + ' ' + domain[2] : 'rejected';
}
