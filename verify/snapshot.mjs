import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 118 || hash.digest('hex') !== '3e1d6f7056d50096eb1ebf2704ace851b7165869dc49771790d1754048c4b40c') {
        throw Error('Unexpected site snapshot');
    }
}
