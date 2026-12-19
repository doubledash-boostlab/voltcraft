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
| Export | Reports to Excel |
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

## Team setup (Supabase)

Without setup, data stays on your computer only. To share it with a team:

1. Create a Supabase project.
2. In the SQL Editor, run every file in [supabase/migrations](supabase/migrations) in order.
3. Register yourself as owner:

```sql
insert into members(email, name, role) values ('you@company.com', 'Your Name', 'owner');
```

4. Under Authentication, add a user with the same email and a password.
5. **Required:** turn off public sign-ups (Authentication → Sign In / Providers → *Allow new users to sign up*). Access is matched by email.
6. Create `~/.voltcraft/config.json` yourself:

```json
{ "url": "https://xxxx.supabase.co", "anon_key": "...", "email": "you@company.com", "password": "..." }
```

7. Run `chmod 600 ~/.voltcraft/config.json`, then start a new session.

For each teammate: add them on the **Team** page, create their Supabase user, and have them create their own config file. Each organization uses its own Supabase project, so data is never shared between organizations.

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

If your team already uses Supabase, run any new file in [supabase/migrations](supabase/migrations) in the SQL Editor after updating.

## Security

Never commit `config.json`, passwords, or the `service_role` key. To customize the app for your organization, fork this repository and install from your fork.
