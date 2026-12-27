const files=["/assets/image-converter-worker-Du7A74x2.js","/assets/image-converter-contract-CzL4jBrJ.js","/assets/canvas-png-pixels-DfUppviy.js","/assets/encode-Bzg3-iJR.js","/assets/image-converter-webp-CxXOWVZo.js","/assets/image-converter-heic-3cEzO-V1.js","/assets/__vite-browser-external-B9Vix4NB.js","/assets/libheif-bundle-C1B4-zG3.js","/assets/pdf.image_decoders-DsBcdHEl.js","/assets/jpeg-icc-bZ1EYXfV.js"];
export const pages=['en','de','fr','pt-br','es'].map(lang=>({
    lang,path:'/tools/'+(lang==='en'?'':lang+'/')+'png-to-webp.html',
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
    "early-mode",
    "above-en-320",
    "above-en-390",
    "focus-actions",
    "clear-strip",
    "alpha",
    "lossy",
    "blank",
    "camera",
    "gif",
    "flip-camera",
    "right-camera",
    "turn",
    "left-camera",
    "ramp",
    "indexed",
    "levels",
    "thumbnail",
    "moving",
    "offset",
    "next",
    "first",
    "cover",
    "still",
    "twenty",
    "many-names",
    "clean-more",
    "compact-more",
    "outside",
    "angle-name",
    "keep-valid",
    "edge-limit",
    "over-bound",
    "erase-queue",
    "requeue",
    "native-compress",
    "no-thread",
    "false-type",
    "false-wrapper",
    "false-mode",
    "false-width",
    "short-riff",
    "false-loss",
    "html-decode",
    "wrong-id",
    "no-codec",
    "expired",
    "out-of-space",
    "stop-archive",
    "dismiss",
    "release-stop",
    "denied",
    "try-demo",
    "restore-sample",
    "replace-wait",
    "end-wait",
    "manual-next",
    "screen-320",
    "screen-390",
    "screen-1440",
    "scale",
    "long-320",
    "long-390",
    "redaction",
    "content-boundary",
    "on-demand",
    "megapixels"
].map(id=>({id}))
];
for(const item of cases) if(item.id==='prerender') item.lang='de';
for(const item of cases) if(item.id.startsWith('long-')) item.lang='de';
pages[0].delays=['/strings/translated/pages/tools/png-to-webp/fr.json'];
cases.unshift(...cases.splice(cases.findIndex(t=>t.id==='early-mode'),1));

pages[0].rasterWorker=files[0];

// Load the entire graph for a forced failure under its own path. A
// previously loaded worker can otherwise be reused without a request.
for (const item of cases) {
    if (['writer-recovery', 'on-demand'].includes(item.id)) item.probe = '/probe-' + item.id;
}
