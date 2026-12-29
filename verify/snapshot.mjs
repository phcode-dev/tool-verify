import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 93 || hash.digest('hex') !== 'de2f4f4c86f3ebba97f7b024aee6d5243a761d0d69fa330fa90486523c0af53b') {
        throw Error('Unexpected site snapshot');
    }
}
