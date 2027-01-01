import {pages} from './plan.js';
import {ok,until,during,shown,intercept} from './controls.js';

// Synthetic color tiles, one-pixel GIFs and generated PNG boundaries.
export const tiles={"png":"iVBORw0KGgoAAAANSUhEUgAAAGAAAABACAIAAABqVuVZAAAAqUlEQVR4nO3YoQ2AUBAFQSA0AZr+BRVSwuQk+Tv61Oap2+/r3Sae0fX/74/h/XIKBAWCAkGBoEBQICgQFAgKBAWCAkGBoEBQIDjHD5LFtCAoEBQICgQFggJBgaBAUCAoEBQICgQFggJBgaB/ELQgKBAUCAoEBYICQYGgQFAgKBAUCAoEBYICQYGgfxC0ICgQFAgKBAWCAkGBoEBQICgQFAgKBAWCAkGB4AN8TQKLjLKn8QAAAABJRU5ErkJggg==","jpeg":"/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQIBAQEBAQIBAQECAgICAgICAgIDAwQDAwMDAwICAwQDAwQEBAQEAgMFBQQEBQQEBAT/2wBDAQEBAQEBAQIBAQIEAwIDBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAT/wAARCABAAGADAREAAhEBAxEB/8QAFwABAQEBAAAAAAAAAAAAAAAAAAcJCv/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAYAQEBAQEBAAAAAAAAAAAAAAAACAYKB//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AOVd0wPHwFYY9SACoMepABWGPUgArDHqQAVhj1IAMT14OS8BWGPUgAqDHqQAVhj1IAKwx6kAFYY9SADPdSDi3AVhj1IAKgx6kAFYY9SACsMepABWGPUgAxPXg5LwFYY9SACoMepABWGPUgArDHqQAVhj1IAM91IOLcBWGPUgArDHqQAVBj1IAKwx6kAFYY9SADE9eDkvAVhj1IAKwx6kAFQY9SACsMepABWGPUgAz3Uw4twFYYdSACsMepABUGPUgArDHqQAVhj1IAMT18OS8BWGHUgArDHqQAVBj1IAKwx6kAFYY9SAD//Z","webp":"UklGRlAAAABXRUJQVlA4TEQAAAAvX8APABmAIAb8D5uI6H9qAxCE/20TEf1PQU3bRlBodD/+NP+xOokFUzyO7kY2yKRtGgP75kGFDDuww60F93rYf8f8AQ==","alpha":"iVBORw0KGgoAAAANSUhEUgAAAAMAAAABCAYAAAAb4BS0AAAAE0lEQVR4nGOQqjjNIFVx+j8IAwAglQYWhSwgIQAAAABJRU5ErkJggg==","broken":"iVBORw0KGgoAAAANSUhEUgAAAAMAAAABCAYAAAAb4BS0AAAAE0lEQVR4nGOQqjjNIFVx+j8IAwAgnQYWiz9xmQAAAABJRU5ErkJggg==","large":"iVBORw0KGgoAAAANSUhEUgAAQAEAAAABCAYAAADJXd1mAAAAXElEQVR4nO3DAQ0AAAgDoOcw6TsaSovARqab6Z6qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqo+GRUKNxOHmwwAAAAASUVORK5CYII=","gif":"R0lGODlhAQABAIAAABlUpP775CH5BAAKAAAALAAAAAABAAEAAAICRAEAOw==","dynamic":"R0lGODlhAQABAIAAABlUpP775CH5BAAKAAAALAAAAAABAAEAAAICRAEAIfkEAAoAAAAsAAAAAAEAAQAAAgJMAQA7"};
export const uri=(data,format='png')=>'data:image/'+format+';base64,'+data;
export const bytes=s=>Uint8Array.from(atob(s),char=>char.charCodeAt(0));

export async function open(frame,item) {
    localStorage.removeItem('phcode-language');
    const previous=frame.contentDocument;
    frame.width=['phone','focus','rtl','resize','spanish','guide'].includes(item.id)?320:1070;
    frame.height=801;
    const lang=item.id==='guide'?'fr':'en';
    const path=pages.find(x=>x.lang===lang).path;
    frame.src=path;
    await until(()=>{
        const d=frame.contentDocument;
        return d&&d!==previous&&d.location.pathname.endsWith(path)&&d.querySelector('#biPanel')&&d.querySelector('footer');
    },'navigation');
    const doc=frame.contentDocument,win=doc.defaultView,ops=intercept(win);
    const get=s=>doc.getElementById('bi'+s), source=get('Source');
    const image=()=>get('Photo').querySelector('img');
    const loaded=()=>until(()=>!get('Example').disabled);
    const ready=async()=>{
        await until(()=>!get('Download').disabled&&image()&&shown(image())&&image().complete&&image().naturalWidth>0,'preview');
    };
    function type(value,clip=false) {
        if (clip) {
            const clipboardData=new win.DataTransfer();
            clipboardData.setData('text/plain',value);
            source.focus();
            ok(source.dispatchEvent(new win.ClipboardEvent('paste',{clipboardData,cancelable:true,bubbles:true})),'events');
            ok(source.dispatchEvent(new win.InputEvent('beforeinput',{data:value,inputType:'insertFromPaste',bubbles:true,cancelable:true})),'events');
        }
        source.value=value;
        source.dispatchEvent(new win.InputEvent('input',{inputType:clip?'insertFromPaste':'insertText',bubbles:true,data:value}));
    }
    function supply(data,name='cloud.b64',drag=false,stall=false) {
        const carrier=new win.DataTransfer(),file=new win.File([data],name);
        carrier.items.add(file);
        let release;
        if(stall){
            const original=file.arrayBuffer.bind(file);
            file.arrayBuffer=()=>new Promise(done=>{release=()=>done(original());});
        }
        if(drag){
            for(const action of ['dragover','drop']){
                ok(!source.dispatchEvent(new win.DragEvent(action,{cancelable:true,bubbles:true,dataTransfer:carrier})),'selection');
            }
            carrier.items.clear();
        }else{
            get('File').files=carrier.files;
            get('File').dispatchEvent(new win.Event('change',{bubbles:true}));
        }
        if(stall)return async()=>{await until(()=>!!release,'selection');release();};
    }
    async function verifyFile(file,name,data) {
        ok(file.name===name,'labels');
        const contents=new Uint8Array(await file.blob.arrayBuffer());
        const expected=typeof data==='string'?new TextEncoder().encode(data):data;
        ok(contents.length===expected.length&&contents.every((v,i)=>expected[i]===v),'preview');
    }
    const save=(name,data)=>verifyFile(ops.save(get('Download')),name,data);
    return {frame,doc,win,ops,get,source,image,loaded,ready,type,supply,save,verifyFile};
}

export async function early(ui,item) {
    const {doc,get,source,ready,loaded,supply,type,save}=ui;
    const {id,slot}=item;
    let question;
    await during(slot,async()=>{
        if(id==='guide'){
            await loaded();
            question=doc.querySelector('.tool-faq details:not([open])');
            ok(question);
            question.querySelector('summary').click();
            ok(question.open,'events');
            return;
        }
        if(id==='text-then-file')type(tiles.jpeg);
        if(id==='open-at-start'){
            const input=get('File'),control=input.closest('label');
            let called=false;
            ok(shown(control)&&!input.disabled);
            input.addEventListener('click',e=>{called=true;e.preventDefault();},{once:true});
            control.click();
            ok(called,'events');
        }
        supply(tiles.png,'prior.b64',id==='drag-at-start');
        if(id==='file-then-text'||id==='file-then-blank')type(tiles.jpeg);
        if(id==='file-then-blank')type('');
    });
    await loaded();
    if(id==='guide'){
        await until(()=>doc.querySelector('.language-option.active')?.dataset.lang==='fr','language');
        ok(question.open,'events');
    }else if(id==='file-then-blank'){
        ok(get('Name').hidden&&!source.value&&get('Download').disabled&&!get('Photo').querySelector('img'),'reset');
    }else{
        await ready();
        const changed=id==='file-then-text',data=changed?tiles.jpeg:tiles.png;
        ok(source.value===data,'selection');
        await save(changed?'image.jpg':'prior.png',bytes(data));
    }
}
