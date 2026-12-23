import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 97 || hash.digest('hex') !== 'aff23639c91b308b65aae774c528de9ecf7b7fd67844160867eb8798d4f26bc0') {
        throw Error('Unexpected site snapshot');
    }
}
