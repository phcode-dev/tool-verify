import { setTimeout as delay } from 'node:timers/promises';

// Keep the ordinary deadline unless Safari is still advancing. The driver
// reports every eight cases. Never extend past the existing ten-minute cap.
export function safariDeadline(normal, lastProgress) {
    return Math.min(600000, Math.max(normal, lastProgress + 120000));
}

export const maxSimulatorOpens = 3;

// An accepted openurl command does not prove that Safari reached the server.
// Wait for its request. Never restart a test after the first visit.
export async function launchIOS(open, visited, sleep = delay) {
    let remaining = 190000;
    let refusals = 0;
    for (let attempt = 0; attempt < maxSimulatorOpens && !visited(); attempt++) {
        try {
            await open(attempt + 1);
        } catch (error) {
            // A timed-out command may still be opening Safari.
            if (!error?.killed) refusals++;
        }
        // If neither early request was accepted, reserve the last launch for
        // later in the same startup window. Continue watching for a visit.
        const waitMs = attempt === maxSimulatorOpens - 1 ? remaining : refusals === 2 ? 100000 : 20000;
        remaining -= waitMs;
        for (let elapsed = 0; elapsed < waitMs && !visited(); elapsed += 500) await sleep(500);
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
