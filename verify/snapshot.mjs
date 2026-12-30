import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 139 || hash.digest('hex') !== 'b215289280f416f2dbfce84f3663fc18e5507c7b80201e9f05ba2a3c33fc7513') {
        throw Error('Unexpected site snapshot');
    }
}
