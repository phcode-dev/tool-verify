// Make small, deterministic PDF inputs. Each sheet has a different width and a colored rectangle.
// A photo fixture draws one embedded JPEG at a known physical size.
const encode = s => new TextEncoder().encode(s);
export function requireThat(ok, code = 'sync') {
    if (!ok) throw Error(code);
}
export function sheets(widths, photo, label) {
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
    if(label==='form'){
        const xml='<xdp:xdp xmlns:xdp="http://ns.adobe.com/xdp/"/>';
        data[0]='<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [] /XFA ' + pictureId + ' 0 R >> >>';
        data.push('<< /Length '+xml.length+' >>\nstream\n'+xml+'\nendstream');
    }
    if(label==='private'){
        data[0]='<< /Type /Catalog /Pages 2 0 R /OpenAction << /S /URI /URI (https://example.invalid/) >> >>';
        data[2]=data[2].replace('/Resources','/Annots [<< /Type /Annot /Subtype /Link /Rect [6 6 92 32] /A << /S /URI /URI (https://example.invalid/) >> >>] /Resources');
    }
    if(label==='omega'){
        // An original Type 3 glyph with an explicit Unicode mapping. No bundled font data.
        const paint='800 0 d0 50 40 m 250 40 l 55 310 l 116 680 l 674 680 l 755 310 l 550 40 l 750 40 l 90 w S\n';
        const map='/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Local) /Ordering (Text) /Supplement 0 >> def\n/CMapName /Sample def\n/CMapType 2 def\n1 begincodespacerange\n<00> <FF>\nendcodespacerange\n1 beginbfchar\n<2A> <03A9>\nendbfchar\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n';
        const draw='0.25 0.4 0.7 rg 12 16 48 28 re f\n0 0 0 rg BT /Custom 84 Tf 48 136 Td <2A> Tj ET\n';
        data[2]=data[2].replace('/Resources <<  >>','/Resources << /Font << /Custom << /Type /Font /Subtype /Type3 /FontBBox [0 -5 800 790] /FontMatrix [.001 0 0 .001 0 0] /Encoding << /Type /Encoding /Differences [42 /Ohm] >> /FirstChar 42 /LastChar 42 /Widths [800] /Resources << >> /CharProcs << /Ohm 5 0 R >> /ToUnicode 6 0 R >> >> >>');
        data[3]='<< /Length '+draw.length+' >>\nstream\n'+draw+'endstream';
        for(const item of [paint,map])data.push('<< /Length '+item.length+' >>\nstream\n'+item+'endstream');
    }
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

async function expand(bytes, how='deflate') {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(how));
    return new Uint8Array(await new Response(stream).arrayBuffer());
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

// Generated from sheets([170]) with qpdf and the sample passwords garden-demo and field-demo.
export const locked = () => new Blob([Uint8Array.from(atob('JVBERi0xLjcKJb/3ov4KMSAwIG9iago8PCAvRXh0ZW5zaW9ucyA8PCAvQURCRSA8PCAvQmFzZVZlcnNpb24gLzEuNyAvRXh0ZW5zaW9uTGV2ZWwgOCA+PiA+PiAvUGFnZXMgMiAwIFIgL1R5cGUgL0NhdGFsb2cgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL0NvdW50IDEgL0tpZHMgWyAzIDAgUiBdIC9UeXBlIC9QYWdlcyA+PgplbmRvYmoKMyAwIG9iago8PCAvQ29udGVudHMgNCAwIFIgL01lZGlhQm94IFsgMCAwIDE3MCAzNjAgXSAvUGFyZW50IDIgMCBSIC9SZXNvdXJjZXMgPDwgPj4gL1R5cGUgL1BhZ2UgPj4KZW5kb2JqCjQgMCBvYmoKPDwgL0xlbmd0aCA2NCAvRmlsdGVyIC9GbGF0ZURlY29kZSA+PgpzdHJlYW0KhhKlSJhmavjhiNyvaRwiHcvh8g1YDt64R2vMTXLAxqv5qhsPApsISicWbAxMoug9Fg5nuFbYxK0vCnJQgwHSSGVuZHN0cmVhbQplbmRvYmoKNSAwIG9iago8PCAvQ0YgPDwgL1N0ZENGIDw8IC9BdXRoRXZlbnQgL0RvY09wZW4gL0NGTSAvQUVTVjMgL0xlbmd0aCAzMiA+PiA+PiAvRmlsdGVyIC9TdGFuZGFyZCAvTGVuZ3RoIDI1NiAvTyA8OTZmNTc5ZDI0OTY0ZTcwZGI5ZjJkOTBkNWE3YTQwYjgzNWJiNGI2NTNmZmQzOGVkNmQyNzU2NWYwMDgwYWU0OGQxOWYzNDk3NGUwNDc2NTY5MTlkNTU0ODYxMDQ4ZjY4PiAvT0UgPGVmMzM3YjI4NmY0MGM1NTI2ZTc0M2Y1YzgxYjEyMzRlMTY0NmQ4MDE4ZTUxZDljNTkzZWYwYTVmOTNhZGY5MDA+IC9QIC00IC9QZXJtcyA8OWEzNDRkZGM4NzA3MmJmNzg1M2VhNzJlNWYyNzE1OTU+IC9SIDYgL1N0bUYgL1N0ZENGIC9TdHJGIC9TdGRDRiAvVSA8ZmNmNjE1MDQ4NTg4MWQ1NWZkMWY2ZTk2Y2MyY2ZhNzdhMjIyNDg1ZmVjNDU5M2YzNjJkMmE5M2JlMmQxMmZkOTJlNDViMGEyNTg1MDRiNWM1ZDk3NGQ2ODlhZjI5ZmYxPiAvVUUgPGMzM2YzYjhmNGE2OTRlOTk2MTIyYmJlYTZhMTAzZjkwODUyZGE2OGRjMTQ2YmVjNzg2ZjcwMzhhNzU5YWU1MjY+IC9WIDUgPj4KZW5kb2JqCnhyZWYKMCA2CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAxNSAwMDAwMCBuIAowMDAwMDAwMTMwIDAwMDAwIG4gCjAwMDAwMDAxODkgMDAwMDAgbiAKMDAwMDAwMDI5NSAwMDAwMCBuIAowMDAwMDAwNDI5IDAwMDAwIG4gCnRyYWlsZXIgPDwgL1Jvb3QgMSAwIFIgL1NpemUgNiAvSUQgWzwwMGNiODNkOTgxMTI2NDZiMDU5ZWViZWNhMTYyNTY0OT48MDBjYjgzZDk4MTEyNjQ2YjA1OWVlYmVjYTE2MjU2NDk+XSAvRW5jcnlwdCA1IDAgUiA+PgpzdGFydHhyZWYKOTc2CiUlRU9GCg=='),c=>c.charCodeAt(0))],{type:'application/pdf'});

// Check encoded density and decode actual bytes, including files extracted from archives.
export async function examine(bytes, ext, spec) {
    const {w,h,dpi,ink=true,glyph=false}=spec;
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
    if(ext==='jpg'){
        requireThat(view.getUint16(0)===0xffd8 && view.getUint16(bytes.length-2)===0xffd9,'preview');
        requireThat(view.getUint32(6)===0x4a464946 && bytes[13]===1 &&
            view.getUint16(14)===Math.round(dpi) && view.getUint16(16)===Math.round(dpi),'bounds');
    }else{
        requireThat(view.getUint32(0)===0x89504e47,'preview');
        let found=0;
        for(let i=8;i+12<=bytes.length;i+=12+view.getUint32(i)){
            if(view.getUint32(i+4)!==0x70485973)continue;
            found++;
            const perMeter=Math.round(dpi*1000/25.4);
            requireThat(view.getUint32(i)===9 && view.getUint32(i+8)===perMeter &&
                view.getUint32(i+12)===perMeter && bytes[i+16]===1,'bounds');
        }
        requireThat(found===1,'bounds');
    }
    const img=new Image();
    const src=URL.createObjectURL(new Blob([bytes],{type:ext==='jpg'?'image/jpeg':'image/png'}));
    try{
        img.src=src;
        await img.decode();
        requireThat(img.naturalWidth===w && img.naturalHeight===h,'bounds');
        if(!ink)return;
        const canvas=document.createElement('canvas');
        canvas.width=1;
        canvas.height=1;
        const ctx=canvas.getContext('2d');
        function pixel(x,y){
            ctx.drawImage(img,Math.floor(x*dpi/72),h-Math.ceil(y*dpi/72),1,1,0,0,1,1);
            return ctx.getImageData(0,0,1,1).data;
        }
        requireThat(pixel(12,290).every(v=>v>240),'preview');
        const [r,g,b,a]=pixel(21,31);
        requireThat(b>r+50 && b>g+25 && a===255,'preview');
        if(glyph)requireThat(pixel(84,193).slice(0,3).every(v=>v<65),'preview');
    }finally{URL.revokeObjectURL(src);}
}
