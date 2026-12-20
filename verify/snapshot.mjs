import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 88 || hash.digest('hex') !== '6cf9ef134f7dbe8914ca52d4573290d1babeb8f68933b81acdb3b5fb2face4a5') {
        throw Error('Unexpected site snapshot');
    }
}
