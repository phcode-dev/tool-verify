import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 93 || hash.digest('hex') !== '61ce18b08fa6f7a032ec13945b8a8b9a3c1fa8defc16cf88bd5a64ce76cf47bc') {
        throw Error('Unexpected site snapshot');
    }
}
