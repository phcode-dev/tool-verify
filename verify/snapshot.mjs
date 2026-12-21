import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 96 || hash.digest('hex') !== '10b2af37562bd19c29c217b3b3f1cd842960e21a0562ac231e8d7a56addf1e59') {
        throw Error('Unexpected site snapshot');
    }
}
