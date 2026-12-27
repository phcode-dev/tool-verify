import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 93 || hash.digest('hex') !== '0dbf1d8384f7a86ed3df94583759eb8d76dcb171042547f428f0a948115e6b2c') {
        throw Error('Unexpected site snapshot');
    }
}
