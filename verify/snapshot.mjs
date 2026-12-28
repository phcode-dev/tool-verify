import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 93 || hash.digest('hex') !== '447ea4c6a53114fad88fd64245a620aa19c6b51d133e4e9ac329099b14836aea') {
        throw Error('Unexpected site snapshot');
    }
}
