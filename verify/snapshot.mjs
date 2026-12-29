import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 111 || hash.digest('hex') !== 'e738c628e487151f126a6a65447169723c0b0140435efcda436bc64f3794b15b') {
        throw Error('Unexpected site snapshot');
    }
}
