// Read text operators in our small generated PDFs. This is deliberately
// limited to single-byte lettering on synthetic pages from this exporter.
export async function inspectPdf(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    // WebKit can reject a stream from the exporting frame in a decoder
    // created here. Stream the exact bytes in the checking frame instead.
    const copy = new Blob([bytes]);
    const decode = new TextDecoder('latin1');
    const raw = decode.decode(bytes);
    if (!raw.startsWith('%PDF-') || !raw.trim().endsWith('%%EOF')) throw Error('preview');
    let pages = 0;
    const words = [], boxes = [], links = [];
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
        const body = copy.slice(start, start + Number(byteCount[1]));
        const stream = body.stream().pipeThrough(new DecompressionStream('deflate'));
        const source = decode.decode(await new Response(stream).arrayBuffer());
        // The public examples use plain ASCII URLs without brackets.
        for (const link of source.matchAll(/\/URI\s*\((https:\/\/example\.org\/[a-z]+)\)/g)) {
            links.push(link[1]);
        }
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
    return { pages, boxes, links, text: words.join(' '), images, countRed:()=>redPixels(copy,raw) };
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
// Count saturated red pixels only in the synthetic PDFs that contain a
// solid colour swatch. Vector text is inspected separately.
async function redPixels(file, raw) {
    let count=0;
    for (const header of raw.matchAll(/(?:^|\n)(\d+)\s+\d+\s+obj\s*<<([^]*?)>>\s*stream\r?\n/g)) {
        const dict=header[2];
        if(!/\/Subtype\s*\/Image\b/.test(dict)||!dict.includes('/DeviceRGB')||!dict.includes('/FlateDecode'))continue;
        const start=header.index+header[0].length;
        const length=Number(/\/Length\s+(\d+)/.exec(dict)?.[1]);
        if(!length||length>4000000)throw Error('bounds');
        const inflated=file.slice(start,start+length).stream().pipeThrough(new DecompressionStream('deflate'));
        const pixels=new Uint8Array(await new Response(inflated).arrayBuffer());
        for(let i=0;i<pixels.length;i+=3){
            if(pixels[i]>230&&pixels[i+1]<50&&pixels[i+2]<50)count++;
        }
    }
    return count;
}
