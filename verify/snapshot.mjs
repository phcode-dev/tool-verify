import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 116 || hash.digest('hex') !== '64040f63e7739f468169199f4db801be0d4dc98d7c45f1802150075227bf5dd8') {
        throw Error('Unexpected site snapshot');
    }
}
