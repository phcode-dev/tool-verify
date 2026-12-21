import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 92 || hash.digest('hex') !== 'cdc8d5c509726f50315ff15a38bb7812dd7517f031664e20532e7d54c96e588e') {
        throw Error('Unexpected site snapshot');
    }
}
