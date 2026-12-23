import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 97 || hash.digest('hex') !== '80e402c42fdf130f5d362d2f0aa51573b9ae6021b8917eeddc575d82fb02d9fd') {
        throw Error('Unexpected site snapshot');
    }
}
