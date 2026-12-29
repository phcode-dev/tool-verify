import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 100 || hash.digest('hex') !== '89a55e5062e55ea42d99c67d1112cfffa31c74da4ead71770d3e3559b3741146') {
        throw Error('Unexpected site snapshot');
    }
}
