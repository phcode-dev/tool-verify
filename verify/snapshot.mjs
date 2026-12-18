import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 96 || hash.digest('hex') !== 'ef23f8e76d74977e789b3c502eab6b7b2cea4f484c1752bd0a38dcc911885483') {
        throw Error('Unexpected site snapshot');
    }
}
