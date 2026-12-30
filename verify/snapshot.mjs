import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 96 || hash.digest('hex') !== '2d82cf23b1bf7df9dbc4985e36e133e307870bc5c5b5b726344c5fb43c16bfcd') {
        throw Error('Unexpected site snapshot');
    }
}
