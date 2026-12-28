//! "wirely hp": skill HP menjadi wirely-hp.zip. Hanya URL proyek dan email yang diisikan; password dan kunci tidak ikut.
//! Penggambar denah di dalamnya JavaScript yang sama dengan web, dijalankan oleh Claude di cloud (bukan di laptop).
use crate::backend::config_path;
use crate::mcp::library;
use crate::xlsx::zip;
use serde_json::{json, Value};

const SKILL: &str = include_str!("../../hp/wirely-hp/SKILL.md");
const PAGE: &str = include_str!("../../hp/halaman-contoh.html");

fn files(project: &str, email: &str) -> Vec<(&'static str, String)> {
    let skill = SKILL.replace("`PROJECT_ID`", &format!("`{project}`")).replace("'PROJECT_ID'", &format!("'{project}'"))
        .replace("`EMAIL`", &format!("`{email}`")).replace("'EMAIL'", &format!("'{}'", email.replace('\'', "''")));
    let page = PAGE.replacen("PROJECT = 'PROJECT_ID', EMAIL = 'EMAIL'", &format!("PROJECT = {}, EMAIL = {}", json!(project), json!(email)), 1);
    vec![
        ("wirely-hp/SKILL.md", skill),
        ("wirely-hp/halaman.html", page),
        ("wirely-hp/denah/domain/plan.js", include_str!("../../web/domain/plan.js").into()),
        ("wirely-hp/denah/domain/symbols.js", include_str!("../../web/domain/symbols.js").into()),
        ("wirely-hp/denah/domain/design.js", include_str!("../../web/domain/design.js").into()),
        ("wirely-hp/denah/domain/analysis.js", include_str!("../../web/domain/analysis.js").into()),
        ("wirely-hp/denah/domain/reports.js", include_str!("../../web/domain/reports.js").into()),
        ("wirely-hp/denah/laporan.mjs", include_str!("../../hp/wirely-hp/laporan.mjs").into()),
        ("wirely-hp/denah/xlsx.js", include_str!("../../web/xlsx.js").into()),
        ("wirely-hp/denah/package.json", "{\"type\":\"module\"}\n".into()),
    ]
}

/// Hanya huruf dan angka dari URL Supabase, dan email tanpa karakter yang bisa keluar dari kutip.
fn identity(config: &Value) -> (String, String) {
    let project = config["url"].as_str().and_then(|u| u.strip_prefix("https://")?.split_once(".supabase.co"))
        .map(|p| p.0.to_string()).filter(|p| !p.is_empty() && p.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit()));
    let email = config["email"].as_str().filter(|e| e.matches('@').count() == 1 && !e.contains(|c: char| c.is_whitespace() || "<>\"'`".contains(c)));
    (project.unwrap_or_else(|| "PROJECT_ID".into()), email.unwrap_or("EMAIL").to_string())
}

pub fn pack() -> Result<std::path::PathBuf, String> {
    let config: Value = std::fs::read_to_string(config_path()).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or(Value::Null);
    let (project, email) = identity(&config);
    if project == "PROJECT_ID" || email == "EMAIL" {
        println!("Belum tersambung ke Supabase: PROJECT_ID dan EMAIL di dalam zip masih harus diganti.");
    }
    std::fs::create_dir_all(library()).map_err(|e| e.to_string())?;
    let file = library().join("wirely-hp.zip");
    std::fs::write(&file, zip(&files(&project, &email))).map_err(|e| e.to_string())?;
    Ok(file)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_project_and_email_are_filled_in() {
        let (project, email) = identity(&json!({ "url": "https://abc123.supabase.co", "email": "a@b.co", "password": "rahasia-sekali" }));
        assert_eq!((project.as_str(), email.as_str()), ("abc123", "a@b.co"));
        let packed = files(&project, &email);
        assert!(packed[0].1.contains("abc123") && !packed.iter().any(|f| f.1.contains("rahasia-sekali")));
        assert_eq!(identity(&json!({ "url": "http://jahat", "email": "a@b.co'); drop" })), ("PROJECT_ID".into(), "EMAIL".into()));
    }
}
