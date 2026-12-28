<p align="center"><img src="web/icon.svg" alt="Wirely logo" width="120"></p>
<h1 align="center">Wirely</h1>
<p align="center"><em>Design the home, check the stock, send the quote.</em></p>
<p align="center"><b>English</b> · <a href="README.id.md">Bahasa Indonesia</a></p>

Inventory, quotations, and smart home floor plans in one program, written in Rust. Use it in the browser, or by chat in Claude Code, Claude Desktop, and Codex. Your data lives in your own Supabase project.

> The web interface can be switched to English. Chat skills and program messages are in **Indonesian**.

**Contents:** [Features](#features) · [Install](#install) · [Using it](#using-it) · [Update](#update) · [Folder structure](#folder-structure) · [Security](#security)

## Features

| Area | What you can do |
|---|---|
| Inventory | Stock per warehouse, goods in and out, transfers, history, low-stock warnings |
| Master data | Products, vendors, customers, team and roles, import from Excel/CSV |
| Quotations | Directly or from a floor plan, warehouse stock, status (draft, deal, hold, done, cancelled), payments, print to PDF, release goods |
| Floor plans | 2D and 3D, drag and drop lights, switches and smart devices; turn a sketch photo into a plan |
| Projects | Task board with checklists, assignees, and due dates |
| Purchasing and counting | Purchase orders, goods receipt, stock count and correction |
| Reports | Dashboard (revenue, profit, receivables, stock), Excel export, activity log |
| Chat in the app | A side panel that answers through your Claude Code session; type or speak (Indonesian or English) |
| Getting started | Setup page in the browser and a menu tutorial on first open |
| Follow-up | Email drafts and schedules through your own Gmail and Calendar connectors |

Full list and version history: [docs/FITUR.md](docs/FITUR.md) · [CHANGELOG.md](CHANGELOG.md)

## Install

### What you need

- macOS or Windows
- A free [Supabase](https://supabase.com) account
- Claude Code, Claude Desktop, or Codex (optional if you only use the web)

| Platform | State |
|---|---|
| Mac with an Apple chip (M1 or newer) | Built and tested |
| Windows | Built and tested automatically by GitHub Actions; not yet tried on a real PC |
| Intel Mac | Build it on that Mac; not tested |

### Get the program

There is no public download page yet. Someone builds it once and shares the file:

```bash
git clone -b dev.0.0.2-rust https://github.com/doubledash-boostlab/voltcraft.git
```

- **Mac:** run `bash scripts/publish.sh mac` (needs [Rust](https://rustup.rs)). Share `publish/wirely-mac.zip`.
- **Windows:** download `wirely-Windows` from the latest run on the Actions page, or build with `cargo build --release --manifest-path rust/Cargo.toml`.

Node.js is not needed. The builds are not signed, so macOS and Windows show a warning the first time.

### Set up (no terminal)

1. Open the program. Mac: double-click `pasang.command` (if blocked: System Settings → Privacy & Security → Open Anyway). Windows: double-click `pasang.cmd` (More info → Run anyway).
2. The browser opens **Initial setup**.
3. Create a Supabase access token with the link on that page, and paste it.
4. Choose a database, or create a new one.
5. Enter your name, email, and password, then click **Install**.
6. Quit and reopen Claude, then type `cek stok` (check stock).

This creates or updates the database, makes the owner account, turns off open sign-up, and adds Wirely to Claude and Codex. The token is used once and not saved; it controls your whole Supabase account, so delete it in Supabase afterwards. The setup page is tested against a stand-in for Supabase, not yet against a real account.

<details>
<summary><b>Set up by hand instead (no token)</b></summary>

1. Create a project at supabase.com.
2. Paste all of [supabase/setup.sql](supabase/setup.sql) into the SQL Editor and run it.
3. Authentication → Add user. **Required:** turn off *Allow new users to sign up*, because access rights are matched by email.
4. Make yourself the owner: `insert into members(email, name, role) values ('you@example.com', 'Your Name', 'owner');`
5. Run `bin/wirely setup`, then `bin/wirely connect` with the Project URL and anon key (never `service_role`).

For Codex only: `codex mcp add wirely -- ~/.wirely/bin/wirely mcp`
</details>

Step-by-step guide (Indonesian): [docs/PASANG.md](docs/PASANG.md).

## Using it

**Web:** open the program, or ask Claude `buka web wirely`.

**Chat in Claude or Codex:**

```text
cek stok downlight                               (check downlight stock)
masuk 10 pcs DEMO-DL9                            (10 units received)
buatkan quotation 5 downlight untuk Pak Budi     (quote 5 downlights for Budi)
buat denah kamar 3x4 dengan 4 downlight          (3x4 m room with 4 downlights)
progres proyek Rumah Budi                        (project progress)
omset dan profit tahun ini                       (revenue and profit this year)
```

**Analysis, Excel and help:** the Analisa page runs ten one-click checks and sales suggestions; every table exports to Excel or CSV; the Bantuan page shows where to start. New skills: audit, reporting, presentasi, penjualan, bantuan.

**Chat inside the web app:** tap the Wirely tab on the right edge. Wirely starts your Claude Code in the background (Sonnet, with only the Wirely tools: no terminal or file access) and the dot turns green. It answers with your own account and counts against your usage; no API key. Any change to data waits for you to press **Approve**, and this chat cannot read or create files. The microphone button turns speech into text using your browser's speech service (Chrome sends audio to Google); check the text, then send. The session stops waiting after 20 minutes without a question.

**Several computers and people:** everyone connected to the same Supabase project sees the same data. Give each person their own account (Team page plus a Supabase user) so the activity log shows who did what. Keep the same version everywhere.

**From a phone (owner only):** connect the Supabase connector in claude.ai, run `bin/wirely hp`, and upload `Documents/Wirely/wirely-hp.zip` as a skill. That connector has full access to your database, so use it only for the owner.

## Update

Get the new code, build again, quit Claude, and run `bin/wirely setup`. For the database, open **Settings → Database connection** (or run `setup.sql` again). Your data is kept.

## Folder structure

```text
voltcraft/
├── rust/              the program (one binary)
│   ├── src/           web server, Claude tools, setup page logic, login, Excel
│   ├── tests/         tests against a stand-in Supabase
│   └── tools.json     the 32 chat tools
├── web/               web app, built into the program
│   ├── pages/         one file per page
│   ├── components/    table, form, menu, chat, tutorial
│   ├── domain/        calculations and rules (no screen code)
│   ├── editor/        2D and 3D floor plan
│   ├── core/          server calls, theme
│   └── styles/        CSS
├── skills/            17 instructions that tell Claude how to do each task
├── supabase/
│   ├── migrations/    database changes, in order
│   └── setup.sql      all of them in one file, safe to run again
├── hp/                skill for phones
├── scripts/           build and packaging
├── docs/              install guide and feature history
└── .claude-plugin/, .codex-plugin/    plugin manifests
```

For developers: run `cargo test` inside `rust/`. After changing a migration, rebuild `setup.sql` with `WRITE_SQL=1 cargo test setup_sql`. The tests cover the program; database rules are not tested on this branch.

## Security

- Never commit `config.json`, passwords, tokens, or the `service_role` key.
- The web app listens only on your own computer and needs the link given by the program.
- To customize Wirely for your organization, fork this repository.

Upgrading from VoltCraft (the old name): remove the old plugin if you still have it, then install as above. Settings in `~/.voltcraft` are still used.
