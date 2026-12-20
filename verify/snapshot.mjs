import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 95 || hash.digest('hex') !== 'd6f0bda9d211d182a8f9648f649ee07cc250fff6e9af72e910308fdc5c05b124') {
        throw Error('Unexpected site snapshot');
    }
}
