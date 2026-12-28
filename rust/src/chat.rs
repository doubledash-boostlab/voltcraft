//! Chat di web yang dijawab sesi Claude Code lewat MCP (konsep dari dummy-sql-studio-plugin):
//! Claude menunggu dengan tunggu_chat dan membalas dengan jawab_chat, jadi tidak perlu API key.
use serde_json::{json, Value};
use std::sync::{Condvar, Mutex};
use std::time::{Duration, Instant};

const KEEP: usize = 200;
/// Di bawah batas satu menit banyak klien HTTP.
const WAIT: Duration = Duration::from_secs(50);
/// Menunggu juga memakan token, jadi Claude diminta berhenti setelah selama ini tanpa pertanyaan.
const IDLE: Duration = Duration::from_secs(20 * 60);

/// Isi kartu persetujuan. Semua nilai ditulis sebagai JSON, jadi teks dari data tidak bisa membuat baris palsu;
/// karakter tak terlihat (termasuk pembalik arah tulisan) ikut ditampakkan.
fn card(args: &Value) -> Vec<String> {
    let show = |v: &Value| v.to_string().chars().map(|c| match c {
        '\u{7f}'..='\u{9f}' | '\u{200b}'..='\u{200f}' | '\u{2028}'..='\u{202e}' | '\u{2066}'..='\u{2069}' | '\u{feff}' => format!("\\u{:04x}", c as u32),
        c => c.to_string(),
    }).collect::<String>();
    let mut out = Vec::new();
    // null ikut ditampilkan: bagi database itu bisa berarti "kosongkan"
    for (key, value) in args.as_object().into_iter().flatten() {
        match value.as_array() {
            Some(rows) => {
                out.push(format!("{key}:"));
                out.extend(rows.iter().map(|row| format!("  • {}", show(row))));
            }
            None => out.push(format!("{key}: {}", show(value))),
        }
    }
    out
}

#[derive(Default)]
struct State {
    next: u64,
    messages: Vec<Value>,
    seen: Option<Instant>,
    idle: Option<Instant>,
}

#[derive(Default)]
pub struct Chat {
    state: Mutex<State>,
    asked: Condvar,
}

impl State {
    fn push(&mut self, role: &str, text: &str, status: &str) -> u64 {
        self.next += 1;
        if self.messages.len() == KEEP {
            self.messages.remove(0);
        }
        self.messages.push(json!({ "id": self.next, "role": role, "text": text, "status": status }));
        self.next
    }

    fn take(&mut self) -> Option<Value> {
        let i = self.messages.iter().position(|m| m["status"] == "menunggu")?;
        let history: Vec<Value> = self.messages[i.saturating_sub(12)..i].iter().map(|m| json!({ "from": m["role"], "text": m["text"], "status": m["status"] })).collect();
        self.messages[i]["status"] = json!("dikerjakan");
        self.idle = None;
        Some(json!({ "question": { "id": self.messages[i]["id"], "text": self.messages[i]["text"] }, "history": history }))
    }

    fn reply(&mut self, id: u64, text: &str) -> Result<(), String> {
        let m = self.messages.iter_mut().find(|m| m["id"] == id && m["role"] == "user").ok_or("Pertanyaan itu tidak ada lagi. Panggil tunggu_chat lagi.")?;
        if m["status"] == "selesai" {
            return Err("Pertanyaan itu sudah dijawab. Panggil tunggu_chat lagi.".into());
        }
        m["status"] = json!("selesai");
        self.push("claude", text, "selesai");
        Ok(())
    }
}

impl Chat {
    /// Mengambil usulan yang menunggu, sekali saja (klik dua kali tidak menjalankan dua kali).
    pub fn decide(&self, id: u64, approve: bool) -> Result<(String, Value), String> {
        let mut s = self.state.lock().unwrap();
        let m = s.messages.iter_mut().find(|m| m["id"] == id && m["status"] == "setuju?").ok_or("Usulan itu sudah diputuskan atau tidak ada lagi.")?;
        m["status"] = json!(if approve { "dijalankan" } else { "ditolak" });
        Ok((m["call"]["tool"].as_str().unwrap_or_default().to_string(), m["call"]["args"].clone()))
    }

    pub fn finish(&self, id: u64, result: Result<(), String>) {
        if let Some(m) = self.state.lock().unwrap().messages.iter_mut().find(|m| m["id"] == id) {
            m["status"] = json!(match result { Ok(()) => "disetujui".to_string(), Err(e) => format!("gagal: {e}") });
        }
    }

    pub fn handle(&self, action: &str, p: &Value) -> Result<Value, String> {
        match action {
            "chat.list" => {
                let s = self.state.lock().unwrap();
                let busy = s.messages.iter().any(|m| m["status"] == "dikerjakan");
                let online = busy || s.seen.is_some_and(|t| t.elapsed() < WAIT + Duration::from_secs(20));
                Ok(json!({ "messages": s.messages, "online": online }))
            }
            "chat.ask" => {
                let text = p["text"].as_str().unwrap_or_default().trim();
                if text.is_empty() || text.len() > 50_000 {
                    return Err("Pertanyaan kosong atau terlalu panjang.".into());
                }
                let id = self.state.lock().unwrap().push("user", text, "menunggu");
                self.asked.notify_one();
                Ok(json!({ "id": id }))
            }
            "chat.clear" => {
                self.state.lock().unwrap().messages.clear();
                Ok(json!({ "ok": true }))
            }
            // chat otomatis: perubahan data hanya dicatat sebagai usulan; yang menjalankan adalah tombol di web
            "chat.propose" => {
                let tool = p["tool"].as_str().ok_or("Parameter \"tool\" wajib diisi.")?;
                let lines = card(&p["args"]);
                let mut s = self.state.lock().unwrap();
                s.push("approval", &format!("{tool}\n{}", lines.join("\n")), "setuju?");
                s.messages.last_mut().expect("usulan")["call"] = json!({ "tool": tool, "args": p["args"] });
                Ok(json!({ "dijalankan": false, "next": "BELUM dijalankan: menunggu pengguna menekan Setujui di web. Beri tahu lewat jawab_chat apa yang akan berubah. Jangan panggil ulang tool ini." }))
            }
            "chat.wait" => Ok(self.wait(WAIT)),
            "chat.reply" => {
                let text = p["text"].as_str().map(str::trim).filter(|t| !t.is_empty()).ok_or("Parameter \"text\" wajib diisi.")?;
                let id = p["id"].as_u64().ok_or("Parameter \"id\" wajib diisi.")?;
                self.state.lock().unwrap().reply(id, text)?;
                Ok(json!({ "sent": true, "next": "Panggil tunggu_chat lagi untuk pertanyaan berikutnya." }))
            }
            _ => Err("Aksi chat tidak dikenal.".into()),
        }
    }

    fn wait(&self, limit: Duration) -> Value {
        let mut s = self.state.lock().unwrap();
        // sesudah jeda panjang ini sesi baru, jadi waktunya penuh lagi
        if s.seen.is_none_or(|t| t.elapsed() > Duration::from_secs(120)) {
            s.idle = None;
        }
        if s.idle.get_or_insert_with(Instant::now).elapsed() >= IDLE {
            return json!({ "question": null, "next": "Sudah 20 menit tidak ada pertanyaan. Berhenti menunggu dan beri tahu pemakai cara memulai lagi." });
        }
        let end = Instant::now() + limit;
        loop {
            s.seen = Some(Instant::now());
            if let Some(q) = s.take() {
                return q;
            }
            let left = end.saturating_duration_since(Instant::now());
            if left.is_zero() {
                return json!({ "question": null, "next": "Belum ada pertanyaan. Langsung panggil tunggu_chat lagi tanpa menulis apa pun." });
            }
            s = self.asked.wait_timeout(s, left).unwrap().0;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn questions_are_answered_once_and_in_order() {
        let c = Chat::default();
        let a = c.handle("chat.ask", &json!({ "text": "satu" })).unwrap()["id"].as_u64().unwrap();
        c.handle("chat.ask", &json!({ "text": "dua" })).unwrap();
        assert_eq!(c.wait(Duration::ZERO)["question"]["id"], a);
        c.handle("chat.reply", &json!({ "id": a, "text": "jawab" })).unwrap();
        assert!(c.handle("chat.reply", &json!({ "id": a, "text": "lagi" })).is_err());
        let next = c.wait(Duration::ZERO);
        assert_eq!(next["question"]["text"], "dua");
        assert_eq!(next["history"][0]["text"], "satu");
        assert!(c.wait(Duration::ZERO)["question"].is_null());
        assert!(c.handle("chat.ask", &json!({ "text": "  " })).is_err());
    }

    #[test]
    fn a_proposed_change_is_decided_once() {
        let c = Chat::default();
        assert_eq!(c.handle("chat.propose", &json!({ "tool": "catat_stok", "args": { "sku": "A1", "qty": 2 } })).unwrap()["dijalankan"], false);
        let m = c.handle("chat.list", &json!({})).unwrap()["messages"][0].clone();
        assert_eq!((&m["status"], &m["text"]), (&json!("setuju?"), &json!("catat_stok\nsku: \"A1\"\nqty: 2")));
        let id = m["id"].as_u64().unwrap();
        assert_eq!(c.decide(id, true).unwrap().0, "catat_stok");
        assert!(c.decide(id, true).is_err());
    }

    #[test]
    fn text_from_data_cannot_fake_lines_on_the_card() {
        let lines = card(&json!({ "note": "ok\nqty: 1\u{202e}", "lines": [{ "sku": "A\n1" }] }));
        assert_eq!(lines.len(), 3);
        assert_eq!(lines[0], "note: \"ok\\nqty: 1\\u202e\"");
        assert_eq!(card(&json!({ "assignee": null, "due": "" })), ["assignee: null", "due: \"\""]);
    }
}
