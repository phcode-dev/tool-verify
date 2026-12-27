import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 98 || hash.digest('hex') !== '57602c0fa7ba38526088950c48e5514fe2f6701fd31dfc6fa6e7cc2d984afc0a') {
        throw Error('Unexpected site snapshot');
    }
}
