import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 101 || hash.digest('hex') !== 'ffe89eb036e7321a47d7b81f8db01665a04cec806e3b3f9479a6744cf6e6d5ef') {
        throw Error('Unexpected site snapshot');
    }
}
