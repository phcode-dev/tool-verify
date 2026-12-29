import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 90 || hash.digest('hex') !== 'e492a7ac75ad749150d8d1b11373a07b116e067ae6a3b7276e97f5fbe7678a0f') {
        throw Error('Unexpected site snapshot');
    }
}
