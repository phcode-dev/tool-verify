import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 139 || hash.digest('hex') !== '0de529af0549a8c3348ec488dc74d50c39236ff3ec7a186de2b2e6ff18d89bb4') {
        throw Error('Unexpected site snapshot');
    }
}
