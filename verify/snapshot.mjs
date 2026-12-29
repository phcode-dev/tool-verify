import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 117 || hash.digest('hex') !== 'f36017e0036475bb66153d9a18d19ed3580a0fed2dcd6e7e6403515add57b0d6') {
        throw Error('Unexpected site snapshot');
    }
}
