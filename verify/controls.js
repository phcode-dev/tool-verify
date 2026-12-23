export function ensure(ok, message='sync') {
    if (!ok) throw Error(message);
}
export async function waitFor(predicate, message='action-timeout') {
    const end = Date.now() + 14000;
    while (!await predicate()) {
        ensure(Date.now() < end, message);
        await new Promise(resolve => setTimeout(resolve, 33));
    }
}

export async function download(anchor) {
    ensure(anchor.download && anchor.href.startsWith('blob:'), 'selection');
    const file = await fetch(anchor.href);
    ensure(file.ok, 'selection');
    return new Uint8Array(await file.arrayBuffer());
}
export function equal(a,b) {
    ensure(a.length && a.length === b.length && a.every((v,i)=>v === b[i]), 'sync');
}
export async function inspect(bytes, width, height) {
    const picture = new Image();
    picture.src = URL.createObjectURL(new Blob([bytes]));
    try {
        await picture.decode();
        ensure(picture.naturalWidth === width && picture.naturalHeight === height, 'bounds');
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const pen = canvas.getContext('2d');
        pen.drawImage(picture,0,0);
        return (x,y) => pen.getImageData(x,y,1,1).data;
    } finally { URL.revokeObjectURL(picture.src); }
}

// The runner constructs only small, stored archives with no ZIP64 offsets.
export function entries(data) {
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const word = i => view.getUint16(i,true);
    const long = i => view.getUint32(i,true);
    ensure(long(data.length-22)===0x06054b50, 'preview');
    const count = word(data.length-12);
    ensure(count>0 && count<=8, 'preview');
    const result = new Map();
    let cursor = long(data.length-6);
    for (let index=0; index<count; index++) {
        ensure(long(cursor)===0x02014b50 && word(cursor+10)===0, 'preview');
        const start = long(cursor+42);
        const length = long(cursor+24);
        const name = new TextDecoder().decode(data.slice(cursor+46,cursor+46+word(cursor+28)));
        const payload = start+30+word(start+26)+word(start+28);
        ensure(long(start)===0x04034b50 && payload+length<=cursor && !result.has(name), 'preview');
        result.set(name,data.slice(payload,payload+length));
        cursor+=46+word(cursor+28)+word(cursor+30)+word(cursor+32);
    }
    ensure(cursor===data.length-22, 'preview');
    return result;
}
