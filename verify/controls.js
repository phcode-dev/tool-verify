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
    const tab=indent==='tab'?'\t':' '.repeat(+indent);
    const examples={
        function:['function mix(n){return n+3}', 'function mix(n) {\n'+tab+'return n + 3;\n}\n'],
        object:['const van={type:"local",wheel:4}', 'const van = { type: "local", wheel: 4 };\n'],
        jsx:['const Heading=()=> <h1 className = "label" >Map</h1>', 'const Heading = () => <h1 className="label">Map</h1>;\n'],
        module:['export function minutes(h){return h*60}', 'export function minutes(h) {\n'+tab+'return h * 60;\n}\n'],
        'object-multiline':['const sky={\nname:"day",code:2}', 'const sky = {\n'+tab+'name: "day",\n'+tab+'code: 2\n};\n']
    };
    return examples[name];
}
