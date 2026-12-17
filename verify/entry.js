export async function waitFor(check) {
    for (let i=0; i<400; i++) {
        if (check()) return true;
        await new Promise(resolve => setTimeout(resolve, 30));
    }
    return false;
}
