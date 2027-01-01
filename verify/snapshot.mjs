import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 108 || hash.digest('hex') !== '914dfe06c3a27f2c465d71bf5fde5a13705e1698b4a6390ba74f417d6a2cfcad') {
        throw Error('Unexpected site snapshot');
    }
}
