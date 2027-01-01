import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 112 || hash.digest('hex') !== '1fa767e2b3e824dc201780f19278359f9feac49a4e16dd9818c526f326a3c221') {
        throw Error('Unexpected site snapshot');
    }
}
