import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 92 || hash.digest('hex') !== '9bb6304f6fa302f37f7fd4f5deecd32123097c8e4c71b3c739ada26a9f18b40b') {
        throw Error('Unexpected site snapshot');
    }
}
