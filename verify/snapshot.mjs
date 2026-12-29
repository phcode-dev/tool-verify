import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 91 || hash.digest('hex') !== '89fc9c796105dd1bee0db92eabd99349084fc3cc0e9f422cdd46323ae346fe61') {
        throw Error('Unexpected site snapshot');
    }
}
