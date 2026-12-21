import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 91 || hash.digest('hex') !== '805b5ae7b5ce9b96e8989e8e49dcaa0e09b46a30de90f8f9e20a308e777ee416') {
        throw Error('Unexpected site snapshot');
    }
}
