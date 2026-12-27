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

/// Perintah Terminal yang menjalankan penjaga chat, juga sebelum "wirely setup" dijalankan.
fn command() -> String {
    let exe = std::env::current_exe().map(|p| p.to_string_lossy().into_owned()).unwrap_or_default();
    // cmd dan PowerShell tidak bisa membawa JSON di argumen dengan aman: di Windows pakai pemasang
    if cfg!(windows) || exe.is_empty() {
        return "claude \"jaga chat wirely\"".into();
    }
    let config = json!({ "mcpServers": { "wirely": { "command": exe, "args": ["mcp"] } } }).to_string();
    format!("claude \"jaga chat wirely\" --mcp-config '{}'", config.replace('\'', "'\\''"))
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
        let history: Vec<Value> = self.messages[i.saturating_sub(12)..i].iter().map(|m| json!({ "from": m["role"], "text": m["text"] })).collect();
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
    pub fn handle(&self, action: &str, p: &Value) -> Result<Value, String> {
        match action {
            "chat.list" => {
                let s = self.state.lock().unwrap();
                let busy = s.messages.iter().any(|m| m["status"] == "dikerjakan");
                let online = busy || s.seen.is_some_and(|t| t.elapsed() < WAIT + Duration::from_secs(20));
                Ok(json!({ "messages": s.messages, "online": online, "command": command() }))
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
}
