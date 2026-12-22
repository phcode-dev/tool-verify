import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 98 || hash.digest('hex') !== '5c747cb8852d3fc5b0ec6a6c064468f3b04cc0091986aa1a64f2bf8fe1ce42f3') {
        throw Error('Unexpected site snapshot');
    }
}
