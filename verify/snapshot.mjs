import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 95 || hash.digest('hex') !== '4ff5a7277c138c1d494edf560f4b079ac9b88d578d4c3a38e51a2919a87c50d8') {
        throw Error('Unexpected site snapshot');
    }
}
