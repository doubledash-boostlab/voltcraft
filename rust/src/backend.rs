//! Sambungan ke Supabase: config, login, dan panggilan rc().
use crate::{util, vault};
use serde_json::{json, Value};
use std::sync::Mutex;
use std::time::Duration;

pub const NOT_CONNECTED: &str = "Belum tersambung ke Supabase. Buka web Wirely lalu selesaikan Pengaturan Awal.";

pub fn config_path() -> std::path::PathBuf {
    util::data_dir().join("config.json")
}

pub fn load_config() -> Result<Option<Value>, String> {
    let text = match std::fs::read_to_string(config_path()) {
        Ok(t) => t,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(e) => return Err(format!("config.json tidak terbaca: {e}")),
    };
    let mut cfg: Value = serde_json::from_str(&text).map_err(|e| format!("config.json rusak: {e}"))?;
    for key in vault::SECRETS {
        if let Some(v) = cfg.get(key).and_then(Value::as_str) {
            cfg[key] = json!(vault::unseal(v)?);
        }
    }
    Ok(Some(cfg))
}

fn field<'a>(cfg: &'a Value, key: &str) -> &'a str {
    cfg.get(key).and_then(Value::as_str).unwrap_or_default()
}

pub struct Supabase {
    cfg: Value,
    agent: ureq::Agent,
    token: Mutex<Option<String>>,
}

impl Supabase {
    pub fn new(cfg: Value) -> Result<Self, String> {
        let url = field(&cfg, "url");
        // password dikirim ke alamat ini: hanya https, atau server uji di komputer sendiri
        if !url.starts_with("https://") && !url.starts_with("http://127.0.0.1") {
            return Err("URL harus diawali https://".into());
        }
        let agent = ureq::AgentBuilder::new().timeout(Duration::from_secs(60)).redirects(0).build();
        Ok(Supabase { cfg, agent, token: Mutex::new(None) })
    }

    fn post(&self, path: &str, body: &Value, auth: Option<&str>) -> Result<Value, (u16, String)> {
        let url = format!("{}{path}", field(&self.cfg, "url").trim_end_matches('/'));
        let mut request = self.agent.post(&url).set("apikey", field(&self.cfg, "anon_key"));
        if let Some(token) = auth {
            request = request.set("authorization", &format!("Bearer {token}"));
        }
        match request.send_json(body) {
            Ok(response) => response.into_json().map_err(|e| (0, format!("Jawaban server tidak terbaca: {e}"))),
            Err(ureq::Error::Status(status, response)) => {
                let text = response.status_text().to_string();
                let body: Value = response.into_json().unwrap_or(Value::Null);
                let message = ["message", "error_description", "msg"].iter().find_map(|k| body.get(*k).and_then(Value::as_str));
                Err((status, message.map(str::to_string).unwrap_or(text)))
            }
            Err(e) => Err((0, format!("Server tidak terjangkau: {e}"))),
        }
    }

    fn login(&self) -> Result<String, String> {
        let body = json!({ "email": field(&self.cfg, "email"), "password": field(&self.cfg, "password") });
        let token = self.post("/auth/v1/token?grant_type=password", &body, None).map_err(|e| e.1)?["access_token"]
            .as_str().ok_or("Login tidak memberi token.")?.to_string();
        *self.token.lock().unwrap() = Some(token.clone());
        Ok(token)
    }

    pub fn rpc(&self, action: &str, p: &Value) -> Result<Value, String> {
        let saved = self.token.lock().unwrap().clone();
        let token = match saved { Some(t) => t, None => self.login()? };
        let body = json!({ "action": action, "p": p });
        match self.post("/rest/v1/rpc/rc", &body, Some(&token)) {
            Err((401, _)) => self.post("/rest/v1/rpc/rc", &body, Some(&self.login()?)).map_err(|e| e.1),
            other => other.map_err(|e| e.1),
        }
    }
}

/// Token web: hanya yang bisa membaca folder setelan (pemilik komputer) boleh memanggil /rpc.
pub fn web_token() -> Result<String, String> {
    let dir = util::data_dir();
    util::private_dir(&dir).map_err(|e| e.to_string())?;
    let file = dir.join("web-token");
    match util::write_private(&file, &util::random_hex(24)?, true) {
        Err(e) if e.kind() != std::io::ErrorKind::AlreadyExists => return Err(e.to_string()),
        _ => {}
    }
    Ok(std::fs::read_to_string(file).map_err(|e| e.to_string())?.trim().to_string())
}
