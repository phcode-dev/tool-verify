import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 8 || hash.digest('hex') !== '40295efdda9c7acc92fbde4a3841821d5b517d2fad4e4e0665c43d718888ded2') {
        throw Error('Unexpected site snapshot');
    }
}
