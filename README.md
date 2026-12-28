# SERPTRIX CRM

A complete sales and delivery CRM for an IT services company: leads, pipeline, deals, follow-ups, activities, proposals, projects, invoices and reports, with role-based access for Admins, Sales Managers, Sales Executives (BDEs) and Project Managers.

Built with Next.js 15 (App Router) + TypeScript, Tailwind CSS with the Serptrix design system, shadcn-style Radix components, Prisma + PostgreSQL, NextAuth (credentials), Recharts, Zod and React Hook Form. PDFs are generated with `@react-pdf/renderer`.

## Requirements

- Node.js 20 or newer
- PostgreSQL 14+ (or Docker to run the bundled `docker-compose.yml`)

## Setup

```bash
# 1. Install dependencies (also generates the Prisma client)
npm install

# 2. Configure environment
cp .env.example .env
#    then set NEXTAUTH_SECRET to a long random string, e.g. `openssl rand -base64 32`

# 3. Start PostgreSQL (skip if you already have one; update DATABASE_URL to match)
docker compose up -d

# 4. Create the database schema
npm run db:migrate          # development (prisma migrate dev)
#   or: npm run db:deploy   # production (prisma migrate deploy)

# 5. Load realistic demo data (8 users, ~240 leads, ~100 companies, deals, tasks, proposals, projects, invoices…)
npm run db:seed

# 6. Run
npm run dev                 # http://localhost:3002
```

Production: `npm run build && npm start` (also serves on port 3002).

To wipe the database and reseed from scratch: `npm run db:reset` (runs all migrations, then the seed).

## Demo logins

These exist only in the local demo data. The seed refuses to run on any other database.

All demo accounts use the password **`Serptrix@123`**.

| Role | Email | What they see |
| --- | --- | --- |
| Admin | admin@serptrix.com | Everything, including Settings, Audit log and user management |
| Sales Manager | manager@serptrix.com | Their team's leads, deals and tasks; reports; team targets; trash |
| Sales Executive | ali@serptrix.com, hina@serptrix.com, bilal@serptrix.com, zara@serptrix.com | Their own leads, deals, follow-ups, activities and proposals |
| Project Manager | pm@serptrix.com, maria@serptrix.com | Projects, project tasks and activities; read-only companies, contacts and the invoices of projects they manage |

## Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `NEXTAUTH_URL` | Public URL of the app (http://localhost:3002 locally) |
| `NEXTAUTH_SECRET` | Secret used to sign session tokens |
| `APP_TIMEZONE` | Optional. Time zone for "today", due times and reports, e.g. `Asia/Karachi` (the default on Vercel) |
| `UPLOAD_DIR` | Optional. Folder holding files uploaded before file contents moved into the database (default `uploads`) |

## Going live on Vercel + Neon

1. In Vercel, import this repository. The build settings come from `vercel.json`.
2. Add three environment variables, then deploy:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | The connection string from the Neon dashboard, pooled or direct |
| `ADMIN_EMAIL` | Email for the first admin login |
| `ADMIN_PASSWORD` | A new password of at least 10 characters |

Each production deployment runs `scripts/setup-production.ts` before the build: it applies pending migrations and, on the first run only, creates the default settings and the admin. There is no demo data. Sign in, add the other users under **Team**, then delete `ADMIN_PASSWORD` from Vercel. Preview deployments never change the database.

Notes:

- `NEXTAUTH_URL` and `NEXTAUTH_SECRET` aren't needed on Vercel. Without `NEXTAUTH_SECRET`, the session key is derived from `DATABASE_URL`, so changing the database password signs everyone out.
- Uploaded files are stored in the database, up to 4 MB each, because Vercel has no permanent disk and limits request size.
- On the Hobby plan, Vercel deploys a private repository only when the commit author is the owner of the Vercel account.

## Modules

- **Dashboard**: role-specific KPIs, lead trend, source mix, pipeline, today's follow-ups, overdue tasks, leaderboard, project health.
- **Leads**: searchable table with filters, saved views, bulk assign / stage change / delete, CSV import with column mapping and duplicate detection, CSV export; drag-and-drop kanban pipeline (Lost asks for a reason); lead detail with timeline, notes, calls, emails, meetings, files, follow-up scheduler and **Convert to Client + Deal**; **Today's Leads**.
- **Companies & Contacts**: client records with related leads, deals, projects, invoices and activity.
- **Deals**: value, currency (USD / PKR / GBP / AED), expected close, probability, stage stepper, weighted pipeline by stage.
- **Follow-ups & Tasks**: due dates, reminders, priorities, recurring tasks, overdue highlighting, list view and day / week / month calendar with drag-to-reschedule, in-app notifications.
- **Activities**: calls, emails, WhatsApp, meetings and notes with outcome and next step; daily call/activity targets per person; CSV export.
- **Proposals**: line items from the services catalogue, discount (% or fixed), tax, branded PDF, Draft → Sent → Accepted / Rejected; sending moves the deal to Proposal Sent.
- **Projects**: milestones, tasks, assignees, status, deadline and a progress bar.
- **Invoices & Payments**: create from a proposal or project, partial payments, due / overdue tracking, branded PDF, CSV export.
- **Reports**: by source, service and owner; conversion funnel; sales by month; executive performance vs target; lost-reason analysis; CSV export of every report.
- **Team & Settings**: users, roles, managers and targets; editable pipeline stages, lead sources, services, lost reasons, currency rates; company profile (printed on PDFs, numbering prefixes, default tax and terms).
- **Everywhere**: Ctrl/⌘ + K global search, notification bell, audit log, soft delete with restore from Trash, dark mode, profile and notification preferences.

## Access control

Permissions live in `lib/rbac.ts` (which modules and actions each role has) and `lib/scope.ts` (which rows each person can see). Every page calls `requirePage()` and every API route is wrapped in `route()` from `lib/api.ts`, so the same rules apply to the UI and the API.

## Project structure

```
app/
  (app)/              signed-in pages (dashboard, leads, deals, … settings)
  api/                route handlers for every mutation, export and PDF
  login/, forbidden/
components/
  ui/                 base components (button, dialog, table, …)
  layout/             sidebar, topbar, command palette, notifications
  shared/ charts/     reusable pieces (KPI cards, filters, stage pills, charts)
  <module>/           module-specific client components
lib/                  auth, RBAC, scoping, validators, server helpers, PDF templates
prisma/               schema, migrations and the seed script
design-system/        Serptrix design tokens (colours, type, chart palette)
```
