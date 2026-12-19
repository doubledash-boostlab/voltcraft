# VoltCraft

**English** · [Bahasa Indonesia](README.id.md)

*Design the home, check the stock, send the quote.*

Inventory, quotations, and smart home floor plans in one plugin for Claude Code and Codex. Use it by chat or in the browser.

> The web interface, chat skills, and messages are currently in **Indonesian**.

## Features

| Feature | What you can do |
|---|---|
| Inventory | Check stock, record incoming and outgoing goods, move stock between warehouses, view history, get low-stock warnings |
| Master data | Products, vendors, customers, team members and roles, import from Excel/CSV |
| Quotations | Check products and accessories, create and revise quotes, track status and payments, print to PDF |
| 2D/3D floor plans | Draw rooms, drag and drop lights, switches and smart devices, then turn the plan into a quote |
| Sketch to plan | Send a photo of a hand drawing to turn it into a floor plan |
| Project board | See how far each project is: task columns, checklists, assignees, and due dates |
| Dashboard | Stock, sales, and receivables at a glance |
| Purchasing | Purchase orders to vendors from chat or web, goods receipt, order data |
| Stock count | Physical count per warehouse, differences, correction |
| Export | Stock, order, stock count, vendor and customer reports to Excel, kept in `Documents/VoltCraft` |
| Follow-up | Email drafts and installation schedules through your own Gmail and Calendar connectors |

## Requirements

- [Node.js](https://nodejs.org) 20 or newer
- Claude Code or Codex
- A [Supabase](https://supabase.com) account, only for team use

## Install

### Claude Code

```bash
claude plugin marketplace add doubledash-boostlab/voltcraft
```
```bash
claude plugin install voltcraft@voltcraft
```

### Codex

```bash
codex plugin marketplace add doubledash-boostlab/voltcraft
```
```bash
codex plugin add voltcraft@voltcraft
```

## Set up Supabase first (once)

The plugin works without this step, but data then stays on your computer only.

1. Create a project at [supabase.com](https://supabase.com).
2. Authentication → Add user (email and password). **Required:** turn off *Allow new users to sign up*, because access rights are matched by email.
3. In chat, type `sambungkan voltcraft ke supabase` (connect VoltCraft to Supabase), then run the command it gives you in a terminal. It asks for:
   - Project URL and anon key (Project Settings → API; never `service_role`)
   - that user's email and password
   - the connection string from **Connect** → **Session pooler**, then the database password
   - the SSL certificate file (Database Settings → SSL → Download); drag it into the terminal
4. Start a new session.

Done. Tables are created and updated automatically, no SQL Editor needed.

**Second laptop, same account:** install the plugin and run step 3 with the same URL, key, email and password, leaving the connection string empty. Both laptops see the same data. Claude Code and Codex on one laptop only need to be connected once.

Other teammates: add them on the **Team** page, create their Supabase user, then they run step 3 with their own account and no connection string. The connection string grants full database access, so it is for the project owner only.

Details: [docs/PASANG.md](docs/PASANG.md).

## Get started

1. Open a new session.
2. Type `buka web voltcraft` ("open the VoltCraft web app"). The first run needs internet and about a minute.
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
```

## Update

### Claude Code

```bash
claude plugin marketplace update voltcraft
```
```bash
claude plugin update voltcraft@voltcraft
```

### Codex

```bash
codex plugin marketplace upgrade voltcraft
```
```bash
codex plugin add voltcraft@voltcraft
```

Supabase with `db_url` updates automatically. Without `db_url`, run [supabase/setup.sql](supabase/setup.sql) again in the SQL Editor; your data is kept.

## Security

Never commit `config.json`, passwords, or the `service_role` key. To customize the app for your organization, fork this repository and install from your fork.
