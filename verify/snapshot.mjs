import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 100 || hash.digest('hex') !== 'cdad4ce6cf9ef8d8c750e97d4142d273092f1936ae05ff31552bffe8d845b80a') {
        throw Error('Unexpected site snapshot');
    }
}
