import { assert, until, copy } from './controls.js';
import { labels } from './locales.js';

const outputs = ['hashMD5','hashSHA1','hashSHA256','hashSHA512'];
export async function run(ui, sample, index) {
    ui.write('hashInput',sample);
    await until(() => outputs.every((key, i) => ui.get(key).textContent.trim() === values[index][i]), 'sync');
}
const take = (ui,index,refuse=false) => copy(ui,ui.find('[data-target="hashSHA256"]'),values[index][2],refuse);

export async function tryExample(ui, { sample, index }) {
    await run(ui, sample, index);
    await take(ui,index);
    ui.click('clearBtn');
    assert(!ui.get('hashInput').value && outputs.every(id => !ui.get(id).textContent.trim()), 'reset');
}
export async function retain(ui, code) {
    const text='Açaí 🎧';
    await run(ui,text,3);
    await labels(ui,code,'#clearBtn,[data-target^=hash]');
    assert(ui.get('hashInput').value === text && outputs.every((key,i) =>
        ui.get(key).textContent.trim() === values[3][i]), 'active-language');
    await take(ui,3);
}
export async function action(ui) {
    await run(ui,'VEGA',1);
    await take(ui,1,true);
    assert(ui.get('hashSHA256').textContent.trim() === values[1][2], 'copy');
}

export const values = [
    [
        "bb8efcd4ab24730b7cd34e88ac390878",
        "ceb84bb1f982a4e4b56e6c044b6c01e61135e033",
        "06bf3f5ca26693d5fc6fd049bbcc2586e2fb0d65ca52332f6eeb3c8fba7f6705",
        "bab45847e2227d0c57136825dc31ba89c450bb522f62864f3d6caee24ef36962a2f89772161335252473da18b5828bfb9f286e2a618e49e0dac1d16f6ba24904"
    ],
    [
        "f499a8a349badfbb08dba95fdfd6c110",
        "541e9247b5946cdbf6bb3bb63f90716db5963e28",
        "60583739eb5cbaa07ffff14e12d9616a22f65f7947950620128ba9ef67cd2bdc",
        "f172150a88c4a88e5561cf805cb38c3230c1a7c43ff00008e96d81bac5a710350b3c2b46ac7c61c743d7814d3eea614e2cee5407319c748c15c5e288bc140311"
    ],
    [
        "d862e4cb4d1343f56a4f8ff97139ac4e",
        "f82e9748a28d29fd846bb8e6d986181ef7ccaccb",
        "23eeb0da403c5106475d3cf80e58cf6f8c1d2d776eb9de674053c94f1317f7a2",
        "806068dfce385f206af0c64174d937a30faa7b5fa014e894aa25f852b33fcb6ef143aa88ac1af46b243567843a9d62ed1997574f835cfe2c7d276b33e925a4cd"
    ],
    [
        "ab4f3efd46e181769c2bd0f33b7b738b",
        "62902f5543b801779b44d79065add23c0b00a989",
        "16beb7c891c28be656065f3b60edcb3624f9e6f9b77ab099980acb5213a30218",
        "dd6b7d741b2487f403807e819b4096306082b4152b8fcf533bd34c0a689cca151f70aef4ea0896b57fdc36e0c9d9ae2eba0d6a47179a98ef88484fe6cb4fee2a"
    ],
    [
        "5f64d19cec09c6a8fa780a8d566f12aa",
        "77b20f2d2b776b07fe7cbb8727216afd713ddb8f",
        "da7815cbb196baa5a008aae3e14a0dbebf32958ae20300d4c6a4b3a56551a702",
        "93b288507b532e0bbbb0b3625cb4fed95cf566de333923fdae103c2bd377341774d0c1a96ced266c888812f4292a110f9033438b584e6773c586c09607b36576"
    ],
    [
        "3de881c532c79573a0ec4dc6fea4a99d",
        "0c7ba9b776701f7bb1d4cd9f82a64b2de3514c23",
        "f935bfc19cb983472d64099c4604fbd03978922e0c28e9342e3e10d89aa65ef0",
        "98b2e476ddf60bb72c650b75396e61673cb53891da854bbe5b796486e284dc328a1f89d875bf89a2b62981d055371351b178a5989f85c2075125bd897cc6b152"
    ]
];
