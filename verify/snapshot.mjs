import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 96 || hash.digest('hex') !== '4b3f6672e7afbd2c8e306c68f4a105bf44e28286dfbb01dd610d9e1bcefb4150') {
        throw Error('Unexpected site snapshot');
    }
}
