import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 92 || hash.digest('hex') !== '9c25fbeae7c5e643f047fad075067e96b559fbb8268f84848581648440619d9c') {
        throw Error('Unexpected site snapshot');
    }
}
