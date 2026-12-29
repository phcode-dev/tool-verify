import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 105 || hash.digest('hex') !== '6548098a593b41b30b02dd5c75fa08190687e63512bd08574ab7e348d1b1e96d') {
        throw Error('Unexpected site snapshot');
    }
}
