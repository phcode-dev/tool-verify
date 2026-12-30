import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 194 || hash.digest('hex') !== '5db6a6c22345516fe4b12583e048532a978a98123fefb1083917330943a307c9') {
        throw Error('Unexpected site snapshot');
    }
}
