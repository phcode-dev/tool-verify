import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 114 || hash.digest('hex') !== '4ab5edd29cc55581a8aa4c54b2a80e0278a95624763309ac45f4db6414175a24') {
        throw Error('Unexpected site snapshot');
    }
}
