import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 95 || hash.digest('hex') !== '2f3b4da4e35ba042dd15ed8180c75b86b0a16af22b8f763522af7c290e2f9090') {
        throw Error('Unexpected site snapshot');
    }
}
