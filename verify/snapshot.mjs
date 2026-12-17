import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 135 || hash.digest('hex') !== 'bf55008742e0eeea1ed9f7a8032f9e042f72e30b2f7c145a5770ced8fb0ccec0') {
        throw Error('Unexpected site snapshot');
    }
}
