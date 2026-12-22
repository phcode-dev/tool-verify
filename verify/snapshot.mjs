import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 145 || hash.digest('hex') !== 'd9275750d3350f1c0ebe82650c3fd1bbd35fb798bd441dbb82b8247dfe135196') {
        throw Error('Unexpected site snapshot');
    }
}
