import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 94 || hash.digest('hex') !== '8fde9fb9193d27e16b533174a31f9fb8fadbe512c2782fb26dd348ea74e3802d') {
        throw Error('Unexpected site snapshot');
    }
}
