import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 94 || hash.digest('hex') !== 'aa23860b14da911d3b976f1839d70e5bb6d115f027b1176687bc46fbc7cd3dd6') {
        throw Error('Unexpected site snapshot');
    }
}
