import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 95 || hash.digest('hex') !== 'a2a931f9491c69e3b4e9961ba91bd80b9225c96cdec2d12330108ab25cc14f6b') {
        throw Error('Unexpected site snapshot');
    }
}
