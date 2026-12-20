import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 139 || hash.digest('hex') !== '1e013964da1a7bf1d2ac15f19d780b912e5cbd52b61b0d4e1ce35a2988c7a626') {
        throw Error('Unexpected site snapshot');
    }
}
