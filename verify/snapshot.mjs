import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 93 || hash.digest('hex') !== '018c60d74780d8bb3bee8cf8d8e3f7886fd3936337ff42bfcbe93db3d529ef42') {
        throw Error('Unexpected site snapshot');
    }
}
