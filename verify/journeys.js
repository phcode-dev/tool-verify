import { assert, copy, until } from './controls.js';
import { fit, labels } from './locales.js';

const payload = ui => ui.get('jwtPayload').value;
const header = ui => ui.get('jwtHeader').value;
async function decodeSample(ui) {
    ui.click('sampleChip');
    await until(() => payload(ui) && header(ui));
    assert(JSON.parse(header(ui)).typ === 'JWT' && JSON.parse(payload(ui)).sub, 'initial');
}
export async function tryExample(ui, {algorithm,sample}) {
    const { write, get, click } = ui;
    const text = JSON.stringify({ name:sample, seq:19 });
    const demo = 'local-example-key-for-test-data-only-' + algorithm;
    click('tabEncode');
    write('encPayload',text);
    write('encSecret',demo);
    write('encAlg',algorithm);
    await until(async () => {
        const parts = get('encodedToken').value.split('.');
        if (parts.length !== 3 || !parts[2]) return false;
        const encode = str => new TextEncoder().encode(str);
        const key = await crypto.subtle.importKey('raw',encode(demo),
            {name:'HMAC',hash:'SHA-'+algorithm.slice(2)},false,['verify']);
        const bytes = Uint8Array.from(atob(parts[2].replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
        return crypto.subtle.verify('HMAC',key,bytes,encode(parts[0]+'.'+parts[1]));
    });
    const token = get('encodedToken').value;
    assert(get('encPayload').value === text && get('encSecret').value === demo);
    click('tabDecode');
    write('jwtInput',token);
    await until(() => header(ui) && JSON.parse(header(ui)).alg === algorithm && payload(ui) &&
        JSON.parse(payload(ui)).name === sample && JSON.parse(payload(ui)).seq === 19);
    assert(!localStorage.getItem('jwtInput') && !JSON.stringify(localStorage).includes(demo) &&
        !JSON.stringify(sessionStorage).includes(demo), 'events');
}
export async function retain(ui, code) {
    await decodeSample(ui);
    const values = [ui.get('jwtInput').value, header(ui), payload(ui)];
    await labels(ui,code,'#sampleChip,#tabDecode,#tabEncode,#copyPayloadBtn,#copyHeaderBtn,#clearBtn');
    assert(values[0] === ui.get('jwtInput').value && header(ui) === values[1] && payload(ui) === values[2], 'active-language');
    ui.click('tabEncode');
    await fit(ui,'#encAlg',true);
    ui.click('tabDecode');
    assert(ui.get('jwtInput').value === values[0] && payload(ui) === values[2], 'active-language');
    ui.click('clearBtn');
    assert(!ui.get('jwtInput').value && !header(ui) && !payload(ui), 'reset');
}
export async function action(ui, id) {
    const { get, click, write } = ui;
    if (id === 'clock') {
        click('tabEncode');
        const obj = { name:'Clock',iat:1696070000,exp:1696070010,nbf:1696070001 };
        write('encPayload',JSON.stringify(obj));
        await until(() => {
            const encoded = get('encodedToken').value.split('.')[1];
            return encoded && JSON.parse(atob(encoded)).exp === obj.exp;
        });
        const token = get('encodedToken').value;
        click('tabDecode');
        write('jwtInput',token);
        await until(() => /expired/i.test(get('jwtStatus').textContent));
        for(const key of ['Exp','Iat','Nbf']) {
            assert(get('jwt'+key).textContent.includes('2023') && JSON.parse(payload(ui))[key.toLowerCase()] === obj[key.toLowerCase()]);
        }
    } else if (id === 'non-text') {
        await decodeSample(ui);
        write('jwtInput','eyJ0eXAiOiJKV1QifQ._w.Zg');
        await until(() => get('errorDisplay').getClientRects().length && !payload(ui) && !header(ui),'recovery');
        await decodeSample(ui);
    } else if (id === 'keep-claims') {
        click('tabEncode');
        const text = '{"city":"Lima"}', demo = 'fictional-sample-keys-only-2026';
        write('encPayload',text);
        write('encSecret',demo);
        write('encAlg','HS512');
        assert(get('encSecret').value === demo && get('encPayload').value === text);
        await until(() => get('encodedToken').value.split('.')[2]?.length === 86);
    } else {
        await decodeSample(ui);
        const initial = payload(ui);
        await copy(ui,'copyPayloadBtn',initial,true);
        assert(initial === payload(ui),'copy');
    }
}
