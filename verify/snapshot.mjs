import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 137 || hash.digest('hex') !== '685f3d5556d76747cbde6a3944e3197d9bf9af89a2438a59c2f1a40d0e5ff7f1') {
        throw Error('Unexpected site snapshot');
    }
}
