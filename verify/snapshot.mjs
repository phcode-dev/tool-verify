import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 100 || hash.digest('hex') !== 'fa480792bcac2bf5d407f54ed64d1617c84c1ff661c538267179d20dbf7825e2') {
        throw Error('Unexpected site snapshot');
    }
}
