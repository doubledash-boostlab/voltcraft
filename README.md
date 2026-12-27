# Wirely

**English** · [Bahasa Indonesia](README.id.md)

*Design the home, check the stock, send the quote.*

Inventory, quotations, and smart home floor plans in one plugin for Claude Code and Codex. Use it by chat or in the browser.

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
| Follow-up | Email drafts and installation schedules through your own Gmail and Calendar connectors |

Full feature list and version history: [docs/FITUR.md](docs/FITUR.md). From chat you can also ask for daily stock reports, an audit of recording mistakes, best-selling items, and quotes based on a similar past project.

## Requirements

- macOS or Windows
- Claude Code, Claude Desktop, or Codex
- A [Supabase](https://supabase.com) project
- To build from source: [Rust](https://rustup.rs) (Docker too, only to build the Windows program on a Mac)

## Install

Wirely is a single program. The web app, the Claude tools and the skills are inside it.

```bash
bash scripts/publish.sh mac
```
```bash
bin/wirely setup
```

`setup` copies the program to `~/.wirely/bin`, installs the skills and registers it with Claude Code and Claude Desktop (the old Desktop settings are kept as `.bak`). Quit and reopen Claude afterwards. For Codex:

```bash
codex mcp add wirely -- ~/.wirely/bin/wirely mcp
```

Then connect to your database; you type the password yourself in the terminal:

```bash
~/.wirely/bin/wirely connect
```

The builds are not signed, so macOS and Windows warn when you open a downloaded copy.

**Chat inside the app:** press the **Chat** button at the bottom right of the web app and type `jaga chat wirely` in a Claude Code session. That session answers, using your own Claude account (no API key).

## Set up Supabase first (once)

1. Create a project at [supabase.com](https://supabase.com).
2. Paste all of [supabase/setup.sql](supabase/setup.sql) into the SQL Editor and run it.
3. Authentication → Add user (email and password). **Required:** turn off *Allow new users to sign up*, because access rights are matched by email.
4. Make yourself the owner in the SQL Editor: `insert into members(email, name, role) values ('you@example.com', 'Your Name', 'owner');`
5. Run `~/.wirely/bin/wirely connect` and enter the Project URL and anon key (Project Settings → API; never `service_role`), then that email and password.

**Second laptop, same account:** install and connect with the same values. Both laptops see the same data.

Other teammates: add them on the **Team** page and create their Supabase user; they connect with their own account.

Details: [docs/PASANG.md](docs/PASANG.md) (Indonesian).

## Get started

1. Open a new session.
2. Type `buka web wirely` ("open the Wirely web app").
3. Open the full link you are given.
4. On the Dashboard, click **Muat data contoh** (load sample data). Sample prices are made up.

Example chat prompts:

```text
cek stok downlight                               (check downlight stock)
masuk 10 pcs DEMO-DL9                            (10 units received)
buatkan quotation 5 downlight untuk Pak Budi     (quote 5 downlights for Budi)
buat denah kamar 3x4 dengan 4 downlight          (3x4 m room with 4 downlights)
ringkasan hari ini                               (today's summary)
progres proyek Rumah Budi                        (project progress)
quotation dari denah Rumah Budi lantai 2         (quote floor 2 of a plan)
stok proyek Q2601-001 cukup tidak?               (is stock enough for a project?)
order kekurangan untuk Q2601-001                 (order what is missing)
omset dan profit tahun ini                       (revenue and profit this year)
```

## Use it together

Every computer and app connected to the same Supabase project sees the same data, whether it is Claude Code, Codex, or the web app.

- **One account per person** (Team page plus a Supabase user), so the log shows who did what.
- **Activity log** shows the account, the time, and the source: web, or chat with the app name.
- **Latest data:** chat always reads live data. In the web app, click **Muat ulang** (Refresh).
- **No silent overwrite:** if someone else revised a quotation first, your older version is rejected. Reload and apply your change again. Purchase order and task drafts keep the last save.
- Keep the plugin on the same version on every computer.

## From your phone (owner only)

The plugin runs on a computer. To chat from the Claude mobile app, connect the **Supabase** connector in claude.ai and run `bin/wirely hp` on your computer and upload the resulting `Documents/Wirely/wirely-hp.zip` (project URL and email are filled in from your settings; the password is not included). On the phone you can view floor plans, create them (also from a photo), and download them as SVG drawings plus an Excel item list; downloads need code execution enabled in claude.ai. That connector has full access to your database, so use it for the owner's account only and check each permission request. Team members should use the web app or the plugin. The 3D view, Excel export, and file import need a computer.

Upgrading from VoltCraft (the old name): remove the old plugin once, then install as above. Your settings in `~/.voltcraft` are still used.

```bash
claude plugin uninstall voltcraft@voltcraft
```

```bash
claude plugin marketplace remove voltcraft
```

## Update

Get the new code, run `bash scripts/publish.sh mac`, quit Claude, then `bin/wirely setup`. Run [supabase/setup.sql](supabase/setup.sql) again in the SQL Editor; your data is kept.

## Security

Never commit `config.json`, passwords, or the `service_role` key. To customize the app for your organization, fork this repository and install from your fork.
