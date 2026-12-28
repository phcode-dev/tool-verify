import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 99 || hash.digest('hex') !== 'ff8b415318394a44878b59c392514c1ce15bb770ed002c3615c4400041aeca9a') {
        throw Error('Unexpected site snapshot');
    }
}
