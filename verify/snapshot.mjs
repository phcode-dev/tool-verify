import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 94 || hash.digest('hex') !== 'd4fc663a647e19ecc70f04d75cec0d3e614dae5fb25f3f85601d275f098f1234') {
        throw Error('Unexpected site snapshot');
    }
}
