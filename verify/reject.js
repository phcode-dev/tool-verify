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
const requestBytes=self.fetch.bind(self);
self.fetch=(input,options)=>{
    const file=new URL(input.url||input,self.location.href);
    if(file.pathname.endsWith('.wasm')) self.postMessage({probe:'codec',sameOrigin:file.origin===self.location.origin});
    return requestBytes(input,options);
};
