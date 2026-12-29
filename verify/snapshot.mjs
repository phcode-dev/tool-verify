import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 104 || hash.digest('hex') !== '8efaede5471872c35868c0ebb82399f6d2383948f90e61d1a539fb1c9ddde947') {
        throw Error('Unexpected site snapshot');
    }
}
