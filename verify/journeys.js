import {start} from './entry.js';
import {check,same,until,click,set,save,visible,paint} from './controls.js';
import {waitForHold} from './navigation.js';

let plain;
export async function run(frame,{id,lang,mode}){
    // The initial page demonstrates both early input and recovery without the viewer.
    const early=id==='launch'?doc=>{
        const fields=[...doc.querySelectorAll('.grid-workbench :is(button,input,select)')];
        check(fields.length>9 && fields.every(e=>e.matches(':disabled')),'initial');
    }:undefined;
    const missing=early && waitForHold(1,15000).then(async()=>{
        check((await fetch('/resume/1')).status===204,'recovery');
    });
    const app=id==='readable'?plain:await start(frame,'#gridReset',{early,width:id==='initial'?320:386});
    const {doc,language}=app;
    const get=name=>app.get('grid'+name);
    const undo=get('Undo'),label=get('ItemLabel'),gap=get('ColumnGap');
    const tile=()=>get('Preview').contentDocument?.querySelector('.grid-item');
    const code=()=>get('Code').textContent;
    await until(()=>tile()&&!get('Reset').matches(':disabled'),'preview');
    function panel(to) {
        const toggle=get(to+'Toggle');
        if(visible(toggle)&&toggle.getAttribute('aria-pressed')!=='true')click(toggle);
    }
    const edit=async()=>{
        panel('Controls');
        const item=get('ItemSelect').getBoundingClientRect();
        check(item.width>=44&&item.height>=44,'bounds');
        set(gap,'32');set(label,'Trail maps');
        panel('Preview');
        const dimensions=get('Viewport').getBoundingClientRect();
        check(dimensions.width>=44&&dimensions.height>=44,'bounds');
        await until(()=>tile()?.textContent==='Trail maps' && code().includes('column-gap: 32px;'),'preview');
    };
    if(early){
        await missing;
        check(visible(get('Code')) && !visible(get('CodeEditor')),'recovery');
        const preset=doc.querySelector('[data-preset=sidebar]');
        click(preset);
        check(preset.getAttribute('aria-pressed')==='true'&&!undo.disabled);
        click(undo);
        plain=app;return;
    }
    if(id==='readable'){
        await edit();await language('fr');
        check(visible(get('Code')) && code().includes('column-gap: 32px;'),'recovery');
        same(tile().textContent,'Trail maps','preview');plain=null;return;
    }
    await until(()=>visible(get('CodeEditor')),'load-timeout');
    if(id==='initial'){
        const next=await language('de',true);
        await until(()=>next.getElementById('gridPreview').contentDocument?.querySelector('.grid-item'),'preview');
        await next.fonts.ready;
        const action=next.getElementById('gridCopy');
        const body=action.closest('.grid-code-header').getBoundingClientRect();
        const bounds=action.getBoundingClientRect();
        check(bounds.height>=44 && bounds.left>=body.left-1 && bounds.right<=body.right+1,'layout');
        const french=await start(frame,'#gridReset',{lang:'fr',width:320});
        await until(()=>visible(french.get('gridCodeEditor')),'load-timeout');
        function containsButton(id,group){
            const button=french.get(id),rect=button.getBoundingClientRect();
            const row=button.closest(group).getBoundingClientRect();
            check(rect.height>=44&&rect.left>=row.left-1&&rect.right<=row.right+1,'layout');
        }
        containsButton('gridCopy','.grid-code-header');
        frame.width=768;
        await until(()=>french.win.innerWidth>=755&&visible(french.get('gridRemove')),'layout');
        await paint();
        containsButton('gridRemove','.grid-item-actions');
    }else if(id==='save-twice'){
        await edit();
        const read=async()=>new TextDecoder().decode(await save(get('Download'),'phoenix-grid.html'));
        const html=await read();
        check(html.includes('column-gap: 32px;')&&html.includes('>Trail maps</div>'),'css');
        await language('de');const translated=await read();
        check(translated.includes('column-gap: 32px;')&&translated.includes('>Trail maps</div>'),'active-language');
        same([label.value,gap.value,tile().textContent,undo.disabled],['Trail maps','32','Trail maps',false]);
    }else if(id==='history'){
        await edit();click(get('Reset'));await language('es');click(undo);
        same(tile().textContent,'Trail maps');click(undo);same([label.value,gap.value],['','32']);
        click(undo);check(undo.disabled&&gap.value==='20','reset');
    }else if(mode==='tiles'){
        await edit();await language(lang);
        check(code().includes('column-gap: 32px;')&&!undo.disabled,'css');
        same([tile().textContent,label.value],['Trail maps','Trail maps']);
    }else if(mode==='width'){
        set(get('Viewport'),'375');click(get('HtmlTab'));await language(lang);await paint();
        same([get('Viewport').value,get('HtmlTab').getAttribute('aria-selected')],['375','true']);
        check(code().includes('<div class="grid">')&&get('PreviewSize').textContent.includes('375px'),'layout');
    }else if(mode==='rejected'){
        panel('Controls');const columns=get('Columns'),error=get('Error');
        set(columns,'1');const previous=error.textContent;check(previous);
        await language(lang);
        check(columns.value==='1'&&columns.getAttribute('aria-invalid')==='true'&&visible(columns));
        check(error.textContent!==previous&&error.textContent===app.get('GRID_TOO_SMALL').textContent,'translation');
        check(code().includes('repeat(3,'),'css');
        set(columns,'4');check(!error.textContent&&code().includes('repeat(4,'),'recovery');
    }else throw Error('controls');
}
