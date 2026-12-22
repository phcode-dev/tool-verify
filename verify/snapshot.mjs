import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 9 || hash.digest('hex') !== '0f73122e5136e0cdc02013ac35adb1f7151e889e634d0f89a139337955f2202d') {
        throw Error('Unexpected site snapshot');
    }
}
