import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 90 || hash.digest('hex') !== '31771d43a979c056e5f6a43142f7476f6af47cfbf0d2578e6a7ea8fffd901e63') {
        throw Error('Unexpected site snapshot');
    }
}
