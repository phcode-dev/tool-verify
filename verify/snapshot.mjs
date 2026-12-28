import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 109 || hash.digest('hex') !== '650b0eda041fb2db6545a47c106289dfa5c5bbd9144ccfde3bd3bbc9fa9ead4e') {
        throw Error('Unexpected site snapshot');
    }
}
