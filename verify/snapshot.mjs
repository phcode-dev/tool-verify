import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 93 || hash.digest('hex') !== '39c9fe35e9b22bc705e48de6b2fdecb876c8986fb668b5a57dc7a27e479d5c62') {
        throw Error('Unexpected site snapshot');
    }
}
