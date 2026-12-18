import { createHash } from 'node:crypto';

// Pin both the public URL paths and the exact bytes served at those paths.
export function checkSnapshot(files) {
    const hash = createHash('sha256');
    for (const path of [...files.keys()].sort()) {
        hash.update(path.slice(1)).update('\0');
        hash.update(createHash('sha256').update(files.get(path)).digest());
    }
    if (files.size !== 89 || hash.digest('hex') !== '1620ad27f495fd4130b76cbfacee3390dacddb6f340343c0cbaa9b2ecf4cf8ec') {
        throw Error('Unexpected site snapshot');
    }
}
