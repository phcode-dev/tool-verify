import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 139 || hash.digest('hex') !== '765b2fc2659bf07de1a51bbebd84775d7a056868762e7090b29eb26c6b5a7fa7') {
        throw Error('Unexpected site snapshot');
    }
}
