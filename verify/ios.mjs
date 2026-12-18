import { setTimeout as delay } from 'node:timers/promises';

// An accepted openurl command does not prove that Safari reached the server.
// Wait for its request. Never restart a test after the first visit.
export async function launchIOS(open, visited, sleep = delay) {
    for (let attempt = 0; attempt < 3 && !visited(); attempt++) {
        try {
            await open(attempt + 1);
        } catch {
            // The command may time out even after the browser has started.
        }
        // A cold simulator may still be opening Safari when the last command
        // exits. Wait for its first HTTP request without opening another tab.
        const waitMs = attempt === 2 ? 150000 : 20000;
        for (let elapsed = 0; elapsed < waitMs && !visited(); elapsed += 500) await sleep(500);
    }
    if (!visited()) throw Error('startup');
}
