import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 135 || hash.digest('hex') !== '657deb476630ed3ab560637f7a807c68c3a8f2b87049234362f7aac634631f67') {
        throw Error('Unexpected site snapshot');
    }
}
