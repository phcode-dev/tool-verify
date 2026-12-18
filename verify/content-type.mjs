import { extname } from 'node:path';

const types = { '.gz':'application/octet-stream', '.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.json':'application/json',
    '.wasm':'application/wasm', '.css':'text/css', '.png':'image/png', '.webp':'image/webp', '.svg':'image/svg+xml', '.woff':'font/woff', '.woff2':'font/woff2', '.ttf':'font/ttf' };

// A bundled sample is served only after the complete snapshot matches its pin.
export function contentType(path) {
    if (/^\/assets\/samples\/[a-z0-9_-]+\.pdf$/.test(path)) return 'application/pdf';
    return types[extname(path)];
}
