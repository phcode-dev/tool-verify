const files=["/assets/image-converter-worker-Du7A74x2.js","/assets/image-converter-contract-CzL4jBrJ.js","/assets/canvas-png-pixels-DfUppviy.js","/assets/encode-Bzg3-iJR.js","/assets/image-converter-webp-CxXOWVZo.js","/assets/image-converter-heic-3cEzO-V1.js","/assets/__vite-browser-external-B9Vix4NB.js","/assets/libheif-bundle-C1B4-zG3.js","/assets/pdf.image_decoders-DsBcdHEl.js","/assets/jpeg-icc-bZ1EYXfV.js"];
export const pages=['en','de','fr','pt-br','es'].map(lang=>({
    lang,path:'/tools/'+(lang==='en'?'':lang+'/')+'webp-to-png.html',
    workers:files,workerImports:lang==='en' && files.length>1 ? {[files[0]]:files.slice(1)}:undefined
}));
export const cases=[
    ...['browse','drop'].flatMap(method=>[false,true].map(replace=>({
        id:method+(replace?'-over-example':'-into-empty'),method,replace
    }))),
    ...[
    "begin",
    "retain-file",
    "writer-recovery",
    "release-stop",
    "focus-actions",
    "alpha",
    "lossy",
    "blank",
    "clear-strip",
    "camera",
    "gif",
    "still",
    "flip-camera",
    "right-camera",
    "left-camera",
    "turn",
    "frame",
    "moving",
    "next",
    "first",
    "offset",
    "cover",
    "try-demo",
    "access-demo",
    "focus-demo",
    "swap-sample",
    "manual-next",
    "twenty",
    "many-names",
    "twice",
    "outside",
    "angle-name",
    "keep-valid",
    "wall",
    "wide",
    "in-memory",
    "one-large",
    "group-large",
    "too-many",
    "erase-queue",
    "requeue",
    "inline",
    "wrong-id",
    "after-clear",
    "expired",
    "stop-archive",
    "dismiss",
    "skip-first",
    "denied",
    "screen-320",
    "screen-390",
    "screen-768",
    "screen-1440",
    "scale",
    "redaction",
    "content-boundary",
    "prerender",
    "italian-rows",
    "arabic-rows"
].map(id=>({id}))
];
for(const item of cases) if(item.id==='prerender') item.lang='de';

pages[0].rasterWorker=files[0];

// Load the entire graph for a forced failure under its own path. A
// previously loaded worker can otherwise be reused without a request.
for (const item of cases) {
    if (['writer-recovery'].includes(item.id)) item.probe = '/probe-' + item.id;
}
