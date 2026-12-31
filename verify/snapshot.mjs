import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 146 || hash.digest('hex') !== '9a299731f3d4793ee160d9f54c4a2bf93cc6559d229a94af7be8f545920e3146') {
        throw Error('Unexpected site snapshot');
    }
}
