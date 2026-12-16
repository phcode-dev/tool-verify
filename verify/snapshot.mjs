import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 92 || hash.digest('hex') !== '80f7b01429bde86a1b19a6c4d4fee06ca4822a8f2f25b09ce6e9a3260c4fff1f') {
        throw Error('Unexpected site snapshot');
    }
}
