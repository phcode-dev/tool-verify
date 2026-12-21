import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 97 || hash.digest('hex') !== '6a439e025d9591bdbe2481fc46929af520a2c4d8ebd8677386c8c0a735dd0608') {
        throw Error('Unexpected site snapshot');
    }
}
