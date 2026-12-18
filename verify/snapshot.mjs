import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 90 || hash.digest('hex') !== 'b1b70249bfe8fb54be69dfaaf5e52638a88699aecbe2975c2f4ddca0ed4d7b70') {
        throw Error('Unexpected site snapshot');
    }
}
