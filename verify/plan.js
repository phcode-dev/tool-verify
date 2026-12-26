export const pages = [
    {
        "lang": "en",
        "path": "/tools/markdown-to-word.html",
        "delays": [
            "/assets/tool-docx-markdown-converter-D-cufR1G.js",
            "/assets/tool-docx-markdown-converter-D-cufR1G.js",
            "/assets/tool-docx-markdown-converter-D-cufR1G.js"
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
for (const route of pages) route.workers = ["/assets/worker-Bhm1UZtI.js","/assets/image-converter-contract-CzL4jBrJ.js"];
pages[0].documentSamples = true;
pages[0].workerImports = {"/assets/worker-Bhm1UZtI.js":["/assets/image-converter-contract-CzL4jBrJ.js"]};

// One additional visit before the original three held module requests.
pages[0].delays.push(pages[0].delays[0], '/strings/translated/pages/tools/markdown-to-word/en.json');
cases.unshift({ id:'draft-error', pause:4 });
