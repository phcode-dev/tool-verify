import {pages} from './plan.js';
import {ok,until,picker,shown,intercept,paint} from './controls.js';

// Generated color tiles, no user images. The profile sample uses P3
// primaries, a 2.2 tone curve and an independent Little CMS sRGB reference.
export const images={"row":{"png":"iVBORw0KGgoAAAANSUhEUgAAAGAAAABACAIAAABqVuVZAAAAqUlEQVR4nO3YoQ2AUBAFQSA0AZr+BRVSwuQk+Tv61Oap2+/r3Sae0fX/74/h/XIKBAWCAkGBoEBQICgQFAgKBAWCAkGBoEBQIDjHD5LFtCAoEBQICgQFggJBgaBAUCAoEBQICgQFggJBgaB/ELQgKBAUCAoEBYICQYGgQFAgKBAUCAoEBYICQYGgfxC0ICgQFAgKBAWCAkGBoEBQICgQFAgKBAWCAkGB4AN8TQKLjLKn8QAAAABJRU5ErkJggg==","jpeg":"/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQIBAQEBAQIBAQECAgICAgICAgIDAwQDAwMDAwICAwQDAwQEBAQEAgMFBQQEBQQEBAT/2wBDAQEBAQEBAQIBAQIEAwIDBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAT/wAARCABAAGADAREAAhEBAxEB/8QAFwABAQEBAAAAAAAAAAAAAAAAAAcJCv/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAYAQEBAQEBAAAAAAAAAAAAAAAACAYKB//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AOVd0wPHwFYY9SACoMepABWGPUgArDHqQAVhj1IAMT14OS8BWGPUgAqDHqQAVhj1IAKwx6kAFYY9SADPdSDi3AVhj1IAKgx6kAFYY9SACsMepABWGPUgAxPXg5LwFYY9SACoMepABWGPUgArDHqQAVhj1IAM91IOLcBWGPUgArDHqQAVBj1IAKwx6kAFYY9SADE9eDkvAVhj1IAKwx6kAFQY9SACsMepABWGPUgAz3Uw4twFYYdSACsMepABUGPUgArDHqQAVhj1IAMT18OS8BWGHUgArDHqQAVBj1IAKwx6kAFYY9SAD//Z","webp":"UklGRlAAAABXRUJQVlA4TEQAAAAvX8APABmAIAb8D5uI6H9qAxCE/20TEf1PQU3bRlBodD/+NP+xOokFUzyO7kY2yKRtGgP75kGFDDuww60F93rYf8f8AQ=="},"col":{"png":"iVBORw0KGgoAAAANSUhEUgAAAEAAAABgCAIAAAAip+O/AAAAl0lEQVR4nO3XoQ2AQBBFQSA0AZr+BRVSwwryIJnRa17O3F/P414mrtH1+/fb8P5zBNQE1ATUBNQE1ATUBNT28Qf8Y37/AgJqAmoCagJqAmoCagJq9kBNQE1ATUBNQE1ATUBNQM0eqAmoCagJqAmoCagJqAmo2QM1ATUBNQE1ATUBNQE1ATV7oCagJqAmoCagJqAmoCag9gBqZQLPR/UDNAAAAABJRU5ErkJggg==","jpeg":"/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQIBAQEBAQIBAQECAgICAgICAgIDAwQDAwMDAwICAwQDAwQEBAQEAgMFBQQEBQQEBAT/2wBDAQEBAQEBAQIBAQIEAwIDBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAT/wAARCABgAEADAREAAhEBAxEB/8QAFwABAQEBAAAAAAAAAAAAAAAAAAcJCv/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAZAQEBAQEBAQAAAAAAAAAAAAAACAYJCgf/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwDlXemB8fAVhj1IAKgx6kAFYY9SADP9SDieArDHqQAVBj1IAKwx6kAEnbB51wFYY9SACoMepABWGPUgAz/Ug4ngKwx6kAFQY9SACsMepABJ2wedcBWGPUgArDHqQAVBj1IAM/1IOJ4CsMepABWGPUgAqDHqQASduHnXAVhh1IAKwx6kAFQY9SADP9TDieArDDqQAVhj1IAKgx6kAEnbh51wFYY9SACsMOpABWGPUgAz3Uw4ngKwx6kAFYYdSACsMepABH24edcBWGPUgArDHqQAVhh1IAM91MOJ4CsMepABWGPUgArDDqQAf//Z","webp":"UklGRlAAAABXRUJQVlA4TEMAAAAvP8AXABmAIAb8D5uI6H9qAxCE/20TEf1PQU3bSExo3P78aba1igVTPI7uRjbIpG0aA7smQgUPK9jRzYz6HvrfaX4AAA=="},"turn":"/9j/4AAQSkZJRgABAQAAAQABAAD/4QAiRXhpZgAATU0AKgAAAAgAAQESAAMAAAABAAgAAAAAAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQIBAQEBAQIBAQECAgICAgICAgIDAwQDAwMDAwICAwQDAwQEBAQEAgMFBQQEBQQEBAT/2wBDAQEBAQEBAQIBAQIEAwIDBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAT/wAARCABAAGADAREAAhEBAxEB/8QAFwABAQEBAAAAAAAAAAAAAAAAAAcJCv/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAYAQEBAQEBAAAAAAAAAAAAAAAACAYKB//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AOVd0wPHwFYY9SACoMepABWGPUgArDHqQAVhj1IAMT14OS8BWGPUgAqDHqQAVhj1IAKwx6kAFYY9SADPdSDi3AVhj1IAKgx6kAFYY9SACsMepABWGPUgAxPXg5LwFYY9SACoMepABWGPUgArDHqQAVhj1IAM91IOLcBWGPUgArDHqQAVBj1IAKwx6kAFYY9SADE9eDkvAVhj1IAKwx6kAFQY9SACsMepABWGPUgAz3Uw4twFYYdSACsMepABUGPUgArDHqQAVhj1IAMT18OS8BWGHUgArDHqQAVBj1IAKwx6kAFYY9SAD//Z","profile":"/9j/4AAQSkZJRgABAQAAAQABAAD/4gJwSUNDX1BST0ZJTEUAAQEAAAJgbGNtcwIQAABtbnRyUkdCIFhZWiAH6gAMAB4ABwAAAAphY3NwQVBQTAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA9tYAAQAAAADTLWxjbXMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAtkZXNjAAABCAAAAIRjcHJ0AAABjAAAACF3dHB0AAABsAAAABRjaGFkAAABxAAAACxyWFlaAAAB8AAAABRiWFlaAAACBAAAABRnWFlaAAACGAAAABRyVFJDAAACLAAAAA5nVFJDAAACLAAAAA5iVFJDAAACLAAAAA5jaHJtAAACPAAAACRkZXNjAAAAAAAAAA1SR0IgYnVpbHQtaW4AAAAAAAAAAA0AUgBHAEIAIABiAHUAaQBsAHQALQBpAG4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB0ZXh0AAAAAE5vIGNvcHlyaWdodCwgdXNlIGZyZWVseQAAAABYWVogAAAAAAAA9tYAAQAAAADTLXNmMzIAAAAAAAEMQgAABd7///MlAAAHkwAA/ZD///uh///9ogAAA9wAAMBuWFlaIAAAAAAAAIPfAAA9v////7tYWVogAAAAAAAAKDgAABELAADIuVhZWiAAAAAAAABKvwAAsTcAAAq5Y3VydgAAAAAAAAABAjMAAGNocm0AAAAAAAMAAAAArhQAAFHsAABD1wAAsKQAACZmAAAPXP/bAEMAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAgIBAQIBAQECAgICAgICAgIBAgICAgICAgICAv/bAEMBAQEBAQEBAQEBAQIBAQECAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAv/AABEIACAAIAMBIgACEQEDEQH/xAAVAAEBAAAAAAAAAAAAAAAAAAAACP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAWAQEBAQAAAAAAAAAAAAAAAAAACAn/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdwETt4AAAAAAH/9k=","reference":[213,64,52],"pin":"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGOQktwEAAE2AOYA1q56AAAAAElFTkSuQmCC","motion":"iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAACGFjVEwAAAACAAAAAPONk3AAAAAaZmNUTAAAAAAAAAAgAAAAIAAAAAAAAAAAAGQD6AAAcyZw9wAAADtJREFUeJxjlJLcxEAKUCFJNQMDE4nqSQajFoxaMGrBqAWjFlADsJBcwJMIhn4QjVowasGoBaMWjAgLAPrkAW+3n+KOAAAAGmZjVEwAAAABAAAAIAAAACAAAAAAAAAAAABkA+gAAOhVmiMAAAAsZmRBVAAAAAJ4nO3NMQEAAAjDMMC/ZzDBvlRA01vZJvwHAAAAAAAAAAAAbx2jxAE/IHQ/+QAAAABJRU5ErkJggg=="};
export const bytes=data=>Uint8Array.from(atob(data),x=>x.charCodeAt(0));
export const expect=(actual,expected,why='sync')=>ok(JSON.stringify(actual)===JSON.stringify(expected),why);

export async function open(frame,small=false){
    localStorage.removeItem('phcode-language');
    const old=frame.contentDocument;
    frame.width=small?367:1122;
    frame.height=815;
    frame.src=pages[0].path;
    await until(()=>{
        const d=frame.contentDocument;
        return d&&d!==old&&d.location.pathname===pages[0].path&&d.getElementById('cropPanel')&&d.querySelector('footer');
    },'navigation');
    const doc=frame.contentDocument,win=doc.defaultView;
    const get=part=>doc.getElementById('crop'+part);
    const button=shape=>get('Shapes').querySelector('[data-shape="'+shape+'"]');
    const io=intercept(win);
    const ready=()=>until(()=>doc.readyState==='complete'&&!get('Open').disabled&&!get('Example').disabled,'load-timeout');
    const use=el=>{
        ok(shown(el)&&!el.matches(':disabled'));
        el.click();
    };
    const click=k=>use(get(k));
    const pick=shape=>{
        use(button(shape));
        ok(button(shape).getAttribute('aria-pressed')==='true','selection');
    };
    const type=(k,v,action='insertText')=>{
        const edit=get(k);
        ok(shown(edit)&&!edit.disabled,'controls');
        edit.value=String(v);
        edit.dispatchEvent(new win.InputEvent('input',{bubbles:true,inputType:action,data:String(v)}));
    };
    const box=()=>['x','y','width','height'].map(key=>Number(get(key).value));
    const css=()=>get('Css').textContent;
    const choose=(data,name='tiles.png',drop=false)=>picker(doc,get(drop?'Panel':'Source'),data,name,drop);
    const idle=()=>get('Panel').getAttribute('aria-busy')==='false';
    const done=()=>until(idle,'action-timeout');
    const photo=async(data=images.row.png,name='tiles.png',drop=false)=>{
        choose(bytes(data),name,drop);
        await done();
        ok(get('Error').hidden&&shown(get('Image'))&&!get('Download').disabled&&css(),'preview');
    };
    const clear=()=>{
        if(shown(get('Clear')))click('Clear');
        ok(shown(get('Empty'))&&!shown(get('Image'))&&!css()&&!get('Info').textContent&&
            get('Download').disabled&&get('Copy').disabled&&get('Snippet').hidden&&!get('Source').files.length,'reset');
    };
    const write=async(block=false)=>{
        if(!get('Snippet').open)get('Snippet').querySelector('summary').click();
        const copied=io.write(get('Copy'),block);
        await until(()=>get('Feedback').textContent===get(block?'MsgBlocked':'MsgCopied').textContent,'copy');
        if(block)ok(!copied && String(win.getSelection())===css(),'selection');
        else ok(copied===css()&&copied.length>100,'copy');
        return copied;
    };
    const save=async(name='tiles_cropped.png')=>{
        const offset=io.saved.length;
        click('Download');
        await done();
        ok(io.saved.length===offset+1,'events');
        const {name:label,blob}=io.saved[offset];
        ok(label===name,'labels');
        ok(blob&&blob.type==='image/png','selection');
        return pixels(blob);
    };
    return {frame,doc,win,get,click,button,pick,type,box,css,choose,ready,done,photo,clear,write,save,files:io.saved};
}

async function pixels(blob){
    const data=new Uint8Array(await blob.slice(0,8).arrayBuffer());
    expect([...data],[137,80,78,71,13,10,26,10],'selection');
    const image=new Image();
    const url=URL.createObjectURL(blob);
    try{
        await new Promise((resolve,reject)=>{
            image.onload=resolve;
            image.onerror=()=>reject(Error('preview'));
            image.src=url;
        });
        const canvas=document.createElement('canvas');
        const w=canvas.width=image.naturalWidth,h=canvas.height=image.naturalHeight;
        const g=canvas.getContext('2d');
        g.drawImage(image,0,0);
        const raw=g.getImageData(0,0,w,h).data;
        return {w,h,at:(x,y)=>Array.from(raw.subarray(4*(y*w+x),4*(y*w+x+1)))};
    }finally{
        URL.revokeObjectURL(url);
    }
}
