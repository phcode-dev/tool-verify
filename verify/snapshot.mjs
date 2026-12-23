import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 94 || hash.digest('hex') !== '8ae8c1961c19793055f52c666897cd4a78a00c58099abf7a9a419416e4aa263f') {
        throw Error('Unexpected site snapshot');
    }
}
