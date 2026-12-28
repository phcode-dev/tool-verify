// Only enabled for the loopback runner's pinned raster worker.
const nativeWrite=OffscreenCanvas.prototype.convertToBlob;
OffscreenCanvas.prototype.convertToBlob=async function(options) {
    const type=options?.type||'image/png';
    if(type==='image/png'||type==='image/jpeg') {
        self.postMessage({probe:'no-native',type});
        throw new DOMException('Test canvas','EncodingError');
    }
    return nativeWrite.call(this,options);
};

// Simulate a missing Display P3 ImageData constructor for the software test.
const BrowserPixels=self.ImageData;
self.ImageData=class extends BrowserPixels {
    constructor(...args) {
        if(args.at(-1)?.colorSpace==='display-p3') {
            self.postMessage({probe:'no-native',type:'display-p3'});
            throw new TypeError('Unavailable test color space');
        }
        super(...args);
    }
};
