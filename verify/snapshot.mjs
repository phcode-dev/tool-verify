import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 96 || hash.digest('hex') !== '1c211b3af31e38d9b7bdcbc95cdc3680570ea907fdd29c383ee1b3584120d839') {
        throw Error('Unexpected site snapshot');
    }
}
