import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 117 || hash.digest('hex') !== '2262416874d276a1c28955c1f0ae64a66fc55e1737cdd2a16d8606f88a65b263') {
        throw Error('Unexpected site snapshot');
    }
}
