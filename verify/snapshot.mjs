import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 94 || hash.digest('hex') !== '03963d6fa0c3cb99a6cfe2d31fcb4450e881b4365cbe75cdaab013c7c9a9e0f7') {
        throw Error('Unexpected site snapshot');
    }
}
