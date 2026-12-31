import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 101 || hash.digest('hex') !== '6f87b8b8467d20fbde5ca4d9ae4be96851f42636ca5280c33e314b45bafe9611') {
        throw Error('Unexpected site snapshot');
    }
}
