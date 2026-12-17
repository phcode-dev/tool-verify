import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 4 || hash.digest('hex') !== '2cd4cf5f1c8d03c1d9cb082a7e65c83f01033bd02e61dd5467b34ac2e3665beb') {
        throw Error('Unexpected site snapshot');
    }
}
