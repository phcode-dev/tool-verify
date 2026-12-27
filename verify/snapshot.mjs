import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 98 || hash.digest('hex') !== '8c96415dcadde7c5aea531a3fc3ca2f7996b1dfee0a0b02b84b45f4d1c56d4c1') {
        throw Error('Unexpected site snapshot');
    }
}
