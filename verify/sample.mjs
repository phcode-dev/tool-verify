import { crc32 } from 'node:zlib';

// Generate a small Word file in memory. Store, without compression, the three
// ordinary ZIP entries required for one paragraph in the main document.
export function sampleWord() {
    const files = {
        '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
        '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
        'word/document.xml': '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>North pier</w:t></w:r></w:p></w:body></w:document>'
    };
    const records = [], catalog = [];
    let offset = 0;
    for (const [filename, xml] of Object.entries(files)) {
        const name = Buffer.from(filename), bytes = Buffer.from(xml);
        const head = Buffer.alloc(30);
        head.writeUInt32LE(0x04034b50);
        head.writeUInt16LE(20, 4);
        head.writeUInt32LE(crc32(bytes), 14);
        head.writeUInt32LE(bytes.length, 18);
        head.writeUInt32LE(bytes.length, 22);
        head.writeUInt16LE(name.length, 26);
        records.push(head, name, bytes);
        const entry = Buffer.alloc(46);
        entry.writeUInt32LE(0x02014b50);
        entry.writeUInt16LE(20, 4);
        head.copy(entry, 6, 4);
        entry.writeUInt32LE(offset, 42);
        catalog.push(entry, name);
        offset += head.length + name.length + bytes.length;
    }
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50);
    end.writeUInt16LE(3, 8);
    end.writeUInt16LE(3, 10);
    end.writeUInt32LE(Buffer.concat(catalog).length, 12);
    end.writeUInt32LE(offset, 16);
    return Buffer.concat([...records, ...catalog, end]);
}
