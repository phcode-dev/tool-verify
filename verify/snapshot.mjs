import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 144 || hash.digest('hex') !== 'bf6f7c7a84c313142b5938db830fb271de559e3a66c4a0f2dc80aaa9841f8a6c') {
        throw Error('Unexpected site snapshot');
    }
}
