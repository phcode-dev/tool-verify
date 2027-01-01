import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 110 || hash.digest('hex') !== '79b55e8420c38530c0f511d9653f9df7154382a6c9cbb3a0d2909e9e52769708') {
        throw Error('Unexpected site snapshot');
    }
}
