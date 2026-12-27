//! Rahasia di config.json disimpan di brankas sistem: Keychain (macOS), DPAPI (Windows), secret-tool (Linux).
//! Isi file hanya penunjuk "vault:...". Rahasia dikirim lewat stdin, tidak pernah lewat argumen perintah.
//! Format dan perintahnya sama dengan versi JavaScript, jadi config lama tetap terbaca.
use crate::util::{home_dir, sha256_hex};
use std::io::Write;
use std::process::{Command, Stdio};

pub const SECRETS: [&str; 2] = ["password", "db_url"];
const KIND: &str = if cfg!(target_os = "macos") { "keychain" } else if cfg!(windows) { "dpapi" } else { "secret-tool" };

/// Lokasi lengkap dan cwd tetap: program bernama sama di folder proyek atau di PATH tidak boleh menerima rahasia.
fn run(program: &str, args: &[&str], input: &str) -> Option<String> {
    let mut command = Command::new(program);
    command.args(args).current_dir(home_dir()).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());
    // PSModulePath warisan PowerShell 7 membuat Windows PowerShell gagal memuat modul enkripsinya
    command.env_remove("PSModulePath");
    let mut child = command.spawn().ok()?;
    child.stdin.take()?.write_all(input.as_bytes()).ok()?;
    let out = child.wait_with_output().ok()?;
    if !out.status.success() {
        if std::env::var_os("WIRELY_VAULT_DEBUG").is_some() {
            eprintln!("[wirely] brankas: {}", String::from_utf8_lossy(&out.stderr));
        }
        return None;
    }
    Some(String::from_utf8_lossy(&out.stdout).trim().to_string())
}

fn powershell(script: &str, input: &str) -> Option<String> {
    let root = std::env::var("SystemRoot").unwrap_or_else(|_| "C:\\Windows".into());
    let exe = format!("{root}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe");
    run(&exe, &["-NoProfile", "-NonInteractive", "-Command", script], input)
}

const B64: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

pub fn b64(data: &[u8]) -> String {
    let mut out = String::new();
    for chunk in data.chunks(3) {
        let n = chunk.iter().enumerate().fold(0u32, |n, (i, b)| n | (*b as u32) << (16 - 8 * i));
        for i in 0..4 {
            out.push(if i <= chunk.len() { B64[(n >> (18 - 6 * i) & 63) as usize] as char } else { '=' });
        }
    }
    out
}

pub fn unb64(text: &str) -> Option<String> {
    let (mut acc, mut bits, mut out) = (0u32, 0, Vec::new());
    for c in text.trim().bytes().take_while(|c| *c != b'=') {
        acc = acc << 6 | B64.iter().position(|b| *b == c)? as u32;
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((acc >> bits) as u8);
            acc &= (1 << bits) - 1;
        }
    }
    String::from_utf8(out).ok()
}

fn get(kind: &str, reference: &str) -> Option<String> {
    match kind {
        "keychain" => unb64(&run("/usr/bin/security", &["find-generic-password", "-s", "wirely", "-a", reference, "-w"], "")?),
        "dpapi" => {
            let out = powershell("$ErrorActionPreference='Stop'; $s = ConvertTo-SecureString ([Console]::In.ReadToEnd().Trim()); [Net.NetworkCredential]::new('', $s).Password", reference)?;
            if out.is_empty() { None } else { unb64(&out) }
        }
        "secret-tool" => {
            let out = run("/usr/bin/secret-tool", &["lookup", "service", "wirely", "account", reference], "")?;
            if out.is_empty() { None } else { unb64(&out) }
        }
        _ => None,
    }
}

/// Gagal menyimpan atau dimatikan: nilai asli dikembalikan, pemanggil yang memberi tahu.
pub fn seal(value: &str, scope: &str) -> String {
    if std::env::var("WIRELY_VAULT").as_deref() == Ok("off") {
        return value.to_string();
    }
    let id = &sha256_hex(scope)[..24];
    let encoded = b64(value.as_bytes());
    let reference = match KIND {
        "keychain" => {
            run("/usr/bin/security", &["-i"], &format!("add-generic-password -U -s wirely -a {id} -w {encoded}\n"));
            Some(id.to_string())
        }
        "dpapi" => powershell("$ErrorActionPreference='Stop'; ConvertTo-SecureString ([Console]::In.ReadToEnd().Trim()) -AsPlainText -Force | ConvertFrom-SecureString", &encoded)
            .map(|blob| blob.split_whitespace().collect::<String>()),
        _ => {
            run("/usr/bin/secret-tool", &["store", "--label=wirely", "service", "wirely", "account", id], &encoded);
            Some(id.to_string())
        }
    };
    // dipakai hanya kalau terbukti bisa dibuka lagi
    match reference {
        Some(r) if !r.is_empty() && get(KIND, &r).as_deref() == Some(value) => format!("vault:{KIND}:{r}"),
        _ => value.to_string(),
    }
}

pub fn unseal(value: &str) -> Result<String, String> {
    let Some((kind, reference)) = value.strip_prefix("vault:").and_then(|v| v.split_once(':')) else { return Ok(value.to_string()) };
    get(kind, reference).ok_or_else(|| "Password tidak bisa dibuka dari brankas sistem. Jalankan \"wirely connect\" lagi di komputer ini.".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn base64_round_trip() {
        for s in ["", "a", "ab", "abc", "uji ' \" $ @ é 密"] {
            assert_eq!(unb64(&b64(s.as_bytes())).as_deref(), Some(s));
        }
        assert_eq!(b64(b"hello"), "aGVsbG8=");
    }

    /// Memakai brankas sungguhan; dijalankan CI di Windows dan macOS: cargo test -- --ignored
    #[test]
    #[ignore]
    fn system_vault_round_trip() {
        let secret = format!("uji ' \" spasi $ @ % & é {}", "x".repeat(200));
        let saved = seal(&secret, "wirely-uji:password");
        assert!(saved.starts_with(&format!("vault:{KIND}:")), "{saved}");
        assert_eq!(unseal(&saved).unwrap(), secret);
        if KIND == "keychain" {
            run("/usr/bin/security", &["delete-generic-password", "-s", "wirely", "-a", saved.rsplit(':').next().unwrap()], "");
        }
    }
}
