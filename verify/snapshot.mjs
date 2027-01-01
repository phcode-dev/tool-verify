import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 110 || hash.digest('hex') !== '65a9c703a8473102f31cbad536b4392c2c8fbd4bcf43f6441bbeb92e1360b0bd') {
        throw Error('Unexpected site snapshot');
    }
}
