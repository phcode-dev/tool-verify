import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 143 || hash.digest('hex') !== '39118d8e54d58d58fe8db10fa71ab90cdab3c95c73f8eda0172317fdc697749a') {
        throw Error('Unexpected site snapshot');
    }
}
