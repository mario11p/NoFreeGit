# Tristor Solutions

Marketing site for [tristor.ca](https://tristor.ca/). The contact form stores consultation inquiries in MySQL or MariaDB.

## Run locally

**Prerequisites:** Node.js 22 and a MySQL or MariaDB database.

1. Install dependencies: `npm install`
2. Copy `env.example` to `.env` and set either `DATABASE_URL` or the `DB_*` variables.
3. Build the site: `npm run build`
4. Start the server: `npm start`

The server listens on `PORT`, or `3001` when `PORT` is unset. It serves the `dist` build and `POST /api/inquiries`.

For front-end work, run `node server.js` and, in a second terminal, `npm run dev`. Vite proxies `/api` to `http://127.0.0.1:3001`.

## Database connection

Set one of these. Do not commit real passwords.

- `DATABASE_URL` — used when it is set. Form: `mysql://USER:PASSWORD@HOST:3306/DATABASE`. Percent-encode `@`, `:`, `/`, and `%` in the user and password. The server URL-decodes those parts.
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` — used only when `DATABASE_URL` is not set.

Hostinger's database wizard sets `DATABASE_URL` only, for example `mysql://USER:PASSWORD@127.0.0.1:3306/DATABASE`. Leave that variable as Hostinger created it.

Import `schema.sql` in phpMyAdmin after selecting the site database. The server also creates any missing tables on startup, and seeds the current site text the first time those tables are empty.

## Admin

Open `/admin`. There is no default password.

1. Set `ADMIN_SETUP_TOKEN` to a long random value in the host environment.
2. Restart the app.
3. Open `/admin/setup`, enter that setup code, and choose the owner email and password.
4. Sign in at `/admin`.

If the password is forgotten and email is not configured:

1. Set a new `ADMIN_SETUP_TOKEN`.
2. In phpMyAdmin, delete all rows from `admin_sessions`, then all rows from `admin_users`.
3. Open `/admin/setup` and create the account again.

Uploaded images are stored in the `site_media` table, not in the app folder, so a redeploy does not remove them.

## Hostinger

Deploy as an Express app on Node.js 22.x:

| Setting | Value |
| --- | --- |
| Application type | `express` |
| Build script | `build` |
| Entry file | `server.js` |
| Output directory | leave blank |
| Package manager | `npm` |

Hostinger sets `PORT`. The database wizard sets `DATABASE_URL`. Set `ADMIN_SETUP_TOKEN` before the first visit to `/admin/setup`. Optional inquiry email uses `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, and `NOTIFY_EMAIL`. The form still saves when those are empty.
