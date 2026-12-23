import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 95 || hash.digest('hex') !== '1296b7bdaaabb9ee9b401e98c39e7f06d22fbeb819a5555a1fc26f9aa58de5dd') {
        throw Error('Unexpected site snapshot');
    }
}
