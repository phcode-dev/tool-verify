import { check, wait } from './controls.js';

export function verifyExport(ui, count, kind) {
    const palette=ui.read(), tiles=ui.items();
    check(tiles.length===count && palette.kind===kind && palette.count===String(count));
    const source=palette.data;
    const json=kind==='css' ? null : JSON.parse(source);
    if (kind==='tokens') check(json.palette.$type==='color');
    const exported=kind==='css' ? new Map([...source.matchAll(/--palette-([a-z0-9-]+):\s*(#[0-9A-F]{6});/gi)].map(m=>[m[1],m[2]])) : json.palette;
    check((kind==='css' ? exported.size : Object.keys(exported).length)===count*2+Number(kind==='tokens'));
    tiles.forEach((item,i)=>{
        const n=i+1;
        for (const foreground of [true,false]) {
            const tag=foreground ? 'on-' : '';
            const key=tag+'color-'+n;
            const value=item.dataset[foreground?'foreground':'color'];
            check(/^#[0-9A-F]{6}$/i.test(value));
            if (kind==='css') check(exported.get(key)===value,'css');
            if (kind==='tailwind') check(exported[tag+n]===value);
            if (kind==='tokens') {
                const token=exported[key].$value;
                check(token.hex===value && token.colorSpace==='srgb' && token.alpha===1);
                check(token.components.length===3 && token.components.every((v,j)=> Math.round(v*255)===parseInt(value.slice(1+2*j,3+2*j),16)));
            }
        }
    });
}

export async function fileFor(ui,kind) {
    const win=ui.doc.defaultView;
    const objects=new Map();
    const create=win.URL.createObjectURL, link=win.HTMLAnchorElement.prototype, send=link.click;
    let download;
    try {
        win.URL.createObjectURL=function(data) {
            const url=create.call(this,data);
            objects.set(url,data);
            return url;
        };
        link.click=function() {
            download={file:this.download, body:objects.get(this.href)};
        };
        ui.by('DownloadBtn').click();
        await wait(()=>download,'events');
        check(download.file===(kind==='css'?'palette.css':'palette.'+kind+'.json'),'selection');
        check((await download.body.text()).trim()===ui.read().data,'preview');
    } finally {
        win.URL.createObjectURL=create;
        link.click=send;
    }
}
