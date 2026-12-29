import { extname } from 'node:path';

const types = { '.gz':'application/octet-stream', '.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.json':'application/json',
    '.wasm':'application/wasm', '.css':'text/css', '.png':'image/png', '.webp':'image/webp', '.svg':'image/svg+xml', '.woff':'font/woff', '.woff2':'font/woff2', '.ttf':'font/ttf' };

// A bundled sample is served only after the complete snapshot matches its pin.
export function moduleAsset(path) {
    return typeof path === 'string' && /^\/assets\/[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*-[a-zA-Z0-9_-]{8}\.mjs$/.test(path);
}

export function contentType(path) {
    if (moduleAsset(path)) return types['.js'];
    if (/^\/assets\/[a-zA-Z0-9_-]+-[a-zA-Z0-9_-]{8}\.jpe?g$/.test(path)) return 'image/jpeg';
    if (/^\/assets\/samples\/[a-z0-9_-]+\.pdf$/.test(path)) return 'application/pdf';
    if (path === '/assets/fonts/SOURCE-FONTS-LICENSE.txt') return 'text/plain; charset=utf-8';
    return types[extname(path)];
}
