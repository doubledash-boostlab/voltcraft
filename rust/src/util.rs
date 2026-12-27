use hmac::{Hmac, Mac};
use sha2::{Digest, Sha256};
use std::path::PathBuf;

pub fn home_dir() -> PathBuf {
    std::env::var_os(if cfg!(windows) { "USERPROFILE" } else { "HOME" }).map(PathBuf::from).unwrap_or_default()
}

/// Folder setelan. Pemasangan lama (nama VoltCraft) tetap dipakai selama folder barunya belum ada.
pub fn keep(now: PathBuf, old: PathBuf) -> PathBuf {
    if !now.exists() && old.exists() { old } else { now }
}

pub fn data_dir() -> PathBuf {
    std::env::var_os("WIRELY_HOME").or_else(|| std::env::var_os("VOLTCRAFT_HOME")).map(PathBuf::from)
        .unwrap_or_else(|| keep(home_dir().join(".wirely"), home_dir().join(".voltcraft")))
}

pub fn port() -> u16 {
    std::env::var("WIRELY_PORT").or_else(|_| std::env::var("VOLTCRAFT_PORT")).ok().and_then(|p| p.parse().ok()).unwrap_or(4173)
}

pub fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

pub fn random_hex(len: usize) -> Result<String, String> {
    let mut buf = vec![0u8; len];
    getrandom::getrandom(&mut buf).map_err(|e| e.to_string())?;
    Ok(hex(&buf))
}

pub fn sha256_hex(data: &str) -> String {
    hex(&Sha256::digest(data.as_bytes()))
}

/// Tujuan (purpose) memisahkan tanda tangan: jawaban /who tidak bisa dipakai untuk memanggil /rpc.
pub fn sign(token: &str, purpose: &str, data: &str) -> String {
    let mut mac = Hmac::<Sha256>::new_from_slice(token.as_bytes()).expect("kunci hmac");
    mac.update(format!("{purpose}:{data}").as_bytes());
    hex(&mac.finalize().into_bytes())
}

pub fn now_ms() -> u128 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis()).unwrap_or(0)
}

pub fn private_dir(path: &std::path::Path) -> std::io::Result<()> {
    let mut builder = std::fs::DirBuilder::new();
    builder.recursive(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::DirBuilderExt;
        builder.mode(0o700);
    }
    builder.create(path)
}

/// Berkas yang hanya boleh dibaca pemiliknya.
pub fn write_private(path: &std::path::Path, data: &str, create_new: bool) -> std::io::Result<()> {
    use std::io::Write;
    let mut options = std::fs::OpenOptions::new();
    options.write(true);
    if create_new { options.create_new(true); } else { options.create(true).truncate(true); }
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    options.open(path)?.write_all(data.as_bytes())
}
