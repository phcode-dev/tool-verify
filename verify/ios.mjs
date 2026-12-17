import { setTimeout as delay } from 'node:timers/promises';

// An accepted openurl command does not prove that Safari reached the server.
// Wait for its request. Never restart a test after the first visit.
export async function launchIOS(open, visited, sleep = delay) {
    for (let attempt = 0; attempt < 3 && !visited(); attempt++) {
        try {
            await open();
        } catch {
            // The command may time out even after the browser has started.
        }
        for (let tick = 0; tick < 40 && !visited(); tick++) await sleep(500);
    }
    if (!visited()) throw Error('startup');
}
