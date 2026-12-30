import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 147 || hash.digest('hex') !== 'd727b8830dcb34495e8e38d12503706eb46b7a7fe1a8cec84166056513de8dc0') {
        throw Error('Unexpected site snapshot');
    }
}
