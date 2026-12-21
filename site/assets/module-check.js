import { increment } from './add.js';
self.onmessage = async ({ data }) => {
    const { scale } = await import('./scale.js');
    self.postMessage(scale(increment(data)));
};
