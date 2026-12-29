import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 95 || hash.digest('hex') !== '8170b20cf7992133b2856e71045ec1524f7dabb60152ba4e6f2c744d4bedca3b') {
        throw Error('Unexpected site snapshot');
    }
}
