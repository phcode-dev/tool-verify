// Make small, deterministic PDF inputs. Each sheet has a different width and a colored rectangle.
// A photo fixture draws one embedded JPEG at a known physical size.
const encode = s => new TextEncoder().encode(s);
export function requireThat(ok, code = 'sync') {
    if (!ok) throw Error(code);
}
export function sheets(widths, photo) {
    const count = widths.length;
    const pictureId = 3 + 2 * count;
    const data = ['<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Kids [ ' + widths.map((_, i) => (3 + 2*i) + ' 0 R').join(' ') + ' ] /Count ' + count + ' >>'];
    for (const [i, width] of widths.entries()) {
        const draw = photo ? 'q 54 0 0 36 14 16 cm /View Do Q\n' :
            '0.25 0.4 0.7 rg 12 16 ' + Math.floor(width / 3) + ' 28 re f\n';
        const refs = photo ? '/XObject << /View ' + pictureId + ' 0 R >>' : '';
        data.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + width +
            ' 360] /Resources << ' + refs + ' >> /Contents ' + (4 + i*2) + ' 0 R >>');
        data.push('<< /Length ' + draw.length + ' >>\nstream\n' + draw + 'endstream');
    }
    if (photo) data.push(['<< /Type /XObject /Subtype /Image /Filter /DCTDecode /ColorSpace /DeviceRGB ' +
        '/Width 720 /Height 480 /BitsPerComponent 8 /Length ' + photo.length + ' >>\nstream\n', photo, '\nendstream']);
    const parts = [], refs = [];
    let size = 0;
    function append(s) {
        const part = typeof s === 'string' ? encode(s) : s;
        parts.push(part);
        size += part.length;
    }
    append('%PDF-1.5\n');
    for (const [index, object] of data.entries()) {
        refs.push(String(size).padStart(10, '0') + ' 00000 n \n');
        append((index + 1) + ' 0 obj\n');
        for (const part of [object].flat()) append(part);
        append('\nendobj\n');
    }
    const start = size;
    append('xref\n0 ' + (refs.length+1) + '\n0000000000 65535 f \n' + refs.join(''));
    append('trailer\n<< /Size ' + (refs.length+1) + ' /Root 1 0 R >>\nstartxref\n' + start + '\n%%EOF\n');
    return new Blob(parts, {type:'application/pdf'});
}

export async function photoSheet() {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 480;
    const c = canvas.getContext('2d'), noise = c.createImageData(720,480);
    for (let i=0; i<noise.data.length; i+=4) {
        noise.data[i] = (i >> 2) % 251;
        noise.data[i+1] = (i >> 5) % 241;
        noise.data[i+2] = (i >> 3) % 239;
        noise.data[i+3] = 255;
    }
    c.putImageData(noise,0,0);
    const image = await new Promise(resolve => canvas.toBlob(resolve,'image/jpeg',0.97));
    requireThat(image?.type === 'image/jpeg','selection');
    return sheets([272], new Uint8Array(await image.arrayBuffer()));
}

// Read just the page tree, boxes and image dimensions emitted for our synthetic cases.
// Every offset below refers to bytes. A one-byte decoder keeps binary stream offsets intact.
const ascii = new TextDecoder('latin1');
async function expand(bytes, how='deflate') {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(how));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}
const number = (record,key) => Number(new RegExp('/'+key+'\\s+(\\d+)\\b').exec(record)?.[1]);
export async function readPdf(bytes) {
    const source = ascii.decode(bytes);
    requireThat(source.startsWith('%PDF-') && source.trimEnd().endsWith('%%EOF'), 'preview');
    const objects = new Map(), images = [];
    const headers = /(?:^|[\n\r])(\d+)\s+0\s+obj\b/g;
    for (let m; (m=headers.exec(source));) {
        const begin = headers.lastIndex;
        const finish = source.indexOf('endobj',begin);
        requireThat(finish > begin,'preview');
        const match = /\bstream\r?\n/.exec(source.slice(begin,finish));
        const entry = source.slice(begin,match ? begin+match.index : finish);
        objects.set(Number(m[1]),entry);
        if (!match) continue;
        const start = begin+match.index+match[0].length;
        const size = number(entry,'Length');
        requireThat(size >= 0 && start+size <= bytes.length,'preview');
        headers.lastIndex = start+size;
        if (/\/Subtype\s*\/Image\b/.test(entry)) images.push([number(entry,'Width'),number(entry,'Height')]);
        if (!/\/Type\s*\/ObjStm\b/.test(entry)) continue;
        const content = ascii.decode(await expand(bytes.subarray(start,start+size)));
        const first = number(entry,'First'), refs = content.slice(0,first).trim().split(/\s+/).map(Number);
        requireThat(refs.length === 2*number(entry,'N'),'preview');
        for (let j=0;j<refs.length;j+=2) {
            const end = j+3 < refs.length ? first+refs[j+3] : content.length;
            objects.set(refs[j], content.slice(first+refs[j+1],end));
        }
    }
    const boxes = [], seen = new Set();
    function walk(id) {
        requireThat(objects.has(id) && !seen.has(id),'preview');
        seen.add(id);
        const obj = objects.get(id);
        if (/\/Type\s*\/Pages\b/.test(obj)) {
            const kids = /\/Kids\s*\[([^\]]+)\]/.exec(obj);
            requireThat(kids,'preview');
            const start = boxes.length;
            for (const child of kids[1].matchAll(/(\d+)\s+0\s+R/g)) walk(Number(child[1]));
            requireThat(boxes.length-start === number(obj,'Count'),'preview');
        } else {
            const rect = /\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/.exec(obj);
            requireThat(rect && /\/Type\s*\/Page\b/.test(obj) && obj.includes('/Contents'),'preview');
            boxes.push([Number(rect[1]),Number(rect[2]),number(obj,'Rotate') || 0]);
        }
    }
    const root = [...objects.values()].find(o=>/\/Type\s*\/Catalog\b/.test(o));
    walk(number(root,'Pages'));
    requireThat(boxes.length>0,'preview');
    return {boxes,images};
}

export async function unpack(bytes) {
    const entries = new Map();
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const word = i=>view.getUint16(i,true), long=i=>view.getUint32(i,true);
    let i=0;
    while (long(i) === 0x04034b50) {
        const method=word(i+8), size=long(i+18), expanded=long(i+22), len=word(i+26);
        const name = new TextDecoder().decode(bytes.subarray(i+30,i+30+len));
        const start=i+30+len+word(i+28), data=bytes.subarray(start,start+size);
        requireThat(!entries.has(name) && [0,8].includes(method),'preview');
        const plain = method===8 ? await expand(data,'deflate-raw') : data;
        requireThat(plain.length===expanded,'preview');
        entries.set(name,plain);
        i=start+size;
    }
    requireThat(long(i)===0x02014b50 && long(bytes.length-22)===0x06054b50 &&
        entries.size===word(bytes.length-12),'preview');
    return entries;
}
