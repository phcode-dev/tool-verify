import { waitFor, ensure, download } from './controls.js';
import { pages } from './plan.js';

// Generated test patterns: four quadrants on a rotated 60 by 40 grid,
// transparent orange and an alternating two-frame WebP.
const samples = {
    "jpg": "/9j/4QA+RXhpZgAASUkqAAgAAAACAA4BAgAQAAAAJgAAABIBAwABAAAABgAAAAAAAABQaWVyLTQxLW1hcmtlcgAA/+AAEEpGSUYAAQEAAAEAAQAA/9sAQwABAQEBAQEBAQEBAQEBAQECAgEBAQEDAgICAgMDBAQDAwMDBAQGBQQEBQQDAwUHBQUGBgYGBgQFBwcHBgcGBgYG/9sAQwEBAQEBAQEDAgIDBgQDBAYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYG/8AAEQgAKAA8AwERAAIRAQMRAf/EABkAAQADAQEAAAAAAAAAAAAAAAAGCAkHCv/EADMQAAEAAg0LBQAAAAAAAAAAAAAGFwIDBRESExllZ6Wn4+UBBwgUFjY3g4WztAkhJTIz/8QAGgEBAAMBAQEAAAAAAAAAAAAAAAgJCgcFC//EAD4RAAEAAgoOBwkAAAAAAAAAAAAEEgIDBgkTGmeEpeUHFBUXGTM4ZGajpLTj5AERNzmDs7UFChYYISIjJDT/2gAMAwEAAhEDEQA/AM1zSwVXgAAEsQbely+f2WZCd8VyN3QTTfkYsYemO8DcrPvTUwsIZdzaQAAAACp5tgPnPgAAEsQbely+f2WZCd8VyN3QTTfkYsYemO8DcrPvTUwsIZdzaQAAAAC8EkpT/ZViRJCNGSZ01VJjXwcmkOycyJJSn+yrEhGjJM6aqkYOTSHZOZEkpT/ZViQjRkmdNVSMHJpDsnMkbS703VRI86GcNc20Oz0V8OrvVI6PbWLR+uvM4MGOhfXK/Be9n38nPLK3vAvzWuBSnA/AVoW+p+e6kPBwDYwScVc5pWWgVMYxVWW+vUr0+y59xeDX9rtdmuGu1cXr/SVtOGtxj0oH9CyVBwdtQuIZrqKfasux4mraequvCG1/DMtZwzpcaCk0pmqgraequvBfwzLWcMRoKTSmaqCtp6q68F/DMtZwxGgpNKZqoK2nqrrwX8My1nDEaCk0pmqj0QFHZNQAAA4XpK8FE06d57QdSsLdpiH4nlNhBl8nyKnRzPf0UyjJ7GU0AAAAG6BVubmAAADhekrwUTTp3ntB1Kwt2mIfieU2EGXyfIqdHM9/RTKMnsZTQAAAAf/Z",
    "png": "iVBORw0KGgoAAAANSUhEUgAAADwAAAAoAgMAAADf1XFsAAAANmVYSWZJSSoACAAAAAIADgECABAAAAAmAAAAEgEDAAEAAAAGAAAAAAAAAFBpZXItNDEtbWFya2VyAACRtzJ8AAAADFBMVEUgYOD6NjbyyQUW1BStgz2fAAAAHklEQVQoz2NggADWUAhgGOWTxl8FAev/Q8AonzQ+AE+wJQhctAKdAAAAAElFTkSuQmCC",
    "webp": "UklGRpwAAABXRUJQVlA4WAoAAAAIAAAAOwAAJwAAVlA4TEAAAAAvO8AJAB8gECACnMhy61Aggsjc/lATTCAkIJLsg/lWzn88QRUdFDWSpKxENrlHEnEE7DOi/xOw8UpcHIQ5cHEARVhJRjYAAABJSSoACAAAAAIADgECABAAAAAmAAAAEgEDAAEAAAAGAAAAAAAAAFBpZXItNDEtbWFya2VyAAA=",
    "clear": "UklGRioAAABXRUJQVlA4TB0AAAAvO8AJEA8wgAM/GfMf8CCTtsn8i66FnRH9j2rwGwA=",
    "motion": "UklGRtQAAABXRUJQVlA4WAoAAAACAAAAFwAAFwAAQU5JTQYAAAD/////AABBTk1GTgAAAAAAAAAAABcAABcAAFAAAAJWUDggNgAAABADAJ0BKhgAGAA+kUKcSiWjoqGoCACwEgllAHYAAICgoAD+75rH/WoXbeR//8K1vZ7A9RwAAEFOTUZSAAAAAAAAAAAAFwAAFwAAUAAAAFZQOCA6AAAAFAMAnQEqGAAYAD6RQpxKAoCAAAEgllAMz+gH4AAEGUEAAP7e1j/82BXNc+/3/+We8xu9q8i/AAAAAA=="
};
export const pattern = (kind,name) => new File([Uint8Array.from(atob(samples[kind]), c=>c.charCodeAt(0))],
    name || 'pier.'+kind, { type: kind==='jpg'?'image/jpeg':kind==='png'?'image/png':'image/webp' });

export async function drawing(name='kite.png', width=76, height=48, detail=true) {
    const canvas=document.createElement('canvas');
    canvas.width=width;
    canvas.height=height;
    const pen=canvas.getContext('2d');
    pen.fillStyle='#f1f1f1'; pen.fillRect(0,0,width,height);
    if (detail) {
        pen.fillStyle='#ee1133'; pen.fillRect(0,0,width/8,height);
        pen.fillStyle='#22ee55'; pen.fillRect(width/4,0,width/2,height/6);
        pen.clearRect(width*0.4,height*0.4,width/5,height/5);
    }
    const blob=await new Promise(resolve=>canvas.toBlob(resolve));
    ensure(blob,'initial');
    return new File([blob],name,{type:'image/png'});
}

export function loadState(doc, old, path) {
    if (!doc || doc===old) return 'previous';
    if (doc.location.pathname!==path) return 'destination';
    if (doc.readyState!=='complete') return 'loading';
    return doc.querySelector('#resizeChoose:enabled') ? 'ready' : 'control';
}

export async function open(frame, route=pages[0], width=390, timing={}) {
    localStorage.removeItem('phcode-language');
    const old=frame.contentDocument;
    frame.width=width;
    frame.height=850;
    frame.src=route.path;
    const start=performance.now();
    let last=start;
    await waitFor(()=>{
        const now=performance.now();
        timing.gap=Math.max(timing.gap||0,Math.round(now-last));
        timing.ms=Math.round(now-start);
        last=now;
        timing.state=loadState(frame.contentDocument,old,route.path);
        return timing.state==='ready';
    },'load-timeout');
    const doc=frame.contentDocument, win=frame.contentWindow;
    const control = part=>doc.getElementById('resize'+part);
    ensure(doc.documentElement.lang.toLowerCase()===route.lang.toLowerCase() &&
        doc.querySelector('link[rel=canonical]').href==='https://phcode.dev'+route.path,'page-language');
    const list=()=>[...control('List').querySelectorAll('li')];
    const idle=()=>!control('Choose').disabled;
    async function attach(files,expected=files.length,via='browse') {
        const box=new win.DataTransfer();
        // Use the same window as the file picker, as a native selection would.
        for(const f of files) box.items.add(new win.File([f],f.name,{type:f.type}));
        if(via==='drop') {
            const zone=control('Workbench');
            const event=new win.Event('drop',{bubbles:true,cancelable:true});
            Object.defineProperty(event,'dataTransfer',{value:box});
            zone.dispatchEvent(event);
        } else {
            const picker=control('Input');
            picker.files=box.files;
            picker.dispatchEvent(new win.Event('change',{bubbles:true}));
        }
        await waitFor(()=>idle() && list().length===expected,'selection');
    }
    function set(part,value) {
        const field=control(part);
        field.value=String(value);
        field.dispatchEvent(new win.Event('input',{bubbles:true}));
    }
    function size(width,height='',crop=false) {
        doc.querySelector('input[name="resizeMode"][value="'+(crop?'crop':'fit')+'"]').click();
        set('Width',width);
        set('Height',height);
    }
    async function save() {
        const a=control('Download');
        ensure(!control('Submit').disabled && !control('Submit').hidden,'controls');
        control('Submit').click();
        await waitFor(idle,'action-timeout');
        ensure(!a.hidden && a.download,'preview');
        return download(a);
    }
    async function clear() {
        control('Clear').click();
        await waitFor(()=>!list().length && !control('Download').hasAttribute('href'),'reset');
    }
    return {frame,win,doc,control,list,idle,attach,size,save,set,clear};
}
