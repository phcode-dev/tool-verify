import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 96 || hash.digest('hex') !== 'adbb3a07b7edf36f89d6bb6ad8d5f813f13efe27d1d483165d5a0e556a0fc8f7') {
        throw Error('Unexpected site snapshot');
    }
}
