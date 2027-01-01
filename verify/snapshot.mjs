import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 149 || hash.digest('hex') !== '3a40576cabd1724ad83b9a82e5cef78dbd59c355b5a282de1e71ad3f159d71f8') {
        throw Error('Unexpected site snapshot');
    }
}
