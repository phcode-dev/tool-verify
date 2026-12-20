import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 89 || hash.digest('hex') !== '9cf3fbd7a0fc3572a17659a13048c5be16390c64a566b6dc4be81adca986fcf0') {
        throw Error('Unexpected site snapshot');
    }
}
