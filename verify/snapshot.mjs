import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 94 || hash.digest('hex') !== 'fa9d5a82a749100108dee865ca3c27c7e97ce08f1168392d90531a62d3909f9c') {
        throw Error('Unexpected site snapshot');
    }
}
