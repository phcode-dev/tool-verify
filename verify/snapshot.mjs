import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 97 || hash.digest('hex') !== 'ec026b6a695432a4c55eb1975e2e9333c7234342a578cdabbec3604d5d718c0c') {
        throw Error('Unexpected site snapshot');
    }
}
