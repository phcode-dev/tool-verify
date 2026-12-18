import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 92 || hash.digest('hex') !== 'f340ed65d1f8a1e1a3659db2dc8b163c335756827cfabac8ae3d8f5f3ff47285') {
        throw Error('Unexpected site snapshot');
    }
}
