export const pages = [
    {
        "lang": "en",
        "path": "/tools/markdown-to-word.html"
    }
];
export const cases = [
    {
        "id": "save-md",
        "ext": "md"
    },
    {
        "id": "save-markdown",
        "ext": "markdown"
    },
    {
        "id": "save-txt",
        "ext": "txt"
    }
];

// Check the first interaction on a fresh document before any other case.
cases.unshift({ id:'pending-picker' });
