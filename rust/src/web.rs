//! Server web lokal: file web/ yang dibungkus di dalam program + POST /rpc. Hanya 127.0.0.1.
use crate::app::App;
use crate::util::{now_ms, sign};
use include_dir::{include_dir, Dir};
use serde_json::{json, Value};
use std::io::Read;
use std::sync::Arc;
use tiny_http::{Header, Method, Request, Response, Server};

static WEB: Dir = include_dir!("$CARGO_MANIFEST_DIR/../web");

// hanya skrip dari server ini yang boleh jalan, dan halaman tidak boleh dibingkai situs lain
const SECURITY: [(&str, &str); 4] = [
    ("content-security-policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"),
    ("x-content-type-options", "nosniff"),
    ("referrer-policy", "no-referrer"),
    ("cache-control", "no-store"),
];

fn decode(path: &str) -> Option<String> {
    let bytes = path.as_bytes();
    let (mut out, mut i) = (Vec::new(), 0);
    while i < bytes.len() {
        if bytes[i] == b'%' {
            out.push(u8::from_str_radix(path.get(i + 1..i + 3)?, 16).ok()?);
            i += 3;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8(out).ok()
}

/// Alamat → file di dalam web/. Ditolak: keluar folder, segmen tersembunyi, dan jenis file di luar daftar.
pub fn static_file(path: &str) -> Option<(&'static [u8], &'static str)> {
    let rel = if path == "/" { "index.html".to_string() } else { decode(path.strip_prefix('/')?)? };
    if rel.split(['/', '\\']).any(|part| part.is_empty() || part.starts_with('.')) {
        return None;
    }
    let kind = match rel.rsplit_once('.')?.1 {
        "html" => "text/html",
        "js" => "text/javascript",
        "css" => "text/css",
        "json" => "application/json",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        _ => return None,
    };
    Some((WEB.get_file(&rel)?.contents(), kind))
}

fn header(request: &Request, name: &'static str) -> Option<String> {
    request.headers().iter().find(|h| h.field.equiv(name)).map(|h| h.value.to_string())
}

fn send(request: Request, code: u16, body: Vec<u8>, kind: &str) {
    let mut response = Response::from_data(body).with_status_code(code);
    let content_type = format!("{kind}; charset=utf-8");
    for (name, value) in SECURITY.iter().copied().chain([("content-type", content_type.as_str())]) {
        response.add_header(Header::from_bytes(name, value).expect("header"));
    }
    let _ = request.respond(response);
}

fn send_json(request: Request, code: u16, body: Value) {
    send(request, code, body.to_string().into_bytes(), "application/json");
}

fn serve_rpc(app: &Arc<App>, mut request: Request) {
    let denied = json!({ "error": "Ditolak. Buka web lewat link dari perintah \"buka web wirely\"." });
    if header(&request, "x-wirely").as_deref() != Some("1") {
        return send_json(request, 403, denied);
    }
    let mut raw = String::new();
    if request.as_reader().take(5_000_001).read_to_string(&mut raw).is_err() || raw.len() > 5_000_000 {
        return send_json(request, 413, json!({ "error": "terlalu besar" }));
    }
    // browser mengirim token; proses lain mengirim tanda tangan isi permintaan (token tidak ikut)
    let ts = header(&request, "x-wirely-time").unwrap_or_default();
    let fresh = ts.parse::<u128>().is_ok_and(|t| now_ms().abs_diff(t) < 30_000);
    let browser = header(&request, "x-wirely-token").as_deref() == Some(app.token.as_str());
    let ok = browser
        || (fresh && header(&request, "x-wirely-sign") == Some(sign(&app.token, "rpc", &format!("{ts}{raw}"))));
    if !ok {
        return send_json(request, 403, denied);
    }
    let result = serde_json::from_str::<Value>(&raw).map_err(|e| e.to_string()).and_then(|body| {
        let action = body["action"].as_str().unwrap_or_default();
        // persetujuan hanya dari halaman web, bukan dari sesi chat
        if !browser && matches!(action, "chat.approve" | "chat.reject") {
            return Err("Persetujuan hanya lewat halaman web.".to_string());
        }
        app.local(action, &body["p"])
    });
    match result {
        Ok(data) => send_json(request, 200, json!({ "data": data })),
        Err(error) => send_json(request, 400, json!({ "error": error })),
    }
}

fn serve(app: &Arc<App>, port: u16, request: Request) {
    // tolak Host asing (DNS rebinding) dan POST lintas situs (header khusus memaksa preflight)
    let host = header(&request, "host").unwrap_or_default();
    if host != format!("127.0.0.1:{port}") && host != format!("localhost:{port}") {
        return send_json(request, 403, json!({ "error": "host ditolak" }));
    }
    let url = request.url().to_string();
    let (path, query) = url.split_once('?').unwrap_or((&url, ""));
    if path == "/who" {
        let nonce = query.split('&').find_map(|kv| kv.strip_prefix("n=")).unwrap_or_default();
        return send_json(request, 200, json!({ "proof": sign(&app.token, "who", nonce) }));
    }
    if *request.method() == Method::Post && url == "/rpc" {
        return serve_rpc(app, request);
    }
    if path == "/config.js" {
        let setup = !crate::backend::config_path().exists();
        return send(request, 200, format!("window.WIRELY = {{ mode: \"local\", chat: true, setup: {setup} }};").into_bytes(), "text/javascript");
    }
    match static_file(path) {
        Some((body, kind)) => send(request, 200, body.to_vec(), kind),
        None => send_json(request, 404, json!({ "error": "tidak ada" })),
    }
}

/// true kalau port ini sekarang milik proses kita; false kalau sudah dipakai.
pub fn start(app: Arc<App>, port: u16) -> bool {
    let Ok(server) = Server::http(("127.0.0.1", port)) else { return false };
    std::thread::spawn(move || {
        for request in server.incoming_requests() {
            let app = app.clone();
            std::thread::spawn(move || serve(&app, port, request));
        }
    });
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_web_files_are_served() {
        for p in ["/", "/app.js", "/domain/format.js", "/styles/tokens.css"] {
            assert!(static_file(p).is_some(), "{p}");
        }
        for p in ["/../Cargo.toml", "/..%2fpackage.json", "/domain/../../package.json", "/%2e%2e/package.json", "/domain/.hidden.js", "//etc/hosts", "/domain"] {
            assert!(static_file(p).is_none(), "{p}");
        }
    }
}
