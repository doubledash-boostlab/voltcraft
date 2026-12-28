//! Pengaturan Awal dari web: token Supabase dipakai untuk menyiapkan database, lalu dilupakan.
//! Token dan password tidak disimpan di sini dan tidak pernah dicetak.
use crate::backend::Supabase;
use crate::setup;
use crate::util::random_hex;
use serde_json::{json, Value};
use std::time::Duration;

const SQL: &str = include_str!("../../supabase/setup.sql");

/// Alamat bisa diganti hanya ke server uji di komputer sendiri.
fn base(var: &str, real: String) -> String {
    std::env::var(var).ok().filter(|u| u.starts_with("http://127.0.0.1:")).unwrap_or(real)
}

fn call(method: &str, url: &str, headers: &[(&str, &str)], body: Option<&Value>) -> Result<Value, (u16, String)> {
    let agent = ureq::AgentBuilder::new().timeout(Duration::from_secs(120)).redirects(0).build();
    let mut request = agent.request(method, url);
    for (name, value) in headers {
        request = request.set(name, value);
    }
    let answer = match body {
        Some(b) => request.send_json(b),
        None => request.call(),
    };
    match answer {
        Ok(response) => Ok(response.into_json().unwrap_or(Value::Null)),
        Err(ureq::Error::Status(status, response)) => {
            let body: Value = response.into_json().unwrap_or(Value::Null);
            let message = ["message", "msg", "error_description"].iter().find_map(|k| body[*k].as_str());
            Err((status, message.map(str::to_string).unwrap_or_else(|| format!("HTTP {status}"))))
        }
        Err(e) => Err((0, format!("Server tidak terjangkau: {e}"))),
    }
}

/// Management API Supabase dengan token milik pengguna.
fn api(token: &str, method: &str, path: &str, body: Option<&Value>) -> Result<Value, String> {
    let url = format!("{}{path}", base("WIRELY_API", "https://api.supabase.com".into()));
    call(method, &url, &[("authorization", &format!("Bearer {token}"))], body).map_err(|(status, e)| match status {
        401 => "Token tidak diterima. Buat token baru di Supabase lalu tempel lagi.".into(),
        _ => format!("Supabase: {e}"),
    })
}

fn text<'a>(p: &'a Value, key: &str, label: &str) -> Result<&'a str, String> {
    p[key].as_str().map(str::trim).filter(|v| !v.is_empty()).ok_or_else(|| format!("{label} wajib diisi."))
}

/// Ref project masuk ke alamat, jadi hanya huruf kecil dan angka.
fn project_ref(p: &Value) -> Result<&str, String> {
    let value = text(p, "ref", "Database")?;
    if value.len() > 40 || !value.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit()) {
        return Err("Database tidak dikenali.".into());
    }
    Ok(value)
}

fn projects(p: &Value) -> Result<Value, String> {
    let token = text(p, "token", "Token")?;
    let list = api(token, "GET", "/v1/projects", None)?;
    let orgs = api(token, "GET", "/v1/organizations", None)?;
    let projects: Vec<Value> = list.as_array().into_iter().flatten().map(|x| json!({
        "ref": x["ref"].as_str().or(x["id"].as_str()), "name": x["name"], "ready": x["status"] == "ACTIVE_HEALTHY", "status": x["status"],
    })).collect();
    let orgs: Vec<Value> = orgs.as_array().into_iter().flatten()
        .map(|x| json!({ "slug": x["slug"].as_str().or(x["id"].as_str()), "name": x["name"] })).collect();
    Ok(json!({ "projects": projects, "orgs": orgs }))
}

fn create(p: &Value) -> Result<Value, String> {
    let body = json!({
        "name": text(p, "name", "Nama database")?, "organization_slug": text(p, "org", "Organisasi")?,
        // password Postgres tidak dipakai Wirely; bisa diganti di dashboard Supabase kalau suatu saat perlu
        "db_pass": random_hex(24)?, "region": "ap-southeast-1",
    });
    let made = api(text(p, "token", "Token")?, "POST", "/v1/projects", Some(&body))?;
    Ok(json!({ "ref": made["ref"].as_str().or(made["id"].as_str()) }))
}

fn query(token: &str, id: &str, sql: &str, values: Value) -> Result<Value, String> {
    api(token, "POST", &format!("/v1/projects/{id}/database/query"), Some(&json!({ "query": sql, "parameters": values })))
}

fn run(p: &Value) -> Result<Value, String> {
    let token = text(p, "token", "Token")?;
    let id = project_ref(p)?;
    let name = text(p, "name", "Nama")?;
    let email = text(p, "email", "Email")?.to_lowercase();
    let password = p["password"].as_str().unwrap_or_default();
    if password.chars().count() < 8 {
        return Err("Password minimal 8 karakter.".into());
    }
    let mut steps = vec![];

    // paling dulu: hak akses dicocokkan lewat email, jadi pendaftaran bebas harus mati sebelum apa pun dibuat
    api(token, "PATCH", &format!("/v1/projects/{id}/config/auth"), Some(&json!({ "disable_signup": true })))?;
    steps.push("Pendaftaran bebas dimatikan.".to_string());

    api(token, "POST", &format!("/v1/projects/{id}/database/query"), Some(&json!({ "query": SQL })))?;
    steps.push("Database siap.".to_string());

    let keys = api(token, "GET", &format!("/v1/projects/{id}/api-keys?reveal=true"), None)?;
    let key = |name: &str, kind: &str| keys.as_array().into_iter().flatten()
        .find(|k| k["name"] == name || k["type"] == kind)
        .and_then(|k| k["api_key"].as_str()).map(str::to_string);
    let public = key("anon", "publishable").ok_or("Kunci publik project tidak ditemukan.")?;
    let admin = key("service_role", "secret").ok_or("Kunci admin project tidak ditemukan.")?;
    let url = base("WIRELY_PROJECT_URL", format!("https://{id}.supabase.co"));

    // 422 bisa berarti akun sudah ada, bisa juga password ditolak; yang menentukan adalah login di bawah
    let body = json!({ "email": email, "password": password, "email_confirm": true });
    let refused = match call("POST", &format!("{url}/auth/v1/admin/users"), &[("apikey", &admin), ("authorization", &format!("Bearer {admin}"))], Some(&body)) {
        Ok(_) => None,
        Err((422, e)) => Some(e),
        Err((_, e)) => return Err(format!("Akun tidak bisa dibuat: {e}")),
    };
    // owner baru dicatat sesudah password terbukti cocok; akun lama tidak diubah password-nya
    let login = json!({ "email": email, "password": password });
    call("POST", &format!("{url}/auth/v1/token?grant_type=password"), &[("apikey", &public)], Some(&login)).map_err(|(_, e)| match &refused {
        Some(why) => format!("Akun tidak bisa dipakai. Kalau email ini sudah punya akun, isi password lamanya. ({why})"),
        None => format!("Akun dibuat tetapi tidak bisa masuk: {e}"),
    })?;
    query(token, id, "insert into members (email, name, role) select $1, $2, 'owner' where not exists (select 1 from members where lower(email) = $1)", json!([email, name]))?;
    steps.push("Akun owner siap.".to_string());

    let cfg = json!({ "url": url, "anon_key": public, "email": email, "password": password });
    Supabase::new(cfg.clone())?.rpc("settings.get", &json!({}))?;
    if !setup::save_config(cfg)? {
        steps.push("Perhatian: password tidak masuk brankas sistem, tersimpan di file yang hanya bisa dibaca akunmu.".to_string());
    }
    steps.push("Tersambung.".to_string());

    // database sudah jalan; gagal memasang ke Claude tidak membatalkannya
    match setup::setup() {
        Ok(lines) => steps.extend(lines),
        Err(e) => steps.push(format!("Belum terpasang ke Claude: {e}")),
    }
    Ok(json!({ "steps": steps }))
}

pub fn handle(action: &str, p: &Value) -> Result<Value, String> {
    match action {
        "pasang.projects" => projects(p),
        "pasang.create" => create(p),
        "pasang.run" => run(p),
        _ => Err("aksi tidak dikenal".into()),
    }
}
