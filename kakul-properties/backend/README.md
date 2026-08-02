# Kakul Properties — Backend API

Plain Node.js. **Zero npm dependencies** — no `npm install` needed to run this.

## Run it

```bash
node server.js
```

Runs on `http://localhost:4000` by default (override with `PORT=5000 node server.js`).

## Email notifications for new leads

Right now, every submission through the contact form, newsletter, or "Book
Visit" button is saved to `data/db.json` — but nobody gets told. To have it
actually email you:

**1. Install Nodemailer** (the one and only npm dependency in this whole backend):
```bash
npm install nodemailer
```

**2. Get SMTP credentials.** Easiest free option — a Gmail App Password:
- Go to your Google Account → Security → 2-Step Verification (turn it on if it isn't already)
- Go to Security → App Passwords → create one for "Mail"
- Copy the 16-character password it gives you (not your normal Gmail password)

**3. Set these environment variables** before starting the server (copy
`.env.example` to `.env` as a reference, or export them directly):
```bash
export SMTP_HOST=smtp.gmail.com
export SMTP_PORT=587
export SMTP_USER=your.business@gmail.com
export SMTP_PASS=xxxxxxxxxxxxxxxx   # the app password from step 2
export NOTIFY_EMAIL=your.business@gmail.com   # where YOU want to receive leads
node server.js
```

If you'd rather load these automatically from a `.env` file instead of
exporting manually each time: `npm install dotenv`, then add
`require('dotenv').config();` as the first line of `server.js`.

**4. Test it** — submit your contact form (or `curl` the `/api/leads`
endpoint) and check the inbox at `NOTIFY_EMAIL`. Replying to that email goes
straight back to the person who submitted the form (it's set as `replyTo`).

If these env vars aren't set, nothing breaks — leads still save normally,
the server just logs what *would* have been emailed to the console instead.

Not on Gmail? Any SMTP provider works the same way — just change
`SMTP_HOST`/`SMTP_PORT` to match (SendGrid, Mailgun, Zoho Mail, your web
host's SMTP, etc.).

## Finding past submissions without email

Every lead is also queryable directly, in case you want to check a specific
day or search past enquiries rather than relying only on your inbox:

```bash
curl -b cookies.txt http://localhost:4000/api/leads
```
(requires being logged in as an admin — see "Create your first admin account" below)

## Create your first admin account

1. Sign up normally through the API (every signup starts as role `buyer`):
   ```bash
   curl -X POST http://localhost:4000/api/auth/signup \
     -H "Content-Type: application/json" \
     -d '{"name":"Admin","email":"admin@kakulproperties.in","password":"changeme123"}'
   ```
2. Promote that account to admin:
   ```bash
   node scripts/make-admin.js admin@kakulproperties.in
   ```
3. Log in again (`/api/auth/login`) to get a session cookie with the new role.

## API reference

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/signup` | — | Create account, logs you in |
| POST | `/api/auth/login` | — | Log in |
| POST | `/api/auth/logout` | — | Log out |
| GET | `/api/auth/me` | session | Current logged-in user |
| GET | `/api/properties` | — | List, with optional `?type=&location=&minPrice=&maxPrice=` |
| GET | `/api/properties/:id` | — | Single property |
| POST | `/api/properties` | admin | Create |
| PUT | `/api/properties/:id` | admin | Update |
| DELETE | `/api/properties/:id` | admin | Delete |
| POST | `/api/leads` | — | Submit contact/newsletter/book-visit form |
| GET | `/api/leads` | admin | View all submitted leads |
| GET | `/api/favorites` | session | Logged-in user's saved properties |
| POST | `/api/favorites/:id` | session | Save a property |
| DELETE | `/api/favorites/:id` | session | Unsave a property |

## Wiring this to the existing frontend

The site currently has static/JS-rendered content and forms that don't submit anywhere.
Three concrete swaps in `script.js`:

**1. Contact form → real submission**

Replace the block inside `contactForm.addEventListener('submit', ...)` after validation passes:

```javascript
if (valid) {
  fetch('http://localhost:4000/api/leads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      name: document.getElementById('c-name').value,
      email: document.getElementById('c-email').value,
      phone: document.getElementById('c-phone').value,
      subject: document.getElementById('c-subject').value,
      message: document.getElementById('c-message').value,
      source: 'contact'
    })
  }).then(() => {
    successMsg.classList.add('show');
    contactForm.reset();
  }).catch(() => {
    alert('Something went wrong sending your message — please try again.');
  });
}
```

**2. Featured properties → load from the API instead of static HTML**

```javascript
fetch('http://localhost:4000/api/properties')
  .then(r => r.json())
  .then(properties => {
    // build cards from `properties` the same way the static markup does
  });
```

**3. Favorites → persist per logged-in user instead of only in memory**

```javascript
fetch(`http://localhost:4000/api/favorites/${id}`, { method: 'POST', credentials: 'include' });
```

Note `credentials: 'include'` is required on every fetch call so the session
cookie is sent — without it, the server will treat every request as logged out.

## Moving to production

- **Database:** swap the file-read/write functions in `lib/store.js` for real
  queries (Postgres via `pg`, MongoDB via `mongodb`, etc.) — nothing in
  `server.js` or the route handlers needs to change.
- **CORS:** set `ALLOWED_ORIGIN=https://yourdomain.com` as an environment
  variable instead of leaving it as `*`.
- **Cookies:** uncomment the `Secure` flag noted in `server.js` once you're
  serving over HTTPS.
- **Hosting:** this runs anywhere Node runs — Render, Railway, a VPS, etc.
  For the JSON-file storage specifically, you'll want a real database once
  you have concurrent admins editing listings (file writes aren't safe for
  simultaneous multi-user access).
