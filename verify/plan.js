export const pages = [
    {
        "lang": "en",
        "path": "/tools/markdown-to-word.html",
        "delays": [
            "/assets/tool-docx-markdown-converter-CkRm6zlI.js",
            "/assets/tool-docx-markdown-converter-CkRm6zlI.js",
            "/assets/tool-docx-markdown-converter-CkRm6zlI.js"
        ]
    }
];
export const cases = [
    {
        "id": "picker-at-load"
    },
    {
        "id": "typing-order"
    },
    {
        "id": "open-md",
        "ext": "md"
    },
    {
        "id": "open-markdown",
        "ext": "markdown"
    },
    {
        "id": "open-txt",
        "ext": "txt"
    },
    {
        "id": "protect-work"
    },
    {
        "id": "replace-draft"
    },
    {
        "id": "pictures"
    },
    {
        "id": "symbols"
    }
];

cases.push({ id: 'move-between-languages' });


// Allow only reviewed workers from this page on the snapshot server.
for (const route of pages) route.workers = ["/assets/worker-CuaYDNGh.js"];
for (const route of pages) route.workers.push('/assets/image-converter-contract-CzL4jBrJ.js', '/assets/underline-DSTmuuQC.js');
pages[0].documentSamples = true;
pages[0].workerImports = {
    '/assets/worker-CuaYDNGh.js': [
        '/assets/image-converter-contract-CzL4jBrJ.js',
        '/assets/underline-DSTmuuQC.js'
    ]
};

// One additional visit before the original three held module requests.
pages[0].delays.push(pages[0].delays[0], '/strings/translated/pages/tools/markdown-to-word/en.json');
cases.unshift({ id:'draft-error', pause:4 });
