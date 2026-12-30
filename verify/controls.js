export function requireThat(value, reason = 'sync') {
    if (!value) throw Error(reason);
}
export async function until(condition, reason = 'action-timeout') {
    const deadline = Date.now() + 15800;
    while (!await condition()) {
        requireThat(Date.now() < deadline, reason);
        await new Promise(resolve => setTimeout(resolve, 32));
    }
}
export function uiFor(frame) {
    const doc = frame.contentDocument;
    const win = doc.defaultView;
    const get = id => doc.getElementById(id);
    const input = get('pngSource');
    const picker = get('pngFile');
    const name = get('pngName');
    function click(id) {
        const target = get(id);
        requireThat(target && !target.disabled, 'controls');
        target.click();
    }
    function data(body, fileName = 'yard.html') {
        const transfer = new win.DataTransfer();
        transfer.items.add(new win.File([body], fileName, { type: 'text/html' }));
        return transfer;
    }
    function load(body, fileName) {
        picker.files = data(body, fileName).files;
        picker.dispatchEvent(new win.Event('change', { bubbles: true }));
    }
    function type(body) {
        requireThat(!input.disabled && !input.readOnly && !input.hidden, 'controls');
        input.value = body;
        input.dispatchEvent(new win.Event('input', { bubbles: true }));
    }
    function paste(text) {
        const editor = doc.querySelector('#pngCode .cm-content');
        requireThat(editor, 'controls');
        editor.focus();
        const transfer = new win.DataTransfer();
        transfer.setData('text/plain', text);
        const event = new win.ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: transfer });
        // Some engines make a new data store for a synthetic clipboard event.
        if (!event.clipboardData?.getData('text/plain')) event.clipboardData?.setData('text/plain', text);
        requireThat(event.clipboardData?.getData('text/plain') === text, 'events');
        requireThat(!editor.dispatchEvent(event), 'events');
    }
    const image=get('pngImage'), save=get('pngDownload'), note=get('pngStatus');
    function measure(field, pixels) {
        const box=get('png'+field);
        box.value=String(pixels);
        box.dispatchEvent(new win.Event('input',{bubbles:true}));
        requireThat(save.disabled && image.hidden,'preview');
    }
    async function ready(w,h) {
        await until(()=>!save.disabled && !image.hidden && image.complete && image.naturalWidth===w && image.naturalHeight===h,'preview');
        requireThat(get('pngSize').textContent===w+' × '+h+' px','labels');
    }
    async function unavailable() {
        await until(()=>note.classList.contains('png-warning'),'preview');
        requireThat(save.disabled && image.hidden && !image.hasAttribute('src') && !get('pngSize').textContent && note.textContent.trim().length>0,'preview');
    }
    async function png(file,w,h,points) {
        await ready(w,h);
        const anchor=win.HTMLAnchorElement.prototype;
        const original=anchor.click;
        let response, filename, clicks=0;
        // Read the actual download before its object URL is revoked.
        anchor.click=function() {
            if(!this.download) return original.call(this);
            ++clicks;
            filename=this.download;
            response=fetch(this.href);
        };
        try { click('pngDownload'); } finally { anchor.click=original; }
        requireThat(clicks===1 && file===filename,'labels');
        const result=await response;
        requireThat(result?.ok,'events');
        const blob=await result.blob();
        const png=new Uint8Array(await blob.arrayBuffer());
        requireThat(blob.type==='image/png' && Array.from(png.slice(0,8)).join(',')==='137,80,78,71,13,10,26,10','preview');
        const copy=new Uint8Array(await (await fetch(image.src)).arrayBuffer());
        requireThat(png.length===copy.length&&png.every((b,i)=>copy[i]===b),'preview');
        const a=new win.Image(), url=win.URL.createObjectURL(blob);
        try {
            a.src=url;
            await a.decode();
            requireThat(a.naturalWidth===w && a.naturalHeight===h,'preview');
            const canvas=doc.createElement('canvas');
            canvas.width=canvas.height=1;
            const ctx=canvas.getContext('2d',{willReadFrequently:true});
            for(const [x,y,red,green,blue,alpha=255,margin=0] of points) {
                ctx.clearRect(0,0,1,1);
                ctx.drawImage(a,x,y,1,1,0,0,1,1);
                const rgb=ctx.getImageData(0,0,1,1).data;
                requireThat([red,green,blue,alpha].every((v,i)=>Math.abs(rgb[i]-v)<=(i===3?0:margin)),'preview');
            }
        } finally { win.URL.revokeObjectURL(url); }
    }
    return { frame, doc, win, get, input, picker, name, click, data, load, type, paste, save, image, note, measure, ready, unavailable, png };
}
