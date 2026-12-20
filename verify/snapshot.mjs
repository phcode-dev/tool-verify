import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 91 || hash.digest('hex') !== 'c90686defd55dcfcc4fc28639373b1ff8a16cf048f679211d45914aed199f4e1') {
        throw Error('Unexpected site snapshot');
    }
}
