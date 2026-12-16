import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 103 || hash.digest('hex') !== '1363d49961083462000db817da4db35d831ad3bae1134515a76c601dc0e87051') {
        throw Error('Unexpected site snapshot');
    }
}
