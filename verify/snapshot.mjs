import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 96 || hash.digest('hex') !== 'b17396d3192520696880c5c29898349464478ded37e05eb2dd7a351f0b43c1f7') {
        throw Error('Unexpected site snapshot');
    }
}
