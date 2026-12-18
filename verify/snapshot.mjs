import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 100 || hash.digest('hex') !== '0b2bcceaa40493a6d27c32e11fa3eeec68257ceeb1c4f30dcbd066600dfc98e0') {
        throw Error('Unexpected site snapshot');
    }
}
