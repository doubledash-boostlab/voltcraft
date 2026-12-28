// Penulis .xlsx minimal (zip tanpa kompresi). Dipakai browser dan server.
const enc = new TextEncoder();
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = b => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
const esc = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]);
const bytes = (...f) => { const v = new DataView(new ArrayBuffer(f.reduce((s, [n]) => s + n, 0))); let o = 0; for (const [n, x] of f) { n === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true); o += n; } return new Uint8Array(v.buffer); };
const join = parts => { const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };

export function zip(files) {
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

// urutan kolom yang enak dibaca; database tidak menjaga urutan kunci
function columns(rows) {
  const order = 'id,ts,date,number,type,sku,name,brand,grp,sub_grp,vendor,room,uom,from,to,qty,on_hand,reserved,available,min_stock,gudang,per_gudang,status,cost,sell_price,price,total'.split(',');
  const rank = k => (order.indexOf(k) + 1) || order.length + 1;
  return [...new Set(rows.flatMap(r => Object.keys(r)))].sort((a, b) => rank(a) - rank(b));
}

function sheetXml(rows) {
  const cols = columns(rows);
  // inlineStr: teks tidak pernah dibaca sebagai formula
  const cell = (v, s = 0) => typeof v === 'number' ? `<c${v % 1 ? '' : ' s="2"'}><v>${v}</v></c>`
    : `<c t="inlineStr"${s ? ` s="${s}"` : ''}><is><t xml:space="preserve">${esc(v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : v)}</t></is></c>`;
  const sheet = [cols, ...rows.map(r => cols.map(c => r[c]))].map((r, i) => `<row>${r.map(v => cell(v, i ? 0 : 1)).join('')}</row>`).join('');
  // seperti lembar Excel biasa: lebar kolom mengikuti isi, judul tebal dan diam saat digulir, bisa disaring
  const width = c => Math.min(60, 2 + rows.reduce((m, r) => Math.max(m, String(r[c] ?? '').length), c.length));
  const letter = i => (i >= 26 ? letter(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + i % 26);
  const widths = cols.length ? `<cols>${cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${width(c)}" customWidth="1"/>`).join('')}</cols>` : '';
  const filter = cols.length ? `<autoFilter ref="A1:${letter(cols.length - 1)}${rows.length + 1}"/>` : '';
  return `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${widths}<sheetData>${sheet}</sheetData>${filter}</worksheet>`;
}

// nama sheet Excel: paling panjang 31, tanpa []:*?/\, dan tidak boleh kembar
function sheetNames(names) {
  const used = new Set();
  return names.map(raw => {
    const base = String(raw).replace(/[[\]:*?/\\]/g, ' ').trim().slice(0, 31) || 'Data';
    let name = base;
    for (let i = 2; used.has(name.toLowerCase()); i++) name = `${base.slice(0, 27)} ${i}`;
    used.add(name.toLowerCase());
    return name;
  });
}

/// Satu file Excel berisi beberapa sheet: [[nama, baris], ...]
export function workbook(sheets) {
  const names = sheetNames(sheets.map(s => s[0]));
  const x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const ct = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  return zip([
    ['[Content_Types].xml', `${x}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}.sheet.main+xml"/>${names.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${ct}.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="${ct}.styles+xml"/></Types>`],
    ['_rels/.rels', `${x}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${x}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets>${names.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${x}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${names.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${x}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" applyFont="1"/><xf numFmtId="3" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sheets.map(([, rows], i) => [`xl/worksheets/sheet${i + 1}.xml`, x + sheetXml(rows)]),
  ]);
}

export const xlsx = rows => workbook([['Data', rows]]);

/// CSV untuk Excel (BOM UTF-8). Teks yang diawali = + - @ diberi kutip satu supaya tidak dijalankan sebagai formula.
export function csv(rows) {
  const cols = columns(rows);
  const cell = v => {
    let t = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    // Excel berlokal Indonesia memisah dengan ";", jadi awal sel juga bisa muncul di tengah teks (juga sesudah tanda kutip)
    if (typeof v !== 'number') t = t.replace(/^(?=[\t\r])/, "'").replace(/(^|[;\t\r\n])([\s"]*)(?=[=+\-@])/g, "$1$2'");
    return /[",;\t\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return '\ufeff' + [cols, ...rows.map(r => cols.map(c => r[c]))].map(r => r.map(cell).join(',')).join('\r\n');
}
