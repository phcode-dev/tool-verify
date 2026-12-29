export const slug = "image-compressor";
export const pages = [
    {
        "lang": "en",
        "path": "/tools/image-compressor.html",
        "workers": [
            "/assets/image-compressor-worker-ChQFay11.js",
            "/assets/image-converter-contract-CzL4jBrJ.js",
            "/assets/canvas-png-pixels-BEQJCQR2.js",
            "/assets/encode-Bzg3-iJR.js",
            "/assets/image-converter-webp-CxXOWVZo.js",
            "/assets/__vite-browser-external-B9Vix4NB.js",
            "/assets/squoosh_oxipng-CS2eGTGT.js",
            "/assets/pdf.image_decoders-DsBcdHEl.js",
            "/assets/jpeg-icc-bZ1EYXfV.js"
        ],
        "delays": [
            "/assets/builder-tool-image-compressor-U6U_7O4q.js",
            {
                "missing": "/assets/squoosh_oxipng-CS2eGTGT.js"
            }
        ],
        "workerImports": {
            "/assets/image-compressor-worker-ChQFay11.js": [
                "/assets/image-converter-contract-CzL4jBrJ.js",
                "/assets/canvas-png-pixels-BEQJCQR2.js",
                "/assets/encode-Bzg3-iJR.js",
                "/assets/image-converter-webp-CxXOWVZo.js",
                "/assets/__vite-browser-external-B9Vix4NB.js",
                "/assets/squoosh_oxipng-CS2eGTGT.js",
                "/assets/pdf.image_decoders-DsBcdHEl.js",
                "/assets/jpeg-icc-bZ1EYXfV.js"
            ]
        }
    },
    {
        "lang": "es",
        "path": "/tools/es/image-compressor.html",
        "workers": [
            "/assets/image-compressor-worker-ChQFay11.js",
            "/assets/image-converter-contract-CzL4jBrJ.js",
            "/assets/canvas-png-pixels-BEQJCQR2.js",
            "/assets/encode-Bzg3-iJR.js",
            "/assets/image-converter-webp-CxXOWVZo.js",
            "/assets/__vite-browser-external-B9Vix4NB.js",
            "/assets/squoosh_oxipng-CS2eGTGT.js",
            "/assets/pdf.image_decoders-DsBcdHEl.js",
            "/assets/jpeg-icc-bZ1EYXfV.js"
        ]
    },
    {
        "lang": "pt-br",
        "path": "/tools/pt-br/image-compressor.html",
        "workers": [
            "/assets/image-compressor-worker-ChQFay11.js",
            "/assets/image-converter-contract-CzL4jBrJ.js",
            "/assets/canvas-png-pixels-BEQJCQR2.js",
            "/assets/encode-Bzg3-iJR.js",
            "/assets/image-converter-webp-CxXOWVZo.js",
            "/assets/__vite-browser-external-B9Vix4NB.js",
            "/assets/squoosh_oxipng-CS2eGTGT.js",
            "/assets/pdf.image_decoders-DsBcdHEl.js",
            "/assets/jpeg-icc-bZ1EYXfV.js"
        ]
    },
    {
        "lang": "de",
        "path": "/tools/de/image-compressor.html",
        "workers": [
            "/assets/image-compressor-worker-ChQFay11.js",
            "/assets/image-converter-contract-CzL4jBrJ.js",
            "/assets/canvas-png-pixels-BEQJCQR2.js",
            "/assets/encode-Bzg3-iJR.js",
            "/assets/image-converter-webp-CxXOWVZo.js",
            "/assets/__vite-browser-external-B9Vix4NB.js",
            "/assets/squoosh_oxipng-CS2eGTGT.js",
            "/assets/pdf.image_decoders-DsBcdHEl.js",
            "/assets/jpeg-icc-bZ1EYXfV.js"
        ]
    },
    {
        "lang": "fr",
        "path": "/tools/fr/image-compressor.html",
        "workers": [
            "/assets/image-compressor-worker-ChQFay11.js",
            "/assets/image-converter-contract-CzL4jBrJ.js",
            "/assets/canvas-png-pixels-BEQJCQR2.js",
            "/assets/encode-Bzg3-iJR.js",
            "/assets/image-converter-webp-CxXOWVZo.js",
            "/assets/__vite-browser-external-B9Vix4NB.js",
            "/assets/squoosh_oxipng-CS2eGTGT.js",
            "/assets/pdf.image_decoders-DsBcdHEl.js",
            "/assets/jpeg-icc-bZ1EYXfV.js"
        ]
    }
];
export const cases = [
    {
        "id": "launch"
    },
    {
        "id": "retry"
    },
    {
        "id": "jpg-select-level",
        "format": "jpg",
        "via": "select",
        "setting": "level"
    },
    {
        "id": "jpg-select-limit",
        "format": "jpg",
        "via": "select",
        "setting": "limit"
    },
    {
        "id": "jpg-drop-level",
        "format": "jpg",
        "via": "drop",
        "setting": "level"
    },
    {
        "id": "jpg-drop-limit",
        "format": "jpg",
        "via": "drop",
        "setting": "limit"
    },
    {
        "id": "png-select-level",
        "format": "png",
        "via": "select",
        "setting": "level"
    },
    {
        "id": "png-select-limit",
        "format": "png",
        "via": "select",
        "setting": "limit"
    },
    {
        "id": "png-drop-level",
        "format": "png",
        "via": "drop",
        "setting": "level"
    },
    {
        "id": "png-drop-limit",
        "format": "png",
        "via": "drop",
        "setting": "limit"
    },
    {
        "id": "webp-select-level",
        "format": "webp",
        "via": "select",
        "setting": "level"
    },
    {
        "id": "webp-select-limit",
        "format": "webp",
        "via": "select",
        "setting": "limit"
    },
    {
        "id": "webp-drop-level",
        "format": "webp",
        "via": "drop",
        "setting": "level"
    },
    {
        "id": "webp-drop-limit",
        "format": "webp",
        "via": "drop",
        "setting": "limit"
    },
    {
        "id": "miss"
    },
    {
        "id": "no-gain"
    },
    {
        "id": "localize"
    },
    {
        "id": "bytes"
    },
    {
        "id": "levels"
    },
    {
        "id": "swap"
    },
    {
        "id": "outdated"
    },
    {
        "id": "broken"
    },
    {
        "id": "motion"
    },
    {
        "id": "dimensions"
    },
    {
        "id": "turn"
    },
    {
        "id": "inks"
    },
    {
        "id": "translucency"
    },
    {
        "id": "interrupt"
    },
    {
        "id": "main-thread"
    },
    {
        "id": "portable"
    },
    {
        "id": "narrow"
    },
    {
        "id": "project"
    }
];
