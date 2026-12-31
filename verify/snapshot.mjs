import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 93 || hash.digest('hex') !== 'c39e1c4f1820e57e266fd023b51d884b7c432ab9f421f6f2941f14cd84c8aa61') {
        throw Error('Unexpected site snapshot');
    }
}
