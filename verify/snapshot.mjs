import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 104 || hash.digest('hex') !== 'f6864bca37b7f604be07aa2e16a95e1633ca3ea0b06e9ff2437e2a55ce08816a') {
        throw Error('Unexpected site snapshot');
    }
}
