# Wirely

[Bahasa Indonesia](README.md) · **English**

*Design the home, check the stock, send the quote.*

Inventory, quotations, and smart home floor plans in one plugin for Claude Code and Codex. Use it by chat or in the browser.

> Wirely is **Indonesian** first. The web app is also available in **English** (**Pengaturan → Bahasa / Language**, i.e. Settings → Language); chat skills and example prompts are written in Indonesian. The web theme can be light, dark, or follow your system (**Pengaturan → Tema**).
>
> Wirely was previously called VoltCraft. Technical names in commands, folders, and the repo are still `voltcraft`.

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

- [Node.js](https://nodejs.org) 20 or newer
- Claude Code or Codex
- A [Supabase](https://supabase.com) account, only for team use

## Install

### Claude Code

```bash
claude plugin marketplace add doubledash-boostlab/voltcraft
```
```bash
claude plugin install wirely@wirely
```

### Codex

```bash
codex plugin marketplace add doubledash-boostlab/voltcraft
```
```bash
codex plugin add wirely@wirely
```

## Set up Supabase first (once)

The plugin works without this step, but data then stays on your computer only.

1. Create a project at [supabase.com](https://supabase.com).
2. Authentication → Add user (email and password). **Required:** turn off *Allow new users to sign up*, because access rights are matched by email.
3. In chat, type `sambungkan wirely ke supabase` (connect Wirely to Supabase), then run the command it gives you in a terminal. It asks for:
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
2. Type `buka web wirely` ("open the Wirely web app"). The first run needs internet and about a minute.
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

The plugin runs on a computer. To chat from the Claude mobile app, connect the **Supabase** connector in claude.ai and upload the skill in `hp/wirely-hp/` (replace `PROJECT_ID` and `EMAIL` first, then zip the folder). That connector has full access to your database, so use it for the owner's account only and check each permission request. Team members should use the web app or the plugin. Floor plans, Excel export, and file import need a computer.

Upgrading from VoltCraft (the old name): remove the old plugin once, then install as above. Your settings in `~/.voltcraft` are still used.

```bash
claude plugin uninstall voltcraft@voltcraft
```

```bash
claude plugin marketplace remove voltcraft
```

## Update

### Claude Code

```bash
claude plugin marketplace update wirely
```
```bash
claude plugin update wirely@wirely
```

### Codex

```bash
codex plugin marketplace upgrade wirely
```
```bash
codex plugin add wirely@wirely
```

Supabase with `db_url` updates automatically. Without `db_url`, run [supabase/setup.sql](supabase/setup.sql) again in the SQL Editor; your data is kept.

## Security

Never commit `config.json`, passwords, or the `service_role` key. To customize the app for your organization, fork this repository and install from your fork.
