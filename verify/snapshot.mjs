import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 91 || hash.digest('hex') !== '69c6af02e21617f402d596df567d7aa24e3af48f17f0fb67f0c806b3a78bc2d3') {
        throw Error('Unexpected site snapshot');
    }
}
