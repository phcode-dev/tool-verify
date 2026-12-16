import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 3 || hash.digest('hex') !== '9e07ba66f3a64eca2d084da09074d30bff5d088c21c64707a7427fb91ded8e41') {
        throw Error('Unexpected site snapshot');
    }
}
