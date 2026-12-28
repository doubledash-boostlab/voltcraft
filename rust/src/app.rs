//! Keadaan bersama satu proses: sambungan Supabase, chat, dan port web.
//! Proses yang mendapat port menjadi pemilik chat; sesi lain meneruskan ke pemilik.
use crate::backend::{self, Supabase, NOT_CONNECTED};
use crate::chat::Chat;
use crate::guard::Guard;
use crate::util::{now_ms, random_hex, sign};
use crate::{mcp, web, wizard};
use serde_json::{json, Value};
use std::sync::{Arc, Mutex};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

pub struct App {
    pub token: String,
    pub chat: Chat,
    guard: Guard,
    pub port: u16,
    supabase: Mutex<Option<Arc<Supabase>>>,
    owner: AtomicBool,
}

impl App {
    pub fn new(port: u16) -> Result<Arc<App>, String> {
        let app = Arc::new(App { token: backend::web_token()?, chat: Chat::default(), guard: Guard::default(), port, supabase: Mutex::new(None), owner: AtomicBool::new(false) });
        // sesi penjaga chat hanya menumpang pada web yang sedang jalan, tidak pernah mengambil alih port
        if std::env::var_os("WIRELY_GUARD").is_none() {
            app.claim_port();
        }
        Ok(app)
    }

    fn claim_port(self: &Arc<Self>) -> bool {
        if !self.owner.load(Ordering::SeqCst) && std::env::var_os("WIRELY_GUARD").is_none() && web::start(self.clone(), self.port) {
            self.owner.store(true, Ordering::SeqCst);
        }
        self.owner.load(Ordering::SeqCst)
    }

    /// Dibaca ulang sampai berhasil, jadi "wirely connect" berlaku tanpa memulai ulang.
    fn supabase(&self) -> Result<Arc<Supabase>, String> {
        let mut saved = self.supabase.lock().unwrap();
        if saved.is_none() {
            *saved = Some(Arc::new(Supabase::new(backend::load_config()?.ok_or(NOT_CONNECTED)?)?));
        }
        Ok(saved.clone().expect("supabase"))
    }

    /// Panggilan yang tiba di server web milik kita.
    pub fn local(self: &Arc<Self>, action: &str, p: &Value) -> Result<Value, String> {
        if action.starts_with("chat.") {
            return self.web_chat(action, p);
        }
        // hanya dari halaman web lokal (lewat token); alat chat tidak punya jalan ke sini
        if action.starts_with("pasang.") {
            let done = wizard::handle(action, p);
            *self.supabase.lock().unwrap() = None;
            return done;
        }
        self.supabase()?.rpc(action, p)
    }

    /// Chat dari halaman web: membuka panel atau bertanya menyalakan Claude kalau belum ada yang menunggu.
    fn web_chat(self: &Arc<Self>, action: &str, p: &Value) -> Result<Value, String> {
        if matches!(action, "chat.approve" | "chat.reject") {
            let id = p["id"].as_u64().ok_or("Parameter \"id\" wajib diisi.")?;
            let yes = action == "chat.approve";
            let (tool, args) = self.chat.decide(id, yes)?;
            if yes {
                self.chat.finish(id, mcp::approved(self.clone(), &tool, args).map(drop));
            }
            return Ok(json!({ "ok": true }));
        }
        if !matches!(action, "chat.list" | "chat.connect" | "chat.ask") {
            return self.chat.handle(action, p);
        }
        let asked = if action == "chat.ask" { Some(self.chat.handle(action, p)?) } else { None };
        let now = self.chat.handle("chat.list", p)?;
        let error = if action != "chat.list" && now["online"] != true { self.guard.start(self.port).err() } else { None };
        Ok(asked.unwrap_or_else(|| self.guard.describe(now, error)))
    }

    pub fn rpc(&self, action: &str, p: &Value) -> Result<Value, String> {
        self.supabase()?.rpc(action, p)
    }

    pub fn url(self: &Arc<Self>) -> Result<String, String> {
        // jangan memberi link bertoken kalau port dipegang program lain
        if !self.claim_port() {
            self.verify_owner()?;
        }
        Ok(format!("http://127.0.0.1:{}/?k={}", self.port, self.token))
    }

    fn verify_owner(&self) -> Result<(), String> {
        let nonce = random_hex(16)?;
        let who: Value = ureq::get(&format!("http://127.0.0.1:{}/who?n={nonce}", self.port)).timeout(Duration::from_secs(5)).call()
            .ok().and_then(|r| r.into_json().ok()).unwrap_or(Value::Null);
        if who["proof"].as_str() != Some(sign(&self.token, "who", &nonce).as_str()) {
            return Err(format!("Port {} dipakai program lain. Set WIRELY_PORT.", self.port));
        }
        Ok(())
    }

    /// Chat hidup di proses pemilik port.
    pub fn chat_call(self: &Arc<Self>, action: &str, p: &Value) -> Result<Value, String> {
        if self.claim_port() {
            return self.chat.handle(action, p);
        }
        self.verify_owner()?;
        let body = json!({ "action": action, "p": p }).to_string();
        let ts = now_ms().to_string();
        let response = ureq::post(&format!("http://127.0.0.1:{}/rpc", self.port)).timeout(Duration::from_secs(70))
            .set("content-type", "application/json").set("x-wirely", "1").set("x-wirely-time", &ts)
            .set("x-wirely-sign", &sign(&self.token, "rpc", &format!("{ts}{body}")))
            .send_string(&body);
        let json: Value = match response {
            Ok(r) | Err(ureq::Error::Status(_, r)) => r.into_json().map_err(|e| e.to_string())?,
            Err(e) => return Err(e.to_string()),
        };
        json.get("data").cloned().ok_or_else(|| json["error"].as_str().unwrap_or("gagal").to_string())
    }
}
