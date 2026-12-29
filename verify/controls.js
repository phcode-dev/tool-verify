import {card,gray,ink,scan,srgb} from './locales.js';
export {card,gray,ink,scan,srgb};
export function requireThat(ok,code='preview'){if(!ok)throw Error(code);}
const utf8=s=>new TextEncoder().encode(s);
const bin=(...data)=>new Uint8Array(data);
function uint(n){
    return bin(n>>>24,n>>>16,n>>>8,n);
}
function orientation(code){
    return bin(77,77,0,42,0,0,0,8,0,1,1,18,0,3,0,0,0,1,0,code,0,0,0,0,0,0);
}
export function jpeg(code=1,photo=card){
    const parts=[utf8('Exif\0\0'),orientation(code)];
    const length=parts[0].length+parts[1].length+2;
    const note=utf8('Trial message');
    return new Blob([bin(255,216,255,225,0,length),...parts,bin(255,254,0,note.length+2),note,
        photo.subarray(2)],{type:'image/jpeg'});
}
async function deflate(bytes) {
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
}
function chunk(name,bytes=bin()){
    const tag=utf8(name);
    let crc=0xffffffff;
    for(const part of [tag,bytes])for(const value of part){
        crc^=value;
        for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
    }
    return new Blob([uint(bytes.length),tag,bytes,uint(~crc)]);
}
export async function png(w=80,h=48,options={}){
    const {kind=6,depth=8,rotate,icc,dpi,animated,broken,interlaced,omitData,gradient}=options;
    const data=[bin(137,80,78,71,13,10,26,10),
        chunk('IHDR',new Uint8Array([...uint(w),...uint(h),depth,kind,0,0,+!!interlaced]))];
    if(rotate)data.push(chunk('eXIf',orientation(rotate)));
    if(dpi){
        const unit=uint(Math.round(dpi/0.0254));
        data.push(chunk('pHYs',bin(...unit,...unit,1)));
    }
    if(icc)data.push(chunk('iCCP',bin(...utf8('Garden'),0,0,...await deflate(srgb))));
    if(animated)data.push(chunk('acTL',bin(0,0,0,2,0,0,0,1)));
    if(kind===3)data.push(chunk('PLTE',bin(42,146,186,155,24,48)),chunk('tRNS',bin(85,255)));
    const pixel={0:[42],2:[42,146,186],3:[0],4:[42,85],6:[42,146,186,85]}[kind];
    const parts=[];
    const scans=interlaced?[[0,0,8,8],[4,0,8,8],[0,4,4,8],[2,0,4,4],[0,2,2,4],[1,0,2,2],[0,1,1,2]]:[[0,0,1,1]];
    if(!omitData)for(const [x,y,stepX,stepY] of scans){
        const stride=Math.ceil(Math.ceil((w-x)/stepX)*pixel.length*depth/8);
        if(stride<=0)continue;
        const row=new Uint8Array(1+stride);
        if(depth>=8){
            const bytes=depth===16?pixel.flatMap(v=>[v,7]):pixel;
            for(let p=1;p<=stride;p+=bytes.length)row.set(bytes,p);
        }else row.fill(0x55,1);
        for(let r=y;r<h;r+=stepY){
            if(gradient) {
                const copy=row.slice();
                for(let p=1;p<=stride;p+=pixel.length){
                    copy[p]=(p*7+r)%256;
                    copy[p+1]=(p+r*9)%256;
                }
                parts.push(copy);
            }else parts.push(row);
        }
    }
    const bytes=await deflate(new Blob(parts));
    data.push(chunk('IDAT',broken?bytes.slice(0,-4):bytes),chunk('IEND'));
    return new Blob(data,{type:'image/png'});
}

// Read just the page tree, boxes and image dimensions emitted for our synthetic cases.
// Every offset below refers to bytes. A one-byte decoder keeps binary stream offsets intact.
const ascii = new TextDecoder('latin1');
export async function expand(bytes, how='deflate') {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(how));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}
const number = (record,key) => Number(new RegExp('/'+key+'\\s+(\\d+)\\b').exec(record)?.[1]);
export async function readPdf(bytes) {
    const source = ascii.decode(bytes);
    requireThat(source.startsWith('%PDF-') && source.trimEnd().endsWith('%%EOF'), 'preview');
    const objects = new Map(), images = [], streams = new Map(), media=[];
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
        streams.set(Number(m[1]),{head:entry,bytes:bytes.subarray(start,start+size)});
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
            const painting=streams.get(number(obj,'Contents'))||streams.get(+/\/Contents\s*\[\s*(\d+)/.exec(obj)?.[1]);
            const ref=/\/XObject\s*<<\s*\/[^\s]+\s+(\d+)\s+0\s+R/.exec(obj);
            const photo=streams.get(+ref?.[1]);
            requireThat(painting && photo,'preview');
            media.push({photo,painting});
            boxes.push([Number(rect[1]),Number(rect[2]),number(obj,'Rotate') || 0]);
        }
    }
    const root = [...objects.values()].find(o=>/\/Type\s*\/Catalog\b/.test(o));
    walk(number(root,'Pages'));
    requireThat(boxes.length>0,'preview');
    for(const row of media){
        row.commands=ascii.decode(await expand(row.painting.bytes));
        row.width=number(row.photo.head,'Width');
        row.height=number(row.photo.head,'Height');
        requireThat(row.width && row.height && /\sDo\b/.test(row.commands),'preview');
    }
    return {boxes,images,media,streams};
}
