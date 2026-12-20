import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 88 || hash.digest('hex') !== '78ef1e4671798af170e7ab2ccb9649d1210e80a3d7b308b42f9d22014602b37d') {
        throw Error('Unexpected site snapshot');
    }
}
