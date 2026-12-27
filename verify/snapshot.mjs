import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 144 || hash.digest('hex') !== '2df0de6617692958cf914c5f3d305bc73fcababbe1e408e9ac8a9bda7d7da56e') {
        throw Error('Unexpected site snapshot');
    }
}
