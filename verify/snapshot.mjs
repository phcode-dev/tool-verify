import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 112 || hash.digest('hex') !== '0fd9a51b8718096ce9d8be70f995bef2929e5034bac7d6c4324cd35fd876689c') {
        throw Error('Unexpected site snapshot');
    }
}
