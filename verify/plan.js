export const pages = [
    {
        "lang": "en",
        "path": "/tools/docx-markdown-converter.html",
        "delays": [
            "/assets/tool-docx-markdown-converter-CkRm6zlI.js",
            "/assets/tool-docx-markdown-converter-CkRm6zlI.js",
            "/assets/tool-docx-markdown-converter-CkRm6zlI.js"
        ]
    },
    {
        "lang": "de",
        "path": "/tools/de/docx-markdown-converter.html"
    },
    {
        "lang": "es",
        "path": "/tools/es/docx-markdown-converter.html"
    },
    {
        "lang": "fr",
        "path": "/tools/fr/docx-markdown-converter.html"
    },
    {
        "lang": "pt-br",
        "path": "/tools/pt-br/docx-markdown-converter.html"
    }
];
export const cases = [
    {
        "id": "picker-at-load"
    },
    {
        "id": "typing-order",
        "page": 3
    },
    {
        "id": "read-en",
        "page": 0
    },
    {
        "id": "read-de",
        "page": 1
    },
    {
        "id": "read-es",
        "page": 2
    },
    {
        "id": "read-fr",
        "page": 3
    },
    {
        "id": "read-pt-br",
        "page": 4
    },
    {
        "id": "protect-work",
        "page": 3
    },
    {
        "id": "replace-draft",
        "page": 2
    },
    {
        "id": "cells",
        "page": 3
    }
];


// Allow only reviewed workers from this page on the snapshot server.
for (const route of pages) route.workers = ["/assets/html-to-markdown-worker-B-LCVmwM.js","/assets/worker-CuaYDNGh.js"];
for (const route of pages) route.workers.push('/assets/image-converter-contract-CzL4jBrJ.js', '/assets/underline-DSTmuuQC.js');
pages[0].documentSamples = true;
pages[0].workerImports = {
    '/assets/worker-CuaYDNGh.js': [
        '/assets/image-converter-contract-CzL4jBrJ.js',
        '/assets/underline-DSTmuuQC.js'
    ]
};

const messages = '/strings/translated/pages/tools/docx-markdown-converter/es.json';
pages[0].delays.push(messages, messages);
cases.splice(2, 0, { id:'translated-ready', page:2, pause:3 }, { id:'translated-error', page:2, pause:4 });
