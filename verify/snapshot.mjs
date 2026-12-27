import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 90 || hash.digest('hex') !== 'f7f1b80804c7c92dee607acdea89aa9f36504e2cb512625847e06ea7bb2ae9a7') {
        throw Error('Unexpected site snapshot');
    }
}
