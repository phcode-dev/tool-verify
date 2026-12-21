import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 144 || hash.digest('hex') !== '45921f1edc1ed358c9b328232cd8c6121442a85dc11ea72f94b0b00dbcf90582') {
        throw Error('Unexpected site snapshot');
    }
}
