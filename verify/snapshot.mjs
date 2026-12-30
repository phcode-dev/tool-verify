import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 95 || hash.digest('hex') !== '0fd51a9c34fa7aa6eb4d53ff3a164e5af89aca5e20ff586b7687b2b3b8199d81') {
        throw Error('Unexpected site snapshot');
    }
}
