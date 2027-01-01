import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 96 || hash.digest('hex') !== 'e5bd45f4f317b509580ab21bb791340913b2c11afb9e5d9ffc59a6b6f9be3b25') {
        throw Error('Unexpected site snapshot');
    }
}
