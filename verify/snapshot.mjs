import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 91 || hash.digest('hex') !== 'ea612d964e6fc23241aea854483e472794dcef05b3ad366a7b8f630398d7dff1') {
        throw Error('Unexpected site snapshot');
    }
}
