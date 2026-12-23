import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 101 || hash.digest('hex') !== 'd9f5783df872e83a817622692eaf2390df405637aa1d46a8f507333e037c93c9') {
        throw Error('Unexpected site snapshot');
    }
}
