import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 95 || hash.digest('hex') !== '17802d44c0d5c279ab9ea043d0e0115c5ce284c57416c6ca1af8a0daa3bacb38') {
        throw Error('Unexpected site snapshot');
    }
}
