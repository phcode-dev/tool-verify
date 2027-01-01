import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 110 || hash.digest('hex') !== '2423c657af9d57c4c7ee6c6cfdad8d777fd057f46e53a9f0526d890b5bc8a015') {
        throw Error('Unexpected site snapshot');
    }
}
