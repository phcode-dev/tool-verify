import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 196 || hash.digest('hex') !== 'e8e1300e93c7bd52c6f545c05905f5e2c467f0a4f246619294a3ee08443bd338') {
        throw Error('Unexpected site snapshot');
    }
}
