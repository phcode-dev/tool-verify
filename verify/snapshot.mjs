import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 103 || hash.digest('hex') !== 'd2eee0414acb8ab37182c13f265de083dec0c13fe0e39c04ea7ed5f6a59aa587') {
        throw Error('Unexpected site snapshot');
    }
}
