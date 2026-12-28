import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 92 || hash.digest('hex') !== 'da52acaac0672ff549cbba5ce32790d482f4f94c33398a2640a01e926013e09c') {
        throw Error('Unexpected site snapshot');
    }
}
