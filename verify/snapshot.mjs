import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 110 || hash.digest('hex') !== 'e0130784914292c02a140d4ba43a6f95edc27ff0323546946a5e3e91d331f873') {
        throw Error('Unexpected site snapshot');
    }
}
