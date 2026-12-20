import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 88 || hash.digest('hex') !== '68d5e40f61888a299eb2d539220807ec3d02dffac5064a538fb4132722e213ee') {
        throw Error('Unexpected site snapshot');
    }
}
