const files=["/assets/image-converter-worker-Du7A74x2.js","/assets/image-converter-contract-CzL4jBrJ.js","/assets/canvas-png-pixels-DfUppviy.js","/assets/encode-Bzg3-iJR.js","/assets/image-converter-webp-CxXOWVZo.js","/assets/image-converter-heic-3cEzO-V1.js","/assets/__vite-browser-external-B9Vix4NB.js","/assets/libheif-bundle-C1B4-zG3.js","/assets/pdf.image_decoders-DsBcdHEl.js","/assets/jpeg-icc-bZ1EYXfV.js"];
export const pages=['en','de','fr','pt-br','es'].map(lang=>({
    lang,path:'/tools/'+(lang==='en'?'':lang+'/')+'png-to-jpg.html',
    workers:files,workerImports:lang==='en' && files.length>1 ? {[files[0]]:files.slice(1)}:undefined
}));
export const cases=[
    ...['browse','drop'].flatMap(method=>[false,true].map(replace=>({
        id:method+(replace?'-over-example':'-into-empty'),method,replace
    }))),
    ...[
    "tune-first",
    "empty-again",
    "retain-file",
    "writer-recovery",
    "begin",
    "open-guide",
    "opaque-strip",
    "indexed",
    "ramp",
    "upright",
    "clear-strip",
    "tune-export",
    "first",
    "cover",
    "thumbnail",
    "swap-sample",
    "restore-sample",
    "twenty",
    "keep-valid",
    "angle-name",
    "over-bound",
    "same-matte",
    "requeue",
    "element-decoder",
    "focus-actions",
    "content-boundary",
    "screen-320",
    "screen-390",
    "screen-768",
    "screen-1440",
    "arabic-large",
    "initial-html",
    "full-photo"
].map(id=>({id}))
];

pages[0].rasterWorker=files[0];

// Load the entire graph for a forced failure under its own path. A
// previously loaded worker can otherwise be reused without a request.
for (const item of cases) {
    if (['writer-recovery'].includes(item.id)) item.probe = '/probe-' + item.id;
}
