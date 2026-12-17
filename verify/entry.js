export const check = condition => { if (!condition) throw Error('sync'); };
export async function waitFor(test) {
    const end = Date.now()+12000;
    while (!await test()) {
        check(Date.now()<end);
        await new Promise(resolve=>setTimeout(resolve,40));
    }
}
