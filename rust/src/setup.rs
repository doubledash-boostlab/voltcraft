//! "wirely connect" menyambungkan ke Supabase; "wirely setup" memasang program dan mendaftarkannya ke Claude.
use crate::backend::{self, Supabase};
use crate::util::{data_dir, home_dir, write_private};
use crate::vault::{self, SECRETS};
use include_dir::{include_dir, Dir};
use serde_json::{json, Value};
use std::io::{BufRead, IsTerminal, Write};
use std::path::{Path, PathBuf};
use std::process::Command;

static SKILLS: Dir = include_dir!("$CARGO_MANIFEST_DIR/../skills");

/// Enter saja = pakai nilai lama.
fn ask(label: &str, was: &str, hidden: bool) -> Result<String, String> {
    let note = match (was.is_empty(), hidden) { (true, _) => String::new(), (false, true) => " [Enter: yang lama]".into(), _ => format!(" [Enter: {was}]") };
    print!("{label}{note}: ");
    std::io::stdout().flush().ok();
    let value = if hidden && std::io::stdin().is_terminal() {
        rpassword::read_password().map_err(|e| e.to_string())?
    } else {
        let mut line = String::new();
        std::io::stdin().lock().read_line(&mut line).map_err(|e| e.to_string())?;
        line
    };
    let value = value.trim();
    Ok(if value.is_empty() { was.to_string() } else { value.to_string() })
}

/// Dijalankan pengguna di terminalnya sendiri, supaya password tidak pernah lewat chat.
pub fn connect() -> Result<(), String> {
    let file = backend::config_path();
    let mut old: Value = std::fs::read_to_string(&file).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or(json!({}));
    // brankas tidak bisa dibuka (file disalin dari komputer lain): anggap belum ada, tanya ulang
    for key in SECRETS {
        if let Some(v) = old[key].as_str() {
            old[key] = vault::unseal(v).map(Value::String).unwrap_or(Value::Null);
        }
    }
    let was = |key: &str| old[key].as_str().unwrap_or_default().to_string();
    println!("Sambungkan Wirely ke Supabase. Laptop lain dengan akun yang sama: isi nilai yang sama.\n");
    let url = ask("Project URL (https://xxxx.supabase.co)", &was("url"), false)?.trim_end_matches('/').to_string();
    let anon_key = ask("anon / publishable key (JANGAN service_role)", &was("anon_key"), false)?;
    let email = ask("Email akun", &was("email"), false)?;
    let password = ask("Password akun", &was("password"), true)?;
    if url.is_empty() || anon_key.is_empty() || email.is_empty() || password.is_empty() {
        return Err("URL, key, email, dan password wajib diisi.".into());
    }
    let cfg = json!({ "url": url, "anon_key": anon_key, "email": email, "password": password });
    println!("Memeriksa…");
    Supabase::new(cfg.clone())?.rpc("settings.get", &json!({}))?;
    if save_config(cfg)? {
        println!("Password disimpan di brankas sistem, bukan di file.");
    } else {
        println!("Perhatian: password TIDAK masuk brankas sistem, jadi tersimpan apa adanya di file (hanya bisa dibaca akunmu).");
    }
    println!("Tersambung. Disimpan di {}.", file.display());
    Ok(())
}

/// Menyimpan setelan yang sudah terbukti bisa login. true = password masuk brankas sistem.
pub fn save_config(mut cfg: Value) -> Result<bool, String> {
    let file = backend::config_path();
    let old: Value = std::fs::read_to_string(&file).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or(json!({}));
    crate::util::private_dir(&data_dir()).map_err(|e| e.to_string())?;
    let password = cfg["password"].as_str().unwrap_or_default().to_string();
    let sealed = vault::seal(&password, &format!("{}:password", data_dir().display()));
    let vaulted = sealed != password;
    cfg["password"] = json!(sealed);
    // setelan lain (mis. db_url milik pemilik) tidak dibuang; db_url sudah tersegel atau disegel sekarang
    for key in ["db_url", "db_ca"] {
        if let Some(v) = old[key].as_str() {
            let plain = if key == "db_url" { vault::unseal(v).ok() } else { None };
            cfg[key] = json!(plain.map(|p| vault::seal(&p, &format!("{}:db_url", data_dir().display()))).unwrap_or_else(|| v.to_string()));
        }
    }
    let text = serde_json::to_string_pretty(&cfg).map_err(|e| e.to_string())?;
    write_private(&file, &text, false).map_err(|e| e.to_string())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        std::fs::set_permissions(&file, std::fs::Permissions::from_mode(0o600)).map_err(|e| e.to_string())?;
    }
    Ok(vaulted)
}

fn desktop_config() -> Option<PathBuf> {
    let base = if cfg!(target_os = "macos") {
        home_dir().join("Library/Application Support")
    } else if cfg!(windows) {
        PathBuf::from(std::env::var_os("APPDATA")?)
    } else {
        home_dir().join(".config")
    };
    Some(base.join("Claude"))
}

/// Claude Desktop: hanya entri "wirely" yang ditambah; isi lain tidak disentuh, dan file lama disalin dulu.
fn register_desktop(program: &Path) -> Result<bool, String> {
    let Some(dir) = desktop_config().filter(|d| d.exists()) else { return Ok(false) };
    let file = dir.join("claude_desktop_config.json");
    let mut config: Value = match std::fs::read_to_string(&file) {
        Ok(text) => {
            // copy membawa izin file aslinya: isinya bisa memuat token server MCP lain
            std::fs::copy(&file, dir.join("claude_desktop_config.json.bak")).map_err(|e| e.to_string())?;
            serde_json::from_str(&text).map_err(|e| format!("{} rusak, tidak diubah: {e}", file.display()))?
        }
        Err(_) => json!({}),
    };
    if !config.is_object() || !(config["mcpServers"].is_null() || config["mcpServers"].is_object()) {
        return Err(format!("{} tidak dikenali, tidak diubah.", file.display()));
    }
    config["mcpServers"]["wirely"] = json!({ "command": program.to_string_lossy(), "args": ["mcp"] });
    // file yang sudah ada mempertahankan izinnya; file baru hanya untuk pemiliknya
    write_private(&file, &serde_json::to_string_pretty(&config).map_err(|e| e.to_string())?, false).map_err(|e| e.to_string())?;
    Ok(true)
}

/// Mengembalikan laporan, tidak mencetak: bisa dipanggil dari proses MCP yang stdout-nya milik protokol.
pub fn setup() -> Result<Vec<String>, String> {
    let mut report = vec![];
    let name = if cfg!(windows) { "wirely.exe" } else { "wirely" };
    let bin = data_dir().join("bin");
    std::fs::create_dir_all(&bin).map_err(|e| e.to_string())?;
    let program = bin.join(name);
    let current = std::env::current_exe().map_err(|e| e.to_string())?;
    if current.canonicalize().ok() != program.canonicalize().ok() {
        // hapus dulu: di macOS menimpa program yang sedang dipakai membuatnya ditolak sistem
        let _ = std::fs::remove_file(&program);
        std::fs::copy(&current, &program).map_err(|e| format!("Gagal menyalin program (tutup Claude dulu): {e}"))?;
    }
    report.push(format!("Program: {}", program.display()));

    let skills = home_dir().join(".claude").join("skills").join("wirely");
    for dir in SKILLS.dirs() {
        let Some(file) = dir.get_file(dir.path().join("SKILL.md")) else { continue };
        let skill = dir.path().to_string_lossy();
        let folder = skills.with_file_name(format!("wirely-{skill}"));
        std::fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
        let body = String::from_utf8_lossy(file.contents()).replacen(&format!("\nname: {skill}\n"), &format!("\nname: wirely-{skill}\n"), 1);
        std::fs::write(folder.join("SKILL.md"), body).map_err(|e| e.to_string())?;
    }
    report.push(format!("Skill: {}-*", skills.display()));

    let path = program.to_string_lossy();
    let added = Command::new("claude").args(["mcp", "remove", "--scope", "user", "wirely"]).output().is_ok()
        && Command::new("claude").args(["mcp", "add", "--scope", "user", "wirely", "--", &path, "mcp"]).output().is_ok_and(|o| o.status.success());
    if added {
        report.push("Claude Code: tersambung.".into());
    } else {
        report.push(format!("Claude Code tidak ditemukan. Daftarkan sendiri: claude mcp add --scope user wirely -- \"{path}\" mcp"));
    }
    match register_desktop(&program) {
        Ok(true) => report.push("Claude Desktop: tersambung (tutup penuh lalu buka lagi).".into()),
        Ok(false) => report.push("Claude Desktop tidak terpasang, dilewati.".into()),
        Err(e) => report.push(format!("Claude Desktop: {e}")),
    }
    // Codex (GPT): hanya alatnya; dilewati kalau tidak terpasang
    let _ = Command::new("codex").args(["mcp", "remove", "wirely"]).output();
    if Command::new("codex").args(["mcp", "add", "wirely", "--", &path, "mcp"]).output().is_ok_and(|o| o.status.success()) {
        report.push("Codex: tersambung.".into());
    }
    Ok(report)
}
