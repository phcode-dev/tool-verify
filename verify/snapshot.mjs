import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 96 || hash.digest('hex') !== 'a48eacb282b4c901156c9b5025030dffe4c964bfcdda7bba4b41b6c5dcf39a60') {
        throw Error('Unexpected site snapshot');
    }
}
