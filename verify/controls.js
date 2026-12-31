export function requireThat(ok,code='controls'){if(!ok)throw Error(code);}
export const delay=n=>new Promise(ok=>setTimeout(ok,n));
export function clip(win,denied=false){
    const captured=[];
    Object.defineProperty(win.navigator,'clipboard',{configurable:true,value:{
        writeText:async s=>{
            if(denied)throw new win.DOMException('Denied','NotAllowedError');
            captured.push(s);
        }
    }});
    return captured;
}
export function pair(name,indent){
    const unit=indent==='tab'?'\t':' '.repeat(Number(indent));
    const single='.rail {\n'+unit+'display: flex;\n}\n';
    const block=(kind,query)=>'@'+kind+' '+query+' {\n'+unit+single.slice(0,-1).replaceAll('\n','\n'+unit)+'\n}\n';
    return {
        rule:['.rail{display:flex}',single],
        screen:['@media (width > 20em){.rail{display:flex}}',block('media','(width > 20em)')],
        custom:['.tag::after{content:"a;b"}','.tag::after {\n'+unit+'content: "a;b";\n}\n'],
        path:['.head>.item:hover{color:red}', '.head > .item:hover {\n'+unit+'color: red;\n}\n'],
        feature:['@supports (display:grid){.rail{display:flex}}',block('supports','(display: grid)')]
    }[name];
}
