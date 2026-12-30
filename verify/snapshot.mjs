import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 94 || hash.digest('hex') !== '1618c2a74e7e2b4e7512df646f5f5dc0f2c5fa1a8cecb131c53cb448a637ef5f') {
        throw Error('Unexpected site snapshot');
    }
}
