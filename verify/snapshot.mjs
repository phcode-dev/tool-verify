import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 109 || hash.digest('hex') !== 'e58c2bd29e20c428e4f10a86ddbc24eb6107f12c4eee1e9a6738bbeded93d137') {
        throw Error('Unexpected site snapshot');
    }
}
