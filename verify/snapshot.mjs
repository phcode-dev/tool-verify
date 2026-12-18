import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 109 || hash.digest('hex') !== 'e863b83943c58f447cee62bf839d3c43f7608f2e3ea4b73f5a6e1f655c51998c') {
        throw Error('Unexpected site snapshot');
    }
}
