import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 92 || hash.digest('hex') !== '00a47b8f38033f6f347fad0c99cc08c9cb5e3e015c8055c17fc099d68755af0f') {
        throw Error('Unexpected site snapshot');
    }
}
