import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 93 || hash.digest('hex') !== 'f6bb47cd2d9a29469ce041b25d9b9608a37be71ded44cc747e36934bf7f82cf0') {
        throw Error('Unexpected site snapshot');
    }
}
