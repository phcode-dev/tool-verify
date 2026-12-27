import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 117 || hash.digest('hex') !== '5f5668c35d27a8977d6514e3ada4bc9fbb90596819eb0c11467ca0326b4d50cb') {
        throw Error('Unexpected site snapshot');
    }
}
