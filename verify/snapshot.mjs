import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 88 || hash.digest('hex') !== '22bf82cca936f619654db687c59c2ef1401f8b0b90bf3edd411e7e62785e8d47') {
        throw Error('Unexpected site snapshot');
    }
}
