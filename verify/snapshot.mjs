import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 97 || hash.digest('hex') !== 'c7ca8bd36ccc097b76c073451523b6618ddfde4dd97aeb6c6b1c2af48192ec8a') {
        throw Error('Unexpected site snapshot');
    }
}
