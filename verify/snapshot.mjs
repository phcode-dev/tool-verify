import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 92 || hash.digest('hex') !== 'b6b69b2526e3cd4df4f5d280011a4022c317dcfa1d1c71f573e73cd286b28f98') {
        throw Error('Unexpected site snapshot');
    }
}
