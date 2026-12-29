import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 94 || hash.digest('hex') !== 'e052e58c75e248d57834787318653c52d6dcaa699527b215c9960558e82e5384') {
        throw Error('Unexpected site snapshot');
    }
}
