import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 103 || hash.digest('hex') !== 'a9012a2bcaa35148e574d0750c0e3df7851453da0190d9a436b5f09c1440d00f') {
        throw Error('Unexpected site snapshot');
    }
}
