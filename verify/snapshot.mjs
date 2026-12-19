import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 97 || hash.digest('hex') !== '58e47cc67b7bd764bf200e41313f825113842bd7b563e64e5b47dfecc6f8fa8d') {
        throw Error('Unexpected site snapshot');
    }
}
