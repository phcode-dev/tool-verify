import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 110 || hash.digest('hex') !== '913c8a6d5e75dfacf9a67c5f06225605e1c0d881059eaa00d87b48c740413b92') {
        throw Error('Unexpected site snapshot');
    }
}
