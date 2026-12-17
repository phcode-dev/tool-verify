import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 100 || hash.digest('hex') !== '00b044380985ccccf7c03c907e4a14e23ef7a9b509f53fcd6ffc81c234a7e415') {
        throw Error('Unexpected site snapshot');
    }
}
