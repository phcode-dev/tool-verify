import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 88 || hash.digest('hex') !== '2ad075a660d2d6a9f056528fdaf39b876e54577e06f0cdabb8e4363d0e582164') {
        throw Error('Unexpected site snapshot');
    }
}
