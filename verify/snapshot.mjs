import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 195 || hash.digest('hex') !== 'c0cca8cd67352d181d3a85ff793f342bb9df9a0562e77a42f09836952b3350f8') {
        throw Error('Unexpected site snapshot');
    }
}
