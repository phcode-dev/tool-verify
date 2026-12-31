import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 115 || hash.digest('hex') !== '14252d37cbd82d92b63644bbe8ddd25ecad1547dc2559920fe3b5b6566580cbd') {
        throw Error('Unexpected site snapshot');
    }
}
