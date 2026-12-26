import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 95 || hash.digest('hex') !== '41f8fd90feb73bd48a68aa565bf3c2ea1fc836fbd245c373f2a2eec16490da3a') {
        throw Error('Unexpected site snapshot');
    }
}
