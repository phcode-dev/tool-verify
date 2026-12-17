import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 109 || hash.digest('hex') !== '0f6ef68a324f62ecb9190aeb71bcecd2b83d807cc8477de0cd7cc647b84e628b') {
        throw Error('Unexpected site snapshot');
    }
}
