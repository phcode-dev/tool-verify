import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 119 || hash.digest('hex') !== '06755d80735608c36342c021e3ca54d3022cb9fae636132a052d5f1e232d0157') {
        throw Error('Unexpected site snapshot');
    }
}
