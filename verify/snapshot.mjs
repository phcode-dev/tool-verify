import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 89 || hash.digest('hex') !== '8138cbe6af1c2a74e47a542e6fcd8d4194d80d9fbf439adad2ad484b7ec54a2c') {
        throw Error('Unexpected site snapshot');
    }
}
