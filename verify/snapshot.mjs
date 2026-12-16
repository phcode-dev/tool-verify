import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 107 || hash.digest('hex') !== '5490227bb75f5af16ade566c00aa71e842f7652a6eb81963a6d2cd0c8fad0e93') {
        throw Error('Unexpected site snapshot');
    }
}
