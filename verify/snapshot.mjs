import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 119 || hash.digest('hex') !== '5ff8014671c9a92f59c85b249ae5fffcd0bd09979b9d08a5d542ddae69649d3a') {
        throw Error('Unexpected site snapshot');
    }
}
