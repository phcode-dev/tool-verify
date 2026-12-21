import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 89 || hash.digest('hex') !== 'b14b7ab492e2c68d1a280f1219d104cee9a6ae500ef145a4c5dad1787676be5e') {
        throw Error('Unexpected site snapshot');
    }
}
