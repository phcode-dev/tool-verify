import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 194 || hash.digest('hex') !== 'fa0bdef7e3801f128600bacedda502ac9e2640e073e99b059361e29f81d4b1c4') {
        throw Error('Unexpected site snapshot');
    }
}
