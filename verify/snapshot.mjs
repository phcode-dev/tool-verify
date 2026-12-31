import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 108 || hash.digest('hex') !== '3311db25058aab7005c6523ce25511b9253aea8f2f9a11343d2ea5f2980342bb') {
        throw Error('Unexpected site snapshot');
    }
}
