import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 96 || hash.digest('hex') !== '4abb042eb2f4e252dbf18dbbba4281041a92acb1b20e547b89e448dca8f02de1') {
        throw Error('Unexpected site snapshot');
    }
}
