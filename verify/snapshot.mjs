import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 89 || hash.digest('hex') !== '2d1d68046351e29ed1b5a60bc47f25fef24340b1ee0e329237edfd2abf328e14') {
        throw Error('Unexpected site snapshot');
    }
}
