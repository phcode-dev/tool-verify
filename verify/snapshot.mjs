import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 110 || hash.digest('hex') !== '939f70c5ff7cfd7310a82699d59aeda3f7da22c28d1253be576ef516931ca631') {
        throw Error('Unexpected site snapshot');
    }
}
