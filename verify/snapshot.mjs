import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 117 || hash.digest('hex') !== '42affcf8ebc942c6a75e21f9b2c1276a413764ec3ff76962aa5f25d066020cbc') {
        throw Error('Unexpected site snapshot');
    }
}
