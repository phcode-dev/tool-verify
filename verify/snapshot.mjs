import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 109 || hash.digest('hex') !== 'c55036b82e3458e53bc6e20a8af9911f23da6888f1b8025c41bc26457f6ab3ef') {
        throw Error('Unexpected site snapshot');
    }
}
