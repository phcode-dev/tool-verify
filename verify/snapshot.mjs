import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 101 || hash.digest('hex') !== '7c4d98a029b7b1d22b987173593e6436bc25e02f866fe8a528468eac5a069bd5') {
        throw Error('Unexpected site snapshot');
    }
}
