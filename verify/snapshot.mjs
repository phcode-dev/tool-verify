import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 93 || hash.digest('hex') !== '2ebb0fb547c98734e4e297a484befee5e4cfacdd7ea86c9d79a1ec487db3f2fe') {
        throw Error('Unexpected site snapshot');
    }
}
