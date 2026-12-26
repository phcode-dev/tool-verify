import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 97 || hash.digest('hex') !== 'd71c92abd7fa662c4f88e5e42c2061bbe7c20e0734eb0b2e02cd3028522b5804') {
        throw Error('Unexpected site snapshot');
    }
}
