import {start} from './entry.js';
import {check,same,fire,set,click} from './controls.js';

const samples={
    note:['Best tea.\nTwo cups?',[4,19,16,2,2,'1 min']],
    'empty-lines':['\n \t\n ',[0,5,0,0,0,'0 min']],
    mixed:['春 β ط',[3,5,3,1,1,'1 min']]
};
const blank=[0,0,0,0,0,'0 min'];
export async function run(frame,{id,text,lang}){
    const early=id==='first-draft'?doc=>{
        check(doc.querySelector('#clearBtn:disabled'),'initial');
        const el=doc.querySelector('#wordCounterInput');
        el.value='Tiny list';fire(el,'input');
    }:undefined;
    const {get,doc,language,win}=await start(frame,'#wordCounterInput',{early});
    const field=get('wordCounterInput'),clear=get('clearBtn');
    const stats=()=>['Words','Characters','CharsNoSpaces','Sentences','Paragraphs','ReadingTime'].map(k=>get('stat'+k).textContent);
    function expect(value,counts){
        same(field.value,value,'selection');
        same(stats(),counts.map(String));
    }
    if(early){
        expect('Tiny list',[2,9,8,1,1,'1 min']);click(clear);expect('',blank);return;
    }
    expect('',blank);
    if(text){
        const [value,counts]=samples[text];
        set(field,value);expect(value,counts);await language(lang);expect(value,counts);
    }else if(id==='two-menus'){
        set(field,'Cat dog');field.setSelectionRange(1,5);
        for(const name of ['ar','de']){
            await language(name);expect('Cat dog',[2,7,6,1,1,'1 min']);
            same([field.selectionStart,field.selectionEnd],[1,5],'selection');
        }
    }else if(id==='start-over'){
        set(field,'A draft');click(clear);expect('',blank);
        const next=await language('de',true);
        same(next.getElementById('wordCounterInput').value,'','reset');
    }else if(id==='pace'){
        for(const [n,m] of [[2,1],[225,1],[226,2],[450,2],[451,3]]){
            const value='a '.repeat(n);set(field,value);expect(value,[n,n*2,n,1,1,m+' min']);
        }
    }else if(id==='local'){
        // Skip network-dependent actions. All counter updates must be synchronous.
        let fetches=0;const original=win.fetch;
        win.fetch=()=>{fetches++;return Promise.reject(Error('offline'));};
        try{
            set(field,'7 🐳');expect('7 🐳',[2,4,3,1,1,'1 min']);
            set(field,'Now?\n\nGo.');expect('Now?\n\nGo.',[2,9,7,2,2,'1 min']);
            check(fetches===0,'events');
        }finally{win.fetch=original;}
    }else if(id==='replace-note'){
        check(field.dataset.clarityMask==='true','initial');
        set(field,'A');set(field,samples.note[0]);expect(...samples.note);
        check(doc.location.search==='','navigation');set(field,'');expect('',blank);
    }else throw Error('controls');
}
