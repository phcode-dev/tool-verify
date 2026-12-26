import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 101 || hash.digest('hex') !== '6ff29446f8db48aaba9784dc55a25371be4320eda981d8c9392b56ed803935f0') {
        throw Error('Unexpected site snapshot');
    }
}
