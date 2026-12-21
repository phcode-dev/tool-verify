import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 89 || hash.digest('hex') !== '2b6f31a475d17374e7ea532025dcc3cda38f80a4c67d86aaf8f339dc843e6bc8') {
        throw Error('Unexpected site snapshot');
    }
}
