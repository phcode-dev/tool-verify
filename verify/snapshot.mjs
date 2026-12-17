import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 135 || hash.digest('hex') !== '50fdf0c3b494f8aee6dde0784627c225a89d4ac78c5abd2f48723c8cbadb870c') {
        throw Error('Unexpected site snapshot');
    }
}
