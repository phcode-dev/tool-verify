import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 5 || hash.digest('hex') !== '87f87ef87abbd69ca45ba242c1a3768a59bea90a9a4ca1d8543da27e9c6b9ea6') {
        throw Error('Unexpected site snapshot');
    }
}
