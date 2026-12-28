# Wirely

**English** · [Bahasa Indonesia](README.id.md)

*Design the home, check the stock, send the quote.*

Inventory, quotations, and smart home floor plans in one program, written in Rust. Use it in the browser, or by chat in Claude Code, Claude Desktop, and Codex.

> The web interface, chat skills, and messages are currently in **Indonesian**.

## Features

| Feature | What you can do |
|---|---|
| Inventory | Check stock, record incoming and outgoing goods, move stock between warehouses, view history, get low-stock warnings |
| Master data | Products, vendors, customers, team members and roles, import from Excel/CSV |
| Quotations | Build a quote from a floor plan (one floor or all), see stock per warehouse, track status (draft, deal, hold, done, cancelled) and payments, print to PDF |
| 2D/3D floor plans | Draw rooms, drag and drop lights, switches and smart devices, then turn the plan into a quote |
| Sketch to plan | Send a photo of a hand drawing to turn it into a floor plan |
| Project board | See how far each project is: task columns, checklists, assignees, and due dates |
| Dashboard | Revenue, net profit, receivables, quotes by status, stock by group |
| Fulfilment | A deal creates a project task; release goods from a chosen warehouse, with transfer or order when stock is short. Quote directly or from a floor plan, and release goods straight from the quote. |
| Tables | Excel-style column filters and Excel export |
| Purchasing | Purchase orders to vendors from chat or web, goods receipt, order data |
| Stock count | Physical count per warehouse, differences, correction |
| Export | Stock, order, stock count, vendor and customer reports to Excel, kept in `Documents/Wirely` |
| Chat in the app | A panel that slides in from the right; a Claude Code session on your computer answers it |
| Follow-up | Email drafts and installation schedules through your own Gmail and Calendar connectors |

Full feature list and version history: [docs/FITUR.md](docs/FITUR.md). From chat you can also ask for daily stock reports, an audit of recording mistakes, best-selling items, and quotes based on a similar past project.

## Requirements

- macOS or Windows
- Claude Code, Claude Desktop, or Codex
- A [Supabase](https://supabase.com) project
- To build: [Rust](https://rustup.rs). Node.js is not needed.

| Platform | State |
|---|---|
| Mac with an Apple chip (M1 or newer) | Built and tested |
| Windows | Built and tested automatically by GitHub Actions; not yet tried on a real PC |
| Intel Mac | Build it on that Mac; not tested |

## Install

Get the code:

```bash
git clone -b dev.0.0.2-rust https://github.com/doubledash-boostlab/voltcraft.git
```

**Mac.** Build, then install:

```bash
bash scripts/publish.sh mac
```
```bash
bin/wirely setup
```

The first command also makes `publish/wirely-mac.zip`. Send that file to another Mac and run `bash pasang.command` inside the unzipped folder; no Rust needed there.

**Windows.** Download `wirely-Windows` from the latest run on the Actions page and run `wirely.exe setup`, or build it yourself:

```bash
cargo build --release --manifest-path rust/Cargo.toml
```
```bash
rust\target\release\wirely.exe setup
```

`setup` copies the program to `~/.wirely/bin`, installs the skills for Claude Code, and registers the tools with Claude Code and Claude Desktop (the old Desktop settings are kept as `.bak`). Quit and reopen Claude afterwards. For Codex (tools only, without the skills):

```bash
codex mcp add wirely -- ~/.wirely/bin/wirely mcp
```

The builds are not signed, so macOS and Windows warn when you open a downloaded copy.

## Easiest way: no terminal

1. Create a free account at [supabase.com](https://supabase.com).
2. Open the Wirely program (Mac: `pasang.command`, Windows: `pasang.cmd`). The browser opens **Initial setup**.
3. Click **Create a token**, copy it from Supabase, and paste it on the page.
4. Choose a database, or create a new one.
5. Enter your name, email, and password, then click **Install**.

The database is created or updated, the owner account is made, open sign-up is turned off, and Wirely is added to Claude and Codex. The token is used once and not saved. It controls your whole Supabase account, so you can delete it in Supabase afterwards. To update the database later: Settings > Database connection.

This setup is tested against a stand-in for Supabase, not yet against a real account.

## Set up Supabase by hand (alternative)

1. Create a project at [supabase.com](https://supabase.com).
2. Paste all of [supabase/setup.sql](supabase/setup.sql) into the SQL Editor and run it.
3. Authentication → Add user (email and password). **Required:** turn off *Allow new users to sign up*, because access rights are matched by email.
4. Make yourself the owner in the SQL Editor: `insert into members(email, name, role) values ('you@example.com', 'Your Name', 'owner');`
5. Run `~/.wirely/bin/wirely connect` and enter the Project URL and anon key (Project Settings → API; never `service_role`), then that email and password.

**Second laptop, same account:** install and connect with the same values. Both laptops see the same data.

Other teammates: add them on the **Team** page and create their Supabase user; they connect with their own account.

Details: [docs/PASANG.md](docs/PASANG.md) (Indonesian).

## Get started

1. Connect to your database (once); you type the password yourself:
   ```bash
   ~/.wirely/bin/wirely connect
   ```
2. Open the web app: double-click the program, or type `buka web wirely` in a new Claude session.
3. On an empty trial database you can click **Muat data contoh** (load sample data) on the Dashboard. Sample prices are made up; do not load it into real data.

Example chat prompts:

```text
cek stok downlight                               (check downlight stock)
masuk 10 pcs DEMO-DL9                            (10 units received)
buatkan quotation 5 downlight untuk Pak Budi     (quote 5 downlights for Budi)
buat denah kamar 3x4 dengan 4 downlight          (3x4 m room with 4 downlights)
ringkasan hari ini                               (today's summary)
progres proyek Rumah Budi                        (project progress)
quotation dari denah Rumah Budi lantai 2         (quote floor 2 of a plan)
order kekurangan untuk Q2601-001                 (order what is missing)
omset dan profit tahun ini                       (revenue and profit this year)
```

## Chat inside the app

Press **Chat** at the bottom right of the web app. The web app does not call Claude itself: a Claude Code session waits for your question and answers it with your own account, so no API key is needed.

- After `setup`: open a Claude Code session and type `jaga chat wirely`.
- Without `setup` (Mac): click **Salin perintah Terminal** in the panel and paste it into a terminal.

The session stops waiting after 20 minutes without a question. The conversation is gone when the program closes.

## Use it together

Every computer and app connected to the same Supabase project sees the same data, whether it is Claude Code, Codex, or the web app.

- **One account per person** (Team page plus a Supabase user), so the log shows who did what.
- **Activity log** shows the account, the time, and the source: web, or chat with the app name.
- **Latest data:** chat always reads live data. In the web app, click **Muat ulang** (Refresh).
- **No silent overwrite:** if someone else revised a quotation first, your older version is rejected. Reload and apply your change again. Purchase order and task drafts keep the last save.
- Keep the plugin on the same version on every computer.

## From your phone (owner only)

The plugin runs on a computer. To chat from the Claude mobile app, connect the **Supabase** connector in claude.ai and run `bin/wirely hp` on your computer and upload the resulting `Documents/Wirely/wirely-hp.zip` (project URL and email are filled in from your settings; the password is not included). On the phone you can view floor plans, create them (also from a photo), and download them as SVG drawings plus an Excel item list; downloads need code execution enabled in claude.ai. That connector has full access to your database, so use it for the owner's account only and check each permission request. Team members should use the web app or the plugin. The 3D view, Excel export, and file import need a computer.

Upgrading from VoltCraft (the old name): remove the old plugin if you still have it, then install as above. Your settings in `~/.voltcraft` are still used.

```bash
claude plugin uninstall voltcraft@voltcraft
```

```bash
claude plugin marketplace remove voltcraft
```

## Update

Get the new code, build again, quit Claude, then run `setup` again (Claude uses the copy in `~/.wirely/bin`). Run [supabase/setup.sql](supabase/setup.sql) again in the SQL Editor; your data is kept.

## Folders

| Folder | Contents |
|---|---|
| `rust/` | The program: web server, Claude tools, login, installer |
| `web/` | The web app, built into the program |
| `skills/` | How Claude handles each task |
| `hp/` | The skill for phones |
| `supabase/` | Database setup |
| `scripts/` | Packaging |

Run the tests with `cargo test` inside `rust/`. They cover the program; the database rules are not tested on this branch.

## Security

Never commit `config.json`, passwords, or the `service_role` key. To customize the app for your organization, fork this repository and install from your fork.
