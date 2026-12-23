import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 97 || hash.digest('hex') !== '1bdc14c85922f71a373db5bb747662d1c95c16b00f8ddbb599d5f2d51fb45c96') {
        throw Error('Unexpected site snapshot');
    }
}
