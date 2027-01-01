import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 148 || hash.digest('hex') !== '6e8d66c604f1c1128f640cd5f7b97492d1a1ea8a065b5929a8610a4c1679f0b9') {
        throw Error('Unexpected site snapshot');
    }
}
