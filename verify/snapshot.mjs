import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 90 || hash.digest('hex') !== '28c7d505bd3af1d8079a9bdc56dc852f2d44b6594f3e71947cf6fd7db927f5ce') {
        throw Error('Unexpected site snapshot');
    }
}
