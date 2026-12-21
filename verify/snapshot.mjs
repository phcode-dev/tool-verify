import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 3 || hash.digest('hex') !== 'e5eac7bc1642a13c18915c962e7312ff3756c75e5911b4a19d535193e705f541') {
        throw Error('Unexpected site snapshot');
    }
}
