import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 99 || hash.digest('hex') !== 'c5b14a698b4f4eda54c2f181d62cc0374001e8a6fc032023bad20d4ff7e776f7') {
        throw Error('Unexpected site snapshot');
    }
}
