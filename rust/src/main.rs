//! Wirely: satu program berisi web, server MCP untuk Claude, dan penyambung Supabase.
mod app;
mod backend;
mod chat;
mod domain;
mod mcp;
mod setup;
mod util;
mod vault;
mod web;
mod xlsx;

use std::io::IsTerminal;

const HELP: &str = "wirely            buka web (klik dua kali)
wirely setup      pasang dan sambungkan ke Claude Code dan Claude Desktop
wirely connect    sambungkan ke Supabase
wirely mcp        server MCP (dijalankan Claude)
wirely --version";

fn open_browser(url: &str) {
    // url berisi huruf, angka, dan : / . ? = saja, jadi aman sebagai argumen
    let mut command = if cfg!(target_os = "macos") {
        std::process::Command::new("/usr/bin/open")
    } else if cfg!(windows) {
        let mut c = std::process::Command::new("rundll32");
        c.arg("url.dll,FileProtocolHandler");
        c
    } else {
        std::process::Command::new("xdg-open")
    };
    let _ = command.arg(url).spawn();
}

fn web(open: bool) -> Result<(), String> {
    if backend::load_config()?.is_none() && std::io::stdin().is_terminal() {
        setup::connect()?;
    }
    let app = app::App::new(util::port())?;
    let url = app.url()?;
    println!("Wirely: {url}\nTutup jendela ini untuk berhenti.");
    if open {
        open_browser(&url);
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
