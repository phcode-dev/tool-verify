import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 97 || hash.digest('hex') !== 'a955684b9afaef876c2663be45cce970751d5a9e6b5f1df65a5d6c098fa8ef87') {
        throw Error('Unexpected site snapshot');
    }
}
