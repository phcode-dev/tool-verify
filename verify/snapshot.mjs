import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 117 || hash.digest('hex') !== '82e385a5a8acc30388e2475edff3cd944317651f744454dcf797e5d08bdf6d62') {
        throw Error('Unexpected site snapshot');
    }
}
