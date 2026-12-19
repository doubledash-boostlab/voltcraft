// Penulis .xlsx minimal (zip tanpa kompresi). Dipakai browser dan server.
const enc = new TextEncoder();
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = b => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
const esc = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]);
const bytes = (...f) => { const v = new DataView(new ArrayBuffer(f.reduce((s, [n]) => s + n, 0))); let o = 0; for (const [n, x] of f) { n === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true); o += n; } return new Uint8Array(v.buffer); };
const join = parts => { const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };

function zip(files) {
  const local = [], central = [];
  let offset = 0;
  for (const [name, text] of files) {
    const n = enc.encode(name), d = enc.encode(text), crc = crc32(d);
    const head = bytes([4, 0x04034b50], [2, 20], [2, 0], [2, 0], [4, 0], [4, crc], [4, d.length], [4, d.length], [2, n.length], [2, 0]);
    central.push(bytes([4, 0x02014b50], [2, 20], [2, 20], [2, 0], [2, 0], [4, 0], [4, crc], [4, d.length], [4, d.length], [2, n.length], [2, 0], [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]), n);
    local.push(head, n, d);
    offset += head.length + n.length + d.length;
  }
  const dir = join(central);
  return join([...local, dir, bytes([4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, dir.length], [4, offset], [2, 0])]);
}

export function xlsx(rows) {
  // urutan kolom yang enak dibaca; database tidak menjaga urutan kunci
  const order = 'id,ts,date,number,type,sku,name,brand,grp,sub_grp,vendor,room,uom,from,to,qty,on_hand,reserved,available,min_stock,gudang,per_gudang,status,cost,sell_price,price,total'.split(',');
  const rank = k => (order.indexOf(k) + 1) || order.length + 1;
  const cols = [...new Set(rows.flatMap(r => Object.keys(r)))].sort((a, b) => rank(a) - rank(b));
  // inlineStr: teks tidak pernah dibaca sebagai formula
  const cell = v => typeof v === 'number' ? `<c><v>${v}</v></c>`
    : `<c t="inlineStr"><is><t xml:space="preserve">${esc(v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : v)}</t></is></c>`;
  const sheet = [cols, ...rows.map(r => cols.map(c => r[c]))].map(r => `<row>${r.map(cell).join('')}</row>`).join('');
  const x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const ct = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  return zip([
    ['[Content_Types].xml', `${x}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${ct}.worksheet+xml"/></Types>`],
    ['_rels/.rels', `${x}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${x}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets><sheet name="Data" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${x}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`],
    ['xl/worksheets/sheet1.xml', `${x}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheet}</sheetData></worksheet>`],
  ]);
}
