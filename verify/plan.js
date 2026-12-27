const files=["/assets/image-converter-worker-Du7A74x2.js","/assets/image-converter-contract-CzL4jBrJ.js","/assets/canvas-png-pixels-DfUppviy.js","/assets/encode-Bzg3-iJR.js","/assets/image-converter-webp-CxXOWVZo.js","/assets/image-converter-heic-3cEzO-V1.js","/assets/__vite-browser-external-B9Vix4NB.js","/assets/libheif-bundle-C1B4-zG3.js","/assets/pdf.image_decoders-DsBcdHEl.js","/assets/jpeg-icc-bZ1EYXfV.js"];
export const pages=['en','de','fr','pt-br','es'].map(lang=>({
    lang,path:'/tools/'+(lang==='en'?'':lang+'/')+'avif-to-png.html',
    workers:files,workerImports:lang==='en' && files.length>1 ? {[files[0]]:files.slice(1)}:undefined
}));
export const cases=[
    ...['browse','drop'].flatMap(method=>[false,true].map(replace=>({
        id:method+(replace?'-over-example':'-into-empty'),method,replace
    }))),
    ...[
    "cover",
    "retain-file",
    "writer-recovery",
    "begin",
    "still",
    "glass",
    "twist",
    "mirror",
    "frame",
    "motion-refused",
    "try-demo",
    "restore-sample",
    "focus-actions",
    "twenty",
    "angle-name",
    "keep-valid",
    "limits-combined",
    "quantity-and-size",
    "outside",
    "requeue",
    "inline",
    "element-decoder",
    "in-memory",
    "on-disk",
    "skip-main",
    "content-boundary",
    "text-1-at-320",
    "text-2-at-320",
    "text-1-at-390",
    "text-2-at-390",
    "text-1-at-768",
    "text-2-at-768",
    "text-1-at-1440",
    "text-2-at-1440",
    "initial-html"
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
