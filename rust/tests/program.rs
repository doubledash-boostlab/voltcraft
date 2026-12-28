//! Program sungguhan lawan Supabase tiruan: connect, MCP, web, dan chat.
use hmac::{Hmac, Mac};
use serde_json::{json, Value};
use std::io::{BufRead, BufReader, Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, ChildStdout, Command, Stdio};
use std::sync::{Arc, Mutex};

const BIN: &str = env!("CARGO_BIN_EXE_wirely");

/// Menjawab login dan rc(); setiap panggilan rc dicatat.
fn supabase() -> (u16, Arc<Mutex<Vec<Value>>>) {
    let server = tiny_http::Server::http("127.0.0.1:0").unwrap();
    let port = server.server_addr().to_ip().unwrap().port();
    let calls = Arc::new(Mutex::new(Vec::new()));
    let seen = calls.clone();
    std::thread::spawn(move || {
        for mut request in server.incoming_requests() {
            let mut raw = String::new();
            request.as_reader().read_to_string(&mut raw).unwrap();
            let body: Value = serde_json::from_str(&raw).unwrap_or(Value::Null);
            let (code, answer) = if request.url().starts_with("/auth") {
                if body["password"] == "benar" { (200, json!({ "access_token": "t" })) } else { (400, json!({ "msg": "Invalid login" })) }
            } else {
                seen.lock().unwrap().push(body.clone());
                match body["action"].as_str().unwrap_or_default() {
                    "stock.post" => (400, json!({ "message": "stok tidak cukup" })),
                    "items.list" => (200, json!([{ "sku": "A1", "name": "=HYPERLINK(1)", "on_hand": 3, "butuh": [] }])),
                    "design.get" => (200, json!({ "name": "Rumah Uji", "customer": "Bu Uji", "data": { "items": [{ "sku": "D1", "room": "Tamu" }, { "sku": "D1", "room": "Tidur", "floor": 2 }] } })),
                    "quote.save" => (200, body["p"].clone()),
                    _ => (200, json!([])),
                }
            };
            let _ = request.respond(tiny_http::Response::from_string(answer.to_string()).with_status_code(code));
        }
    });
    (port, calls)
}

struct Folder(PathBuf);
impl Folder {
    fn new(name: &str) -> Folder {
        let path = std::env::temp_dir().join(format!("wirely-uji-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&path);
        std::fs::create_dir_all(&path).unwrap();
        Folder(path)
    }
}
impl Drop for Folder {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

fn program(args: &[&str], home: &Path, port: u16) -> Command {
    let mut command = Command::new(BIN);
    command.args(args).env("WIRELY_HOME", home).env("WIRELY_PORT", port.to_string()).env("WIRELY_VAULT", "off").env("WIRELY_CLAUDE", "off")
        .stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());
    command
}

fn connect(home: &Path, supabase: u16, password: &str) -> bool {
    let mut child = program(&["connect"], home, 1).spawn().unwrap();
    child.stdin.take().unwrap().write_all(format!("http://127.0.0.1:{supabase}\nanon\na@b.co\n{password}\n").as_bytes()).unwrap();
    child.wait_with_output().unwrap().status.success()
}

struct Mcp {
    child: Child,
    input: ChildStdin,
    output: BufReader<ChildStdout>,
    id: u64,
}
impl Mcp {
    fn start(home: &Path, port: u16) -> Mcp {
        let mut child = program(&["mcp"], home, port).spawn().unwrap();
        let (input, output) = (child.stdin.take().unwrap(), BufReader::new(child.stdout.take().unwrap()));
        Mcp { child, input, output, id: 0 }
    }
    fn send(&mut self, method: &str, params: Value) -> Value {
        self.id += 1;
        writeln!(self.input, "{}", json!({ "jsonrpc": "2.0", "id": self.id, "method": method, "params": params })).unwrap();
        let mut line = String::new();
        self.output.read_line(&mut line).unwrap();
        serde_json::from_str::<Value>(&line).unwrap()["result"].clone()
    }
    fn tool(&mut self, name: &str, args: Value) -> Result<Value, String> {
        let result = self.send("tools/call", json!({ "name": name, "arguments": args }));
        let text = result["content"][0]["text"].as_str().unwrap().to_string();
        if result["isError"] == true { Err(text) } else { Ok(serde_json::from_str(&text).unwrap()) }
    }
}
impl Drop for Mcp {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

fn free_port() -> u16 {
    std::net::TcpListener::bind("127.0.0.1:0").unwrap().local_addr().unwrap().port()
}

/// Permintaan HTTP mentah: tes butuh memalsukan Host dan mengirim alamat apa adanya (../).
fn raw(port: u16, request: &str) -> (u16, String) {
    let mut stream = std::net::TcpStream::connect(("127.0.0.1", port)).unwrap();
    stream.write_all(request.as_bytes()).unwrap();
    let mut answer = Vec::new();
    stream.read_to_end(&mut answer).unwrap();
    let text = String::from_utf8_lossy(&answer).into_owned();
    (text.split(' ').nth(1).unwrap().parse().unwrap(), text)
}

fn get(port: u16, path: &str, host: &str) -> (u16, String) {
    raw(port, &format!("GET {path} HTTP/1.1\r\nHost: {host}\r\nConnection: close\r\n\r\n"))
}

fn sign(token: &str, purpose: &str, data: &str) -> String {
    let mut mac = Hmac::<sha2::Sha256>::new_from_slice(token.as_bytes()).unwrap();
    mac.update(format!("{purpose}:{data}").as_bytes());
    mac.finalize().into_bytes().iter().map(|b| format!("{b:02x}")).collect()
}

#[test]
fn config_is_saved_only_after_login_works() {
    let (server, _) = supabase();
    let home = Folder::new("connect");
    let config = home.0.join("config.json");
    assert!(!connect(&home.0, server, "salah"));
    assert!(!config.exists());
    assert!(connect(&home.0, server, "benar"));
    let saved: Value = serde_json::from_str(&std::fs::read_to_string(&config).unwrap()).unwrap();
    assert_eq!(saved, json!({ "url": format!("http://127.0.0.1:{server}"), "anon_key": "anon", "email": "a@b.co", "password": "benar" }));
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        assert_eq!(std::fs::metadata(&config).unwrap().permissions().mode() & 0o777, 0o600);
    }
}

#[test]
fn mcp_web_and_chat() {
    let (server, calls) = supabase();
    let home = Folder::new("mcp");
    assert!(connect(&home.0, server, "benar"));
    let port = free_port();
    let mut a = Mcp::start(&home.0, port);
    a.send("initialize", json!({ "protocolVersion": "2025-06-18", "clientInfo": { "name": "claude-code" } }));
    let tools = a.send("tools/list", json!({}))["tools"].as_array().unwrap().clone();
    assert_eq!(tools.len(), 32);

    // setiap panggilan menyebut aplikasi yang mengubah; pesan database diteruskan apa adanya
    assert!(a.tool("catat_stok", json!({ "type": "keluar", "sku": "A1", "qty": 9 })).unwrap_err().contains("tidak cukup"));
    assert_eq!(calls.lock().unwrap().last().unwrap()["p"]["_via"], "chat (claude-code)");

    // export: teks tetap teks, tidak menimpa, hanya di lokasi yang diizinkan
    let out = home.0.join("s.xlsx");
    assert_eq!(a.tool("export_excel", json!({ "report": "stok", "out": out })).unwrap()["baris"], 1);
    assert!(a.tool("export_excel", json!({ "report": "stok", "out": out })).unwrap_err().contains("sudah ada"));
    assert!(String::from_utf8_lossy(&std::fs::read(&out).unwrap()).contains("<t xml:space=\"preserve\">=HYPERLINK(1)</t>"));
    assert!(a.tool("import_barang", json!({ "file": home.0.join("web-token") })).unwrap_err().contains("harus .json"));
    assert!(a.tool("import_barang", json!({ "file": "/hosts.json" })).unwrap_err().contains("tidak diizinkan"));

    // quotation dari denah: baris per lantai, proyek dan customer ikut denah
    let quote = a.tool("simpan_quotation", json!({ "design_id": 1, "floor": 2 })).unwrap();
    assert_eq!(quote["lines"], json!([{ "sku": "D1", "room": "Lantai 2 - Tidur", "qty": 1 }]));
    assert_eq!((&quote["project"], &quote["customer"]), (&json!("Rumah Uji"), &json!("Bu Uji")));

    // web
    let url = a.tool("buka_web", json!({})).unwrap()["url"].as_str().unwrap().to_string();
    let token = url.split("?k=").nth(1).unwrap().to_string();
    let host = format!("127.0.0.1:{port}");
    let body = r#"{"action":"me","p":{}}"#;
    let post = |headers: &str, body: &str| raw(port, &format!("POST /rpc HTTP/1.1\r\nHost: {host}\r\nConnection: close\r\nContent-Length: {}\r\n{headers}\r\n{body}", body.len())).0;
    assert_eq!(post(&format!("x-wirely: 1\r\nx-wirely-token: {token}\r\n"), body), 200);
    assert_eq!(post("x-wirely: 1\r\n", body), 403, "tanpa token");
    assert_eq!(post("x-wirely: 1\r\nx-wirely-token: salah\r\n", body), 403);
    assert_eq!(post(&format!("x-wirely-token: {token}\r\n"), body), 403, "tanpa header khusus (lintas situs)");
    let ts = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_millis().to_string();
    let signed = format!("x-wirely: 1\r\nx-wirely-time: {ts}\r\nx-wirely-sign: {}\r\n", sign(&token, "rpc", &format!("{ts}{body}")));
    assert_eq!(post(&signed, body), 200);
    let who = format!("x-wirely: 1\r\nx-wirely-time: {ts}\r\nx-wirely-sign: {}\r\n", sign(&token, "who", &format!("{ts}{body}")));
    assert_eq!(post(&who, body), 403, "jawaban /who tidak bisa dipakai");
    for p in ["/", "/app.js", "/domain/format.js", "/components/chat-panel.js", "/styles/tokens.css"] {
        assert_eq!(get(port, p, &host).0, 200, "{p}");
    }
    for p in ["/../rust/Cargo.toml", "/..%2fCargo.toml", "/%2e%2e/Cargo.toml", "/domain/.hidden.js", "//etc/hosts", "/domain"] {
        assert_eq!(get(port, p, &host).0, 404, "{p}");
    }
    assert_eq!(get(port, "/", "jahat.example").0, 403, "Host asing ditolak");
    let page = get(port, "/", &host).1.to_lowercase();
    for header in ["script-src 'self';", "frame-ancestors 'none'", "x-content-type-options: nosniff", "referrer-policy: no-referrer"] {
        assert!(page.contains(header), "{header}");
    }

    // chat: pertanyaan dari web, dijawab sesi MCP; sesi kedua meneruskan ke pemilik port
    let web = |action: &str, p: Value| -> Value {
        ureq::post(&format!("http://{host}/rpc")).set("x-wirely", "1").set("x-wirely-token", &token)
            .send_json(json!({ "action": action, "p": p })).unwrap().into_json::<Value>().unwrap()["data"].clone()
    };
    let mut b = Mcp::start(&home.0, port);
    for session in [&mut a, &mut b] {
        web("chat.ask", json!({ "text": "stok A1?" }));
        let question = session.tool("tunggu_chat", json!({})).unwrap()["question"].clone();
        assert_eq!(question["text"], "stok A1?");
        session.tool("jawab_chat", json!({ "id": question["id"], "text": "ada 3" })).unwrap();
        let chat = web("chat.list", json!({}));
        let last = chat["messages"].as_array().unwrap().last().unwrap().clone();
        assert_eq!((&last["role"], &last["text"], &chat["online"]), (&json!("claude"), &json!("ada 3"), &json!(true)));
    }
}

#[test]
fn web_version_and_skills_match_the_program() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("..");
    let version = std::fs::read_to_string(root.join("web/version.js")).unwrap();
    assert!(version.contains(&format!("'{}'", env!("CARGO_PKG_VERSION"))), "web/version.js beda dengan Cargo.toml");
    for manifest in [".claude-plugin/plugin.json", ".codex-plugin/plugin.json"] {
        let data: Value = serde_json::from_str(&std::fs::read_to_string(root.join(manifest)).unwrap()).unwrap();
        assert_eq!(data["version"], env!("CARGO_PKG_VERSION"), "{manifest}");
    }
    let skills: String = std::fs::read_dir(root.join("skills")).unwrap().flatten()
        .filter_map(|d| std::fs::read_to_string(d.path().join("SKILL.md")).ok()).collect();
    let tools: Vec<Value> = serde_json::from_str(include_str!("../tools.json")).unwrap();
    let missing: Vec<&str> = tools.iter().filter_map(|t| t["name"].as_str()).filter(|n| !skills.contains(&format!("`{n}`"))).collect();
    assert!(missing.is_empty(), "tool belum ada di skill: {missing:?}");
}

/// Supabase tiruan untuk Pengaturan Awal: Management API dan project dalam satu server.
/// `reject` = Supabase menolak membuat akun (422) dan password tidak cocok.
fn management(reject: bool) -> (u16, Arc<Mutex<Vec<(String, Value)>>>) {
    let server = tiny_http::Server::http("127.0.0.1:0").unwrap();
    let port = server.server_addr().to_ip().unwrap().port();
    let calls = Arc::new(Mutex::new(Vec::new()));
    let seen = calls.clone();
    std::thread::spawn(move || {
        for mut request in server.incoming_requests() {
            let mut raw = String::new();
            request.as_reader().read_to_string(&mut raw).unwrap();
            let body: Value = serde_json::from_str(&raw).unwrap_or(Value::Null);
            let url = request.url().to_string();
            seen.lock().unwrap().push((format!("{} {url}", request.method()), body));
            let answer = match url.split('?').next().unwrap() {
                "/v1/projects" => json!([{ "ref": "abc123", "name": "wirely", "status": "ACTIVE_HEALTHY" }]),
                "/v1/organizations" => json!([{ "slug": "org1", "name": "Toko" }]),
                "/v1/projects/abc123/api-keys" => json!([{ "name": "anon", "api_key": "publik" }, { "name": "service_role", "api_key": "rahasia-admin" }]),
                "/auth/v1/token" => json!({ "access_token": "t" }),
                _ => json!({}),
            };
            let code = match url.split('?').next().unwrap() {
                "/auth/v1/admin/users" if reject => 422,
                "/auth/v1/token" if reject => 400,
                _ => 200,
            };
            let _ = request.respond(tiny_http::Response::from_string(answer.to_string()).with_status_code(code));
        }
    });
    (port, calls)
}

#[test]
fn setup_from_the_web_prepares_connects_and_installs() {
    let (server, calls) = management(false);
    let home = Folder::new("pasang");
    let port = free_port();
    let base = format!("http://127.0.0.1:{server}");
    // HOME tiruan dan PATH kosong: tes tidak boleh menyentuh Claude atau Codex sungguhan
    let mut child = program(&["web"], &home.0.join("data"), port).env("HOME", &home.0).env("USERPROFILE", &home.0)
        .env("APPDATA", &home.0).env("PATH", "").env("WIRELY_API", &base).env("WIRELY_PROJECT_URL", &base).spawn().unwrap();
    let mut line = String::new();
    BufReader::new(child.stdout.take().unwrap()).read_line(&mut line).unwrap();
    let token = line.trim().split("?k=").nth(1).unwrap().to_string();
    let host = format!("127.0.0.1:{port}");
    assert!(get(port, "/config.js", &host).1.contains("setup: true"));

    let web = |action: &str, p: Value| -> Result<Value, String> {
        let answer = ureq::post(&format!("http://{host}/rpc")).set("x-wirely", "1").set("x-wirely-token", &token).send_json(json!({ "action": action, "p": p }));
        match answer {
            Ok(r) => Ok(r.into_json::<Value>().unwrap()["data"].clone()),
            Err(ureq::Error::Status(_, r)) => Err(r.into_json::<Value>().unwrap()["error"].as_str().unwrap().to_string()),
            Err(e) => panic!("{e}"),
        }
    };
    let pat = "sbp_uji";
    assert_eq!(web("pasang.projects", json!({ "token": pat })).unwrap()["projects"][0]["ready"], true);
    let form = json!({ "token": pat, "ref": "abc123", "name": "Pemilik", "email": "A@b.co", "password": "rahasia-123" });
    let mut bad = form.clone();
    bad["ref"] = json!("../x");
    assert!(web("pasang.run", bad).unwrap_err().contains("tidak dikenali"));
    web("pasang.run", form).unwrap();

    let log = calls.lock().unwrap().clone();
    let sent = |start: &str| log.iter().filter(|c| c.0.starts_with(start)).map(|c| c.1.clone()).collect::<Vec<_>>();
    let queries = sent("POST /v1/projects/abc123/database/query");
    assert!(queries[0]["query"].as_str().unwrap().contains("rc_migrations"), "setup.sql dijalankan utuh");
    assert!(log.iter().position(|c| c.0.starts_with("PATCH")) < log.iter().position(|c| c.0.contains("database/query")), "pendaftaran dimatikan lebih dulu");
    assert_eq!(queries[1]["parameters"], json!(["a@b.co", "Pemilik"]));
    assert_eq!(sent("PATCH /v1/projects/abc123/config/auth"), [json!({ "disable_signup": true })]);
    assert_eq!(sent("POST /auth/v1/admin/users")[0]["email"], "a@b.co");

    let saved = std::fs::read_to_string(home.0.join("data/config.json")).unwrap();
    assert!(saved.contains("\"publik\""));
    for secret in [pat, "rahasia-admin"] {
        assert!(!saved.contains(secret), "{secret} tidak boleh tersimpan");
    }
    assert!(home.0.join(".claude/skills/wirely-stok/SKILL.md").exists());
    assert!(get(port, "/config.js", &host).1.contains("setup: false"));
    let _ = child.kill();
    let _ = child.wait();
}

#[test]
fn owner_is_not_granted_when_the_password_is_not_proven() {
    let (server, calls) = management(true);
    let home = Folder::new("pasang-tolak");
    let port = free_port();
    let base = format!("http://127.0.0.1:{server}");
    let mut child = program(&["web"], &home.0.join("data"), port).env("HOME", &home.0).env("USERPROFILE", &home.0)
        .env("APPDATA", &home.0).env("PATH", "").env("WIRELY_API", &base).env("WIRELY_PROJECT_URL", &base).spawn().unwrap();
    let mut line = String::new();
    BufReader::new(child.stdout.take().unwrap()).read_line(&mut line).unwrap();
    let token = line.trim().split("?k=").nth(1).unwrap().to_string();
    let answer = ureq::post(&format!("http://127.0.0.1:{port}/rpc")).set("x-wirely", "1").set("x-wirely-token", &token)
        .send_json(json!({ "action": "pasang.run", "p": { "token": "sbp_uji", "ref": "abc123", "name": "X", "email": "a@b.co", "password": "rahasia-123" } }));
    assert!(matches!(answer, Err(ureq::Error::Status(400, _))));
    assert!(!calls.lock().unwrap().iter().any(|c| c.1["query"].as_str().is_some_and(|q| q.starts_with("insert into members"))));
    assert!(!home.0.join("data/config.json").exists());
    let _ = child.kill();
    let _ = child.wait();
}

#[cfg(unix)]
#[test]
fn opening_the_chat_starts_a_guard_limited_to_wirely_tools() {
    use std::os::unix::fs::PermissionsExt;
    let home = Folder::new("penjaga");
    let port = free_port();
    let fake = home.0.join("claude");
    std::fs::write(&fake, format!("#!/bin/sh\nfor a in \"$@\"; do printf '%s\\n' \"$a\"; done > '{}'\nexec sleep 5\n", home.0.join("argumen").display())).unwrap();
    std::fs::set_permissions(&fake, std::fs::Permissions::from_mode(0o700)).unwrap();
    let mut child = program(&["web"], &home.0.join("data"), port).env("WIRELY_CLAUDE", &fake).spawn().unwrap();
    let mut line = String::new();
    BufReader::new(child.stdout.take().unwrap()).read_line(&mut line).unwrap();
    let token = line.trim().split("?k=").nth(1).unwrap().to_string();
    let web = |action: &str| ureq::post(&format!("http://127.0.0.1:{port}/rpc")).set("x-wirely", "1").set("x-wirely-token", &token)
        .send_json(json!({ "action": action, "p": {} })).unwrap().into_json::<Value>().unwrap()["data"].clone();
    assert_eq!(web("chat.list")["connecting"], false, "melihat daftar tidak menyalakan apa pun");
    assert_eq!(web("chat.connect")["connecting"], true);
    std::thread::sleep(std::time::Duration::from_millis(500));
    let args = std::fs::read_to_string(home.0.join("argumen")).unwrap();
    for wanted in ["--strict-mcp-config", "--tools\n\n--allowedTools\nmcp__wirely\n--setting-sources\n\n", "WIRELY_GUARD"] {
        assert!(args.contains(wanted), "{wanted}");
    }
    let _ = child.kill();
    let _ = child.wait();
}

#[test]
fn the_automatic_chat_cannot_change_data_without_approval() {
    let (server, calls) = supabase();
    let home = Folder::new("setuju");
    assert!(connect(&home.0, server, "benar"));
    calls.lock().unwrap().clear(); // pemeriksaan saat connect tidak dihitung
    let port = free_port();
    let mut web = program(&["web"], &home.0, port).spawn().unwrap();
    let mut line = String::new();
    BufReader::new(web.stdout.take().unwrap()).read_line(&mut line).unwrap();
    let token = line.trim().split("?k=").nth(1).unwrap().to_string();
    let rpc = |action: &str, p: Value| -> Value {
        ureq::post(&format!("http://127.0.0.1:{port}/rpc")).set("x-wirely", "1").set("x-wirely-token", &token)
            .send_json(json!({ "action": action, "p": p })).unwrap().into_json::<Value>().unwrap()["data"].clone()
    };
    let mut child = program(&["mcp"], &home.0, port).env("WIRELY_GUARD", "1").spawn().unwrap();
    let (input, output) = (child.stdin.take().unwrap(), BufReader::new(child.stdout.take().unwrap()));
    let mut guard = Mcp { child, input, output, id: 0 };

    let answer = guard.tool("catat_stok", json!({ "type": "keluar", "sku": "A1", "qty": 1 })).unwrap();
    assert_eq!(answer["dijalankan"], false);
    assert!(calls.lock().unwrap().is_empty(), "database belum disentuh");
    assert!(guard.tool("export_excel", json!({ "report": "stok" })).unwrap_err().contains("tidak bisa"));

    assert!(guard.tool("catat_stok", json!({ "sku": "A1", "x\nqty: 1": 1 })).unwrap_err().contains("tidak dikenal"));
    // quotation dari denah sudah berisi barisnya di kartu, sebelum disetujui
    guard.tool("simpan_quotation", json!({ "design_id": 1, "floor": 2 })).unwrap();
    let shown = rpc("chat.list", json!({}))["messages"][1]["text"].as_str().unwrap().to_string();
    assert!(shown.contains("\"sku\":\"D1\"") && shown.contains("customer: \"Bu Uji\""), "{shown}");
    assert!(!calls.lock().unwrap().iter().any(|c| c["action"] == "quote.save"));
    calls.lock().unwrap().clear();

    // sesi chat tidak bisa menyetujui sendiri
    let body = r#"{"action":"chat.approve","p":{"id":1}}"#;
    let ts = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_millis().to_string();
    let request = format!("POST /rpc HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nConnection: close\r\nContent-Length: {}\r\nx-wirely: 1\r\nx-wirely-time: {ts}\r\nx-wirely-sign: {}\r\n\r\n{body}", body.len(), sign(&token, "rpc", &format!("{ts}{body}")));
    assert_eq!(raw(port, &request).0, 400);

    let id = rpc("chat.list", json!({}))["messages"][0]["id"].clone();
    rpc("chat.approve", json!({ "id": id }));
    assert_eq!(calls.lock().unwrap()[0]["action"], "stock.post");
    assert!(rpc("chat.list", json!({}))["messages"][0]["status"].as_str().unwrap().contains("tidak cukup"), "hasil dari database terlihat");
    let _ = web.kill();
    let _ = web.wait();
}
