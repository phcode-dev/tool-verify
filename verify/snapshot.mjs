import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 96 || hash.digest('hex') !== 'ba58c3f8ef34f78baabe20c7819f7d13a4a2fcd42e876a4fa523895a06336393') {
        throw Error('Unexpected site snapshot');
    }
}
