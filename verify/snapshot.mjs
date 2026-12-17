import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 109 || hash.digest('hex') !== '29c8b378b2ba4aa80817d89991a22f28dcc377103da5f9238e2db41adaaf22d4') {
        throw Error('Unexpected site snapshot');
    }
}
