import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 112 || hash.digest('hex') !== '27a25e53d87136d0ad0d539137c766c5f0616bc910f555c6d1fc8859d1a4da4a') {
        throw Error('Unexpected site snapshot');
    }
}
