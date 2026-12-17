import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 139 || hash.digest('hex') !== 'd947ef9480579231d4bd087e7ad70885cddf6afadf240e310d7a3f4ea0dc5815') {
        throw Error('Unexpected site snapshot');
    }
}
