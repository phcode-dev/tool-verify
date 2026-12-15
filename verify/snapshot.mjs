import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 90 || hash.digest('hex') !== '9c7451bc5c572b1a0310e499fd05acdc7eb0d79f022178456c331ad56f977926') {
        throw Error('Unexpected site snapshot');
    }
}
