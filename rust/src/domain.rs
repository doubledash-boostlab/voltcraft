//! Aturan yang sama dengan web/domain (quotation.js, reports.js, design.js) untuk dipakai chat.
use serde_json::{json, Map, Value};

pub fn num(v: &Value) -> f64 {
    match v {
        Value::Number(n) => n.as_f64().unwrap_or(0.0),
        Value::String(s) => s.trim().parse().unwrap_or(0.0),
        Value::Bool(true) => 1.0,
        _ => 0.0,
    }
}

/// Angka bulat tetap ditulis bulat.
pub fn number(f: f64) -> Value {
    if f.fract() == 0.0 && f.abs() < 9e15 { json!(f as i64) } else { json!(f) }
}

fn list(v: &Value) -> &[Value] {
    v.as_array().map(Vec::as_slice).unwrap_or(&[])
}

fn text(v: &Value) -> &str {
    v.as_str().unwrap_or_default()
}

fn floor_of(item: &Value) -> i64 {
    (num(&item["floor"]).round() as i64).clamp(1, 20)
}

/// Baris quotation dari barang di denah (floor None = semua lantai).
pub fn design_lines(data: &Value, floor: Option<i64>) -> Vec<Value> {
    let mut items: Vec<&Value> = list(&data["items"]).iter().filter(|i| !text(&i["sku"]).is_empty()).collect();
    items.sort_by_key(|i| floor_of(i));
    let many = items.windows(2).any(|w| floor_of(w[0]) != floor_of(w[1]));
    let mut lines: Vec<(String, String, f64)> = Vec::new();
    for i in items {
        let f = floor_of(i);
        if floor.is_some_and(|wanted| wanted != f) {
            continue;
        }
        let level = if many { format!("Lantai {f}") } else { String::new() };
        let room = [level.as_str(), text(&i["room"])].iter().filter(|s| !s.is_empty()).copied().collect::<Vec<_>>().join(" - ").replace([',', '\n'], " ");
        let sku = text(&i["sku"]);
        match lines.iter_mut().find(|l| l.0 == sku && l.1 == room) {
            Some(line) => line.2 += 1.0,
            None => lines.push((sku.to_string(), room, 1.0)),
        }
    }
    lines.into_iter().map(|(sku, room, qty)| json!({ "sku": sku, "room": room, "qty": number(qty) })).collect()
}

/// Aksesoris wajib (mis. driver) yang belum ada di daftar.
pub fn missing_accessories(lines: &[Value], items: &Value) -> Vec<Value> {
    let mut need: Vec<(String, f64)> = Vec::new();
    for line in lines {
        let Some(item) = list(items).iter().find(|i| i["sku"] == line["sku"]) else { continue };
        for sku in list(&item["butuh"]) {
            let qty = num(&line["qty"]);
            match need.iter_mut().find(|n| n.0 == text(sku)) {
                Some(n) => n.1 += qty,
                None => need.push((text(sku).to_string(), qty)),
            }
        }
    }
    for line in lines {
        if let Some(n) = need.iter_mut().find(|n| n.0 == text(&line["sku"])) {
            n.1 -= num(&line["qty"]);
        }
    }
    need.into_iter().filter(|n| n.1 > 0.0).map(|(sku, qty)| json!({ "sku": sku, "qty": number(qty), "room": "Aksesoris" })).collect()
}

fn row(pairs: Vec<(&str, Value)>) -> Value {
    Value::Object(pairs.into_iter().map(|(k, v)| (k.to_string(), v)).collect::<Map<_, _>>())
}

fn or_empty(v: &Value) -> Value {
    if v.is_null() { json!("") } else { v.clone() }
}

pub fn stock_report(items: &Value, warehouses: &[String]) -> Vec<Value> {
    list(items).iter().map(|r| {
        let mut pairs = vec![("SKU", r["sku"].clone()), ("Nama", r["name"].clone()), ("Grup", or_empty(&r["grp"])), ("Brand", or_empty(&r["brand"])),
            ("Vendor", or_empty(&r["vendor"])), ("Satuan", or_empty(&r["uom"]))];
        let names: Vec<String> = warehouses.iter().map(|w| format!("Gudang {w}")).collect();
        for (name, w) in names.iter().zip(warehouses) {
            pairs.push((name.as_str(), number(num(&r["per_gudang"][w]))));
        }
        let price = |total: bool| if r["sell_price"].is_null() { json!("") } else { number(num(&r["sell_price"]) * if total { num(&r["on_hand"]) } else { 1.0 }) };
        pairs.extend([("Sisa", number(num(&r["on_hand"]))), ("Dipesan", number(num(&r["reserved"]))), ("Tersedia", number(num(&r["available"]))),
            ("Minimum", number(num(&r["min_stock"]))), ("Status", r["status"].clone()), ("Harga jual", price(false)), ("Nilai jual", price(true))]);
        row(pairs)
    }).collect()
}

pub fn order_report(orders: &[Value]) -> Vec<Value> {
    orders.iter().flat_map(|o| list(&o["lines"]).iter().map(move |l| {
        let mut pairs = vec![("Nomor", o["number"].clone()), ("Tanggal", o["date"].clone()), ("Vendor", o["vendor"].clone()), ("Gudang", o["warehouse"].clone()),
            ("Status", o["status"].clone()), ("SKU", l["sku"].clone()), ("Nama", l["name"].clone()), ("Jumlah", number(num(&l["qty"])))];
        if l.get("cost").is_some() {
            pairs.extend([("Harga beli", number(num(&l["cost"]))), ("Subtotal", number(num(&l["cost"]) * num(&l["qty"])))]);
        }
        pairs.push(("Catatan", or_empty(&o["note"])));
        row(pairs)
    })).collect()
}

pub fn opname_report(opnames: &[Value]) -> Vec<Value> {
    opnames.iter().flat_map(|o| list(&o["lines"]).iter().map(move |l| {
        let counted = if l["counted"].is_null() || l["counted"] == json!("") { None } else { Some(num(&l["counted"])) };
        row(vec![("Nomor", o["number"].clone()), ("Tanggal", o["date"].clone()), ("Gudang", o["warehouse"].clone()), ("Status", o["status"].clone()),
            ("SKU", l["sku"].clone()), ("Nama", l["name"].clone()), ("Sistem", number(num(&l["system"]))),
            ("Fisik", counted.map(number).unwrap_or(json!(""))), ("Selisih", counted.map(|c| number(c - num(&l["system"]))).unwrap_or(json!(""))),
            ("Catatan", or_empty(&o["note"]))])
    })).collect()
}

/// Hitungan opname dikirim sebagian dari chat: digabung, karena server mengganti seluruh daftar.
pub fn merge_counts(current: &Value, incoming: &Value) -> Value {
    let mut merged: Vec<(Value, Value)> = list(current).iter().map(|l| (l["sku"].clone(), l["counted"].clone())).collect();
    for l in list(incoming) {
        match merged.iter_mut().find(|m| m.0 == l["sku"]) {
            Some(m) => m.1 = l["counted"].clone(),
            None => merged.push((l["sku"].clone(), l["counted"].clone())),
        }
    }
    Value::Array(merged.into_iter().map(|(sku, counted)| json!({ "sku": sku, "counted": or_empty(&counted) })).collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lines_and_accessories_from_a_design() {
        let data = json!({ "items": [{ "sku": "A", "room": "Tamu, depan" }, { "sku": "A", "room": "Tamu, depan" }, { "sku": "A", "floor": 2 }, { "symbol": "lampu" }] });
        let lines = design_lines(&data, None);
        assert_eq!(lines[0], json!({ "sku": "A", "room": "Lantai 1 - Tamu  depan", "qty": 2 }));
        assert_eq!(lines.len(), 2);
        assert_eq!(design_lines(&data, Some(2)).len(), 1);
        let items = json!([{ "sku": "A", "butuh": ["D"] }]);
        assert_eq!(missing_accessories(&lines, &items), vec![json!({ "sku": "D", "qty": 3, "room": "Aksesoris" })]);
    }

    #[test]
    fn counts_are_merged() {
        let out = merge_counts(&json!([{ "sku": "A", "counted": 1 }, { "sku": "B", "counted": null }]), &json!([{ "sku": "B", "counted": 2 }, { "sku": "C", "counted": 3 }]));
        assert_eq!(out, json!([{ "sku": "A", "counted": 1 }, { "sku": "B", "counted": 2 }, { "sku": "C", "counted": 3 }]));
    }
}
