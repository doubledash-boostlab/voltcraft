//! Penulis .xlsx minimal (zip tanpa kompresi), sama dengan web/xlsx.js.
//! Semua teks memakai inlineStr, jadi tidak pernah dibaca sebagai rumus.
use serde_json::Value;

fn crc32(data: &[u8]) -> u32 {
    !data.iter().fold(!0u32, |mut c, b| {
        c ^= *b as u32;
        for _ in 0..8 {
            c = if c & 1 == 1 { 0xedb8_8320 ^ (c >> 1) } else { c >> 1 };
        }
        c
    })
}

fn push(out: &mut Vec<u8>, fields: &[(u8, u32)]) {
    for (size, value) in fields {
        out.extend_from_slice(&value.to_le_bytes()[..*size as usize]);
    }
}

pub fn zip(files: &[(&str, String)]) -> Vec<u8> {
    let (mut local, mut central) = (Vec::new(), Vec::new());
    for (name, text) in files {
        let (data, offset) = (text.as_bytes(), local.len() as u32);
        let (crc, len, n) = (crc32(data), data.len() as u32, name.len() as u32);
        push(&mut local, &[(4, 0x04034b50), (2, 20), (2, 0), (2, 0), (4, 0), (4, crc), (4, len), (4, len), (2, n), (2, 0)]);
        local.extend_from_slice(name.as_bytes());
        local.extend_from_slice(data);
        push(&mut central, &[(4, 0x02014b50), (2, 20), (2, 20), (2, 0), (2, 0), (4, 0), (4, crc), (4, len), (4, len), (2, n), (2, 0), (2, 0), (2, 0), (2, 0), (4, 0), (4, offset)]);
        central.extend_from_slice(name.as_bytes());
    }
    let (size, start, count) = (central.len() as u32, local.len() as u32, files.len() as u32);
    local.append(&mut central);
    push(&mut local, &[(4, 0x06054b50), (2, 0), (2, 0), (2, count), (2, count), (4, size), (4, start), (2, 0)]);
    local
}

fn escape(s: &str) -> String {
    s.chars().filter(|c| *c >= ' ' || matches!(c, '\t' | '\n' | '\r'))
        .map(|c| match c { '<' => "&lt;".into(), '>' => "&gt;".into(), '&' => "&amp;".into(), '"' => "&quot;".into(), c => c.to_string() })
        .collect()
}

fn plain(v: Option<&Value>) -> String {
    match v {
        None | Some(Value::Null) => String::new(),
        Some(Value::String(s)) => s.clone(),
        Some(other) => other.to_string(),
    }
}

fn cell(v: Option<&Value>, style: u8) -> String {
    match v {
        Some(Value::Number(n)) => {
            let whole = n.as_f64().is_some_and(|f| f.fract() == 0.0);
            format!("<c{}><v>{n}</v></c>", if whole { " s=\"2\"" } else { "" })
        }
        other => {
            let s = if style > 0 { format!(" s=\"{style}\"") } else { String::new() };
            format!("<c t=\"inlineStr\"{s}><is><t xml:space=\"preserve\">{}</t></is></c>", escape(&plain(other)))
        }
    }
}

fn letter(i: usize) -> String {
    let head = if i >= 26 { letter(i / 26 - 1) } else { String::new() };
    format!("{head}{}", (b'A' + (i % 26) as u8) as char)
}

pub fn xlsx(rows: &[Value]) -> Vec<u8> {
    // urutan kolom yang enak dibaca; database tidak menjaga urutan kunci
    const ORDER: &str = "id,ts,date,number,type,sku,name,brand,grp,sub_grp,vendor,room,uom,from,to,qty,on_hand,reserved,available,min_stock,gudang,per_gudang,status,cost,sell_price,price,total";
    let order: Vec<&str> = ORDER.split(',').collect();
    let mut cols: Vec<&String> = Vec::new();
    for key in rows.iter().filter_map(Value::as_object).flat_map(|r| r.keys()) {
        if !cols.contains(&key) {
            cols.push(key);
        }
    }
    cols.sort_by_key(|c| order.iter().position(|o| *o == c.as_str()).unwrap_or(order.len()));
    let head: String = cols.iter().map(|c| cell(Some(&Value::String((*c).clone())), 1)).collect();
    let body: String = rows.iter().map(|r| format!("<row>{}</row>", cols.iter().map(|c| cell(r.get(c.as_str()), 0)).collect::<String>())).collect();
    // lebar kolom mengikuti isi, judul tebal dan diam saat digulir, bisa disaring
    let widths: String = cols.iter().enumerate().map(|(i, c)| {
        let longest = rows.iter().map(|r| plain(r.get(c.as_str())).chars().count()).chain([c.chars().count()]).max().unwrap_or(0);
        format!("<col min=\"{0}\" max=\"{0}\" width=\"{1}\" customWidth=\"1\"/>", i + 1, (longest + 2).min(60))
    }).collect();
    let (widths, filter) = if cols.is_empty() { (String::new(), String::new()) } else {
        (format!("<cols>{widths}</cols>"), format!("<autoFilter ref=\"A1:{}{}\"/>", letter(cols.len() - 1), rows.len() + 1))
    };
    let x = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>";
    let rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    let pack = "http://schemas.openxmlformats.org/package/2006";
    let main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    let ct = "application/vnd.openxmlformats-officedocument.spreadsheetml";
    zip(&[
        ("[Content_Types].xml", format!("{x}<Types xmlns=\"{pack}/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/xl/workbook.xml\" ContentType=\"{ct}.sheet.main+xml\"/><Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"{ct}.worksheet+xml\"/><Override PartName=\"/xl/styles.xml\" ContentType=\"{ct}.styles+xml\"/></Types>")),
        ("_rels/.rels", format!("{x}<Relationships xmlns=\"{pack}/relationships\"><Relationship Id=\"rId1\" Type=\"{rel}/officeDocument\" Target=\"xl/workbook.xml\"/></Relationships>")),
        ("xl/workbook.xml", format!("{x}<workbook xmlns=\"{main}\" xmlns:r=\"{rel}\"><sheets><sheet name=\"Data\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>")),
        ("xl/_rels/workbook.xml.rels", format!("{x}<Relationships xmlns=\"{pack}/relationships\"><Relationship Id=\"rId1\" Type=\"{rel}/worksheet\" Target=\"worksheets/sheet1.xml\"/><Relationship Id=\"rId2\" Type=\"{rel}/styles\" Target=\"styles.xml\"/></Relationships>")),
        ("xl/styles.xml", format!("{x}<styleSheet xmlns=\"{main}\"><fonts count=\"2\"><font><sz val=\"11\"/><name val=\"Calibri\"/></font><font><b/><sz val=\"11\"/><name val=\"Calibri\"/></font></fonts><fills count=\"2\"><fill><patternFill patternType=\"none\"/></fill><fill><patternFill patternType=\"gray125\"/></fill></fills><borders count=\"1\"><border/></borders><cellStyleXfs count=\"1\"><xf/></cellStyleXfs><cellXfs count=\"3\"><xf/><xf fontId=\"1\" applyFont=\"1\"/><xf numFmtId=\"3\" applyNumberFormat=\"1\"/></cellXfs><cellStyles count=\"1\"><cellStyle name=\"Normal\" xfId=\"0\" builtinId=\"0\"/></cellStyles></styleSheet>")),
        ("xl/worksheets/sheet1.xml", format!("{x}<worksheet xmlns=\"{main}\"><sheetViews><sheetView workbookViewId=\"0\"><pane ySplit=\"1\" topLeftCell=\"A2\" activePane=\"bottomLeft\" state=\"frozen\"/></sheetView></sheetViews>{widths}<sheetData><row>{head}</row>{body}</sheetData>{filter}</worksheet>")),
    ])
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn text_stays_text() {
        assert_eq!(crc32(b"123456789"), 0xcbf4_3926);
        let out = String::from_utf8_lossy(&xlsx(&[json!({ "sku": "=1+1", "qty": 5 })])).into_owned();
        assert!(out.contains("<t xml:space=\"preserve\">=1+1</t>") && out.contains("<v>5</v>") && !out.contains("<f>"));
    }
}
