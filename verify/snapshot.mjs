import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 118 || hash.digest('hex') !== '236056284e7b03f3b368fa2b4de9f450c43dd006a784ebda3271ec8bbf70eb58') {
        throw Error('Unexpected site snapshot');
    }
}
