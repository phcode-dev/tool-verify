export function requireThat(ok,code='controls'){if(!ok)throw Error(code);}
export const delay=n=>new Promise(resolve=>setTimeout(resolve,n));
export async function chart(tone='blocks'){
    const canvas=document.createElement('canvas');
    canvas.width=160;
    canvas.height=96;
    const ctx=canvas.getContext('2d');
    for(let i=0;i<16;i++){
        ctx.fillStyle='hsl('+(i*22)+' '+(44+3*i)+'% '+(20+((19*i)%62))+'%)';
        ctx.fillRect(i%4*40,Math.floor(i/4)*24,40,24);
    }
    if(tone==='empty')ctx.clearRect(0,0,160,96);
    else{
        ctx.fillStyle='#1234AB';
        ctx.fillRect(0,0,20,15);
        ctx.fillStyle=tone==='second'?'#0D3824':'#874C32';
        ctx.fillRect(64,36,33,20);
        ctx.clearRect(1,1,2,2);
        ctx.fillStyle='#0000FF80';
        ctx.fillRect(1,1,2,2);
    }
    return new Promise((ok,no)=>canvas.toBlob(blob=>blob?ok(blob):no(Error('preview')),'image/png'));
}
export function clip(win,override={}){
    const values=[];
    Object.defineProperty(win.navigator,'clipboard',{configurable:true,value:{
        writeText:async s=>{values.push(s);},
        read:async()=>[],
        ...override
    }});
    return values;
}
export function pause(){
    let resolve,reject;
    const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});
    return {promise,resolve,reject};
}
