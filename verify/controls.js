// Read text operators in our small generated PDFs. This is deliberately
// limited to single-byte lettering on synthetic pages from this exporter.
export async function inspectPdf(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const decode = new TextDecoder('latin1');
    const raw = decode.decode(bytes);
    if (!raw.startsWith('%PDF-') || !raw.trim().endsWith('%%EOF')) throw Error('preview');
    let pages = 0;
    const words = [], boxes = [];
    let images = 0;
    for (const match of raw.matchAll(/(?:^|\n)(\d+)\s+\d+\s+obj\s*<<([^]*?)>>\s*stream\r?\n/g)) {
        const dict = match[2];
        const byteCount = /\/Length\s+(\d+)\b/.exec(dict);
        if (!byteCount || !dict.includes('/FlateDecode')) continue;
        const start = match.index + match[0].length;
        if (/\/Subtype\s*\/Image\b/.test(dict)) {
            images++;
            continue;
        }
        const body = file.slice(start, start + Number(byteCount[1]));
        const stream = body.stream().pipeThrough(new DecompressionStream('deflate'));
        const source = decode.decode(await new Response(stream).arrayBuffer());
        pages += [...source.matchAll(/\/Type\s*\/Page\b/g)].length;
        for (const box of source.matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([.\d]+)\s+([.\d]+)\s*\]/g)) {
            boxes.push([Number(box[1]), Number(box[2])]);
        }
        for (const token of source.matchAll(/<([0-9A-Fa-f]+)>\s*Tj\b/g)) {
            const text = token[1].match(/../g).map(code => String.fromCharCode(parseInt(code, 16))).join('');
            words.push(text);
        }
    }
    if (!pages || !images || boxes.length !== pages) throw Error('preview');
    return { pages, boxes, text: words.join(' '), images };
}

// Intercept the native download before it would show system UI. The page
// creates the actual file, including layout, images, type and name.
export async function takeFile(doc, button, until) {
    const win = doc.defaultView, link = win.HTMLAnchorElement.prototype;
    const make = win.URL.createObjectURL, activate = link.click;
    const files = new Map();
    let result;
    if (!button || button.disabled) throw Error('controls');
    try {
        win.URL.createObjectURL = function (file) {
            const url = make.call(this, file);
            files.set(url, file);
            return url;
        };
        link.click = function () {
            if (!this.download) return activate.call(this);
            if (result) throw Error('events');
            result = { name: this.download.normalize('NFC'), file: files.get(this.href) };
        };
        button.click();
        await until(() => result || doc.querySelector('#mdError')?.offsetHeight > 0, 'action-timeout');
        if (!result?.file?.size) throw Error('events');
        return result;
    } finally {
        link.click = activate;
        win.URL.createObjectURL = make;
    }
}
