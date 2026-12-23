import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 119 || hash.digest('hex') !== 'f3badbac9490f7be25fe6dbc9941f6bb7a50204990d77c4d74c181b10b038e18') {
        throw Error('Unexpected site snapshot');
    }
}
