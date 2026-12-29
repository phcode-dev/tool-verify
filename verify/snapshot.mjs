import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 115 || hash.digest('hex') !== '339d23413d4055a7c0d4f10b581189870335b4d1ce035a5f967b4422a5bc3884') {
        throw Error('Unexpected site snapshot');
    }
}
