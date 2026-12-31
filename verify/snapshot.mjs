import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 97 || hash.digest('hex') !== '54daf183d6d21fd31075b7348ca4e1fcaf95ff3cb4decdbb8975619d3d09fb9c') {
        throw Error('Unexpected site snapshot');
    }
}
