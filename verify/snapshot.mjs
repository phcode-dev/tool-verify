import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 90 || hash.digest('hex') !== 'f101966669c71bec030e46194c79503d6f0b0e13ea2e794bc6a7d94246dac07f') {
        throw Error('Unexpected site snapshot');
    }
}
