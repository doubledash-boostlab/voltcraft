//! Wirely: satu program berisi web, server MCP untuk Claude, dan penyambung Supabase.
mod app;
mod backend;
mod chat;
mod domain;
mod hp;
mod mcp;
mod setup;
#[cfg(test)]
mod sql;
mod util;
mod vault;
mod web;
mod xlsx;

use std::io::IsTerminal;

const HELP: &str = "wirely            buka web (klik dua kali)
wirely setup      pasang dan sambungkan ke Claude Code dan Claude Desktop
wirely connect    sambungkan ke Supabase
wirely mcp        server MCP (dijalankan Claude)
wirely hp         bungkus skill HP menjadi zip untuk diunggah ke claude.ai
wirely --version";

/// Link berisi token tidak ditaruh di argumen perintah (terlihat di daftar proses):
/// yang dibuka file lokal milik pengguna sendiri, lalu file itu yang mengarahkan ke web.
fn open_browser(url: &str) -> Result<(), String> {
    let page = util::data_dir().join("buka.html");
    let _ = std::fs::remove_file(&page);
    util::write_private(&page, &format!("<!doctype html><meta http-equiv=\"refresh\" content=\"0;url={url}\"><a href=\"{url}\">Buka Wirely</a>"), true)
        .map_err(|e| e.to_string())?;
    let mut command = if cfg!(target_os = "macos") {
        std::process::Command::new("/usr/bin/open")
    } else if cfg!(windows) {
        let mut c = std::process::Command::new("rundll32");
        c.arg("url.dll,FileProtocolHandler");
        c
    } else {
        std::process::Command::new("xdg-open")
    };
    command.arg(&page).spawn().map(drop).map_err(|e| e.to_string())
}

fn web(open: bool) -> Result<(), String> {
    if backend::load_config()?.is_none() && std::io::stdin().is_terminal() {
        setup::connect()?;
    }
    let app = app::App::new(util::port())?;
    let url = app.url()?;
    println!("Wirely: {url}\nTutup jendela ini untuk berhenti.");
    if open {
        open_browser(&url)?;
    }
    loop {
        std::thread::park();
    }
}

fn main() {
    let result = match std::env::args().nth(1).as_deref() {
        None => web(true),
        Some("web") => web(false),
        Some("mcp") => app::App::new(util::port()).map(mcp::serve),
        Some("connect") => setup::connect(),
        Some("setup") => setup::setup(),
        Some("hp") => hp::pack().map(|file| println!("Dibuat: {}. Unggah di claude.ai > Settings > Capabilities > Skills.", file.display())),
        Some("--version") => {
            println!("wirely {}", env!("CARGO_PKG_VERSION"));
            Ok(())
        }
        _ => {
            println!("{HELP}");
            Ok(())
        }
    };
    if let Err(e) = result {
        eprintln!("Gagal: {e}");
        std::process::exit(1);
    }
}
