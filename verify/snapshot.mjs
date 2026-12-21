import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 89 || hash.digest('hex') !== 'fe0677b12d53488683cafae4affe9e90bfc12b5e2e12e64f552bf474baab0417') {
        throw Error('Unexpected site snapshot');
    }
}
