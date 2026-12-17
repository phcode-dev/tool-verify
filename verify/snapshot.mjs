import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 90 || hash.digest('hex') !== 'ea3f02e5be3b8d5fc4a28a15bd839f301859cad67829f767f1623f84644f5d4d') {
        throw Error('Unexpected site snapshot');
    }
}
