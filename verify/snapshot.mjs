import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 137 || hash.digest('hex') !== '0eb96b7891335d9402538e8882be3dd649d779457466ca96038be803835ca865') {
        throw Error('Unexpected site snapshot');
    }
}
