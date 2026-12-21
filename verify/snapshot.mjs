import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 144 || hash.digest('hex') !== 'e22683bb046d4eb56ddfdbf3e4da01dc978246a9bf7161993d9ccf5effcf1ca4') {
        throw Error('Unexpected site snapshot');
    }
}
