import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 195 || hash.digest('hex') !== '76a25418489479ccf606828088e9a0260840fe37824a3af4c029418ddac4386c') {
        throw Error('Unexpected site snapshot');
    }
}
