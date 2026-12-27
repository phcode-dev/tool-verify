const files=["/assets/image-converter-worker-Du7A74x2.js","/assets/image-converter-contract-CzL4jBrJ.js","/assets/canvas-png-pixels-DfUppviy.js","/assets/encode-Bzg3-iJR.js","/assets/image-converter-webp-CxXOWVZo.js","/assets/image-converter-heic-3cEzO-V1.js","/assets/__vite-browser-external-B9Vix4NB.js","/assets/libheif-bundle-C1B4-zG3.js","/assets/pdf.image_decoders-DsBcdHEl.js","/assets/jpeg-icc-bZ1EYXfV.js"];
export const pages=['en','de','fr','pt-br','es'].map(lang=>({
    lang,path:'/tools/'+(lang==='en'?'':lang+'/')+'avif-to-jpg.html',
    workers:files,workerImports:lang==='en' && files.length>1 ? {[files[0]]:files.slice(1)}:undefined
}));
export const cases=[
    ...['browse','drop'].flatMap(method=>[false,true].map(replace=>({
        id:method+(replace?'-over-example':'-into-empty'),method,replace
    }))),
    ...[
    "tune-first",
    "empty-again",
    "cover",
    "retain-file",
    "writer-recovery",
    "still",
    "glass",
    "twist",
    "mirror",
    "avif-tone",
    "frame",
    "motion-refused",
    "all-stills",
    "begin",
    "above-en-320",
    "above-en-390",
    "focus-actions",
    "alpha",
    "lossy",
    "blank",
    "flip-camera",
    "turn",
    "left-camera",
    "underlay",
    "levels",
    "thumbnail",
    "moving",
    "offset",
    "try-demo",
    "restore-sample",
    "demo-slow",
    "replace-wait",
    "end-wait",
    "swap-sample",
    "manual-next",
    "twenty",
    "many-names",
    "same-matte",
    "frozen",
    "outside",
    "angle-name",
    "keep-valid",
    "over-bound",
    "one-large",
    "group-large",
    "erase-queue",
    "requeue",
    "inline",
    "element-decoder",
    "wrong-id",
    "expired",
    "stop-archive",
    "dismiss",
    "release-stop",
    "denied",
    "screen-320",
    "screen-390",
    "screen-1440",
    "scale",
    "redaction",
    "content-boundary",
    "in-memory",
    "on-disk"
].map(id=>({id}))
];
for(const item of cases) if(item.id==='prerender') item.lang='de';
pages[0].fileStorage=true;

pages[0].rasterWorker=files[0];

// Load the entire graph for a forced failure under its own path. A
// previously loaded worker can otherwise be reused without a request.
for (const item of cases) {
    if (['writer-recovery'].includes(item.id)) item.probe = '/probe-' + item.id;
}
