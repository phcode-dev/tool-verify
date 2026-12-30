import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 137 || hash.digest('hex') !== 'b2420b904627e82179e672b37e650e6d116474872e7587a453ebfa9ffe5f5025') {
        throw Error('Unexpected site snapshot');
    }
}
