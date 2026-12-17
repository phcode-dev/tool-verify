import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 4 || hash.digest('hex') !== 'f7cc4fed8ec47dd46cbf20f186fc7ff63fcf4ad7f5f781285ce840b9b275c804') {
        throw Error('Unexpected site snapshot');
    }
}
