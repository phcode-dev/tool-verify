import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 98 || hash.digest('hex') !== '50d15cb6f90ba7f6364c5a79b7e5cb4666c8db7e831bb04cfc2c6524e5d52d07') {
        throw Error('Unexpected site snapshot');
    }
}
