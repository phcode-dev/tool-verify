import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 93 || hash.digest('hex') !== 'a2593b48c5148dabd2800ff4aabcab392c28117e0d03c0ef3522c7d1ce8ad288') {
        throw Error('Unexpected site snapshot');
    }
}
