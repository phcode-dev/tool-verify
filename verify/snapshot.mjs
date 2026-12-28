import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 145 || hash.digest('hex') !== '034d80ca222ea09b9f4030f407b82a9b72e74781c988e83aa6afbf79590c6921') {
        throw Error('Unexpected site snapshot');
    }
}
