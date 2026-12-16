import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 107 || hash.digest('hex') !== '4d034bf5501d75b13738bc8dd87b819b1916032e6d7551121bf22f7ebff6e49e') {
        throw Error('Unexpected site snapshot');
    }
}
