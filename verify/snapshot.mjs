import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 119 || hash.digest('hex') !== '0bec05de7577984f8a75ec81680ff3c3a1cb76ec540c2cb9bd1e86c73c4bc2e8') {
        throw Error('Unexpected site snapshot');
    }
}
