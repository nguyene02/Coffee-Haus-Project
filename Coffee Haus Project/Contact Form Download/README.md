# ART 346 contact form

Each student gets the **back end** from you, ready to drop in: `contact.php` and the `contact-private/` folder. They put their own email address in `contact-private/config.php`. Their AI agent then builds the **front end** (form HTML, CSS and `contact.js`) from [STUDENT-AI-GUIDE.md](STUDENT-AI-GUIDE.md). The guide covers only the front end and tells the agent not to touch the back end.

The back end is plain PHP 8.0+ with no database, no Composer and no build step. It validates each submission, saves it to a private JSONL file in the student's folder, emails it to the student as a formatted HTML email, and returns JSON the page can show.

## What a student's site ends up with

```
https://students.moravianinteractive.com/fall2026/USERNAME/
├── contact.php                  back end, from you (identical for every student)
├── contact-private/             back end, from you
│   ├── .htaccess                blocks all web access to this folder
│   ├── config.php               the student sets to_email (and optionally the email color)
│   └── storage/                 created on the first submission
├── contact.html                 front end, built by the student's AI agent
└── contact.js                   front end, built by the student's AI agent
```

Everything sits inside the student's web folder, because students can't write above `public_html`. `contact-private/.htaccess` is what keeps `config.php` and the saved messages private, so **it has to be uploaded**. Finder and FTP apps hide dotfiles, and the guide warns students about this.

## What's in this folder

```
STUDENT-AI-GUIDE.md          front-end handout. Students give it to their AI agent.
upload/form/                 your test build, and the source of the back end you hand out
  contact.php                    back end
  contact-private/config.php     back end (to_email currently set to your address for testing)
  contact-private/.htaccess      back end
  contact.js                     front end (copied into the guide)
  index.html, styles.css         front end, test page
tests/run-tests.sh           the test plan, run locally
tests/sync-guide.py          copies upload/form/contact.js into the guide
```

### Handing out the back end

Give students `contact.php` and the `contact-private/` folder (with its `.htaccess`) from `upload/form/`. First set `to_email` in `config.php` back to `CHANGE-ME@moravian.edu`. A copy left on `CHANGE-ME` shows the student "This contact form is not set up yet" instead of sending, so a forgotten setup never mails you by mistake.

### Student settings in `config.php`

| Setting | Who | What |
|---|---|---|
| `to_email` | **student, required** | Where their messages go. |
| `email_accent_color` | student, optional | Hex color for the email's top bar, links and Reply button, e.g. `'#e11d48'`. Anything that isn't a hex color falls back to the default indigo (`#4f46e5`). The button text switches to black on light colors so it stays readable. |

Everything below the "set up by your instructor" line is yours: `from_email`, `timezone` (for the date in the email, default `America/New_York`), `subject_prefix`, limits and so on.

### The email

Each message arrives as an HTML email:

- **Subject:** `[ART 346] New message from Ada Lovelace`
- **Body:** a card with an accent-colored bar, "Ada Lovelace sent you a message", the date in your time zone, the name and email, the message with its line breaks, a **Reply to Ada** button, and a footer linking to the student's site.
- **Reply-To** is the visitor's address, so hitting Reply answers them directly.

Every value the visitor typed is HTML-escaped. With `mail_method = 'log'` the email is written to `storage/outbox.log`, and the last HTML email to `storage/outbox-last.html`, which you can open in a browser to preview.

### Changing a file

Edit the files in `upload/form/`, never the copy of `contact.js` in the guide. Then run:

```bash
bash tests/run-tests.sh
```

```bash
python3 tests/sync-guide.py
```

If you change `contact.php` or `config.php`, students who already have a copy need the new one.

## One-time setup on the server (you)

1. **Create the From mailbox.** Every copy sends from `forms@moravianinteractive.com`. Create it in cPanel → Email Accounts, or change `from_email` in `upload/form/contact-private/config.php` before handing it out. Mail from an address that doesn't exist on the sending domain lands in spam.
2. **Check the bot protection.** The host answers any request without a `humans_21909` cookie with `409 Conflict` and a reload script. `fetch()` can't run that script, so `contact.js` sets the cookie itself before posting. If the host changes the cookie name, forms start failing with HTTP 409 again. To find the new name, open any `contact.php` URL in a browser and read the 409 page. Then update `upload/form/contact.js`, re-sync the guide and tell students. The better fix is asking the host to exempt `contact.php` from the check.
3. **Confirm `.htaccess` works in student folders.** After the first student uploads, this should print `403`:
   ```bash
   curl -s -o /dev/null -w '%{http_code}\n' -b 'humans_21909=1' https://students.moravianinteractive.com/fall2026/USERNAME/contact-private/config.php
   ```
   A `200` means the server ignores `.htaccess` in that folder (`AllowOverride None`), and saved messages could be downloaded. Ask the host to allow it.
4. **Force HTTPS (recommended).** A page opened over `http://` gets a "use https" error. To redirect instead, add this to the `.htaccess` at the top of the student subdomain:
   ```apache
   RewriteEngine On
   RewriteCond %{HTTPS} !=on
   RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
   ```

Each semester, change `student_folder` (`fall2026`) in `upload/form/contact-private/config.php` before handing it out.

## Testing your build

Upload `upload/form/` to `fall2026/colegrovet/form/` and submit the form at `https://students.moravianinteractive.com/fall2026/colegrovet/form/`. Messages go to the `to_email` in your test config.

From the command line (curl needs the cookie, `Origin` and `Referer`):

```bash
URL="https://students.moravianinteractive.com/fall2026/colegrovet/form/contact.php"
ORIGIN="https://students.moravianinteractive.com"
PAGE="https://students.moravianinteractive.com/fall2026/colegrovet/form/"
```

```bash
curl -i -X POST "$URL" -b 'humans_21909=1' -H "Origin: $ORIGIN" -H "Referer: $PAGE" --data-urlencode "name=Test" --data-urlencode "email=you@example.com" --data-urlencode "note=Hello from curl" --data-urlencode "website="
```

A good submission returns `{"ok":true}` and sends the HTML email. A copy whose email was never set returns `500 not_configured`.

### Local test plan

`tests/run-tests.sh` builds three student copies (alice, bob, and carol, who never set her email), starts PHP's built-in server and runs the brief's 13 tests plus the per-student and email cases. Nothing is emailed: it uses `mail_method = 'log'`. The `.htaccess` check runs under the Mac's own Apache, because PHP's built-in server ignores `.htaccess`.

Last run: **37 passed, 0 failed.**

## When a student says "it didn't work"

Their messages and logs are in **their** folder: `fall2026/USERNAME/contact-private/storage/`. You can read them in cPanel File Manager. They can't be opened over the web.

| File | Contents |
|---|---|
| `accepted.jsonl` | One line per accepted submission: time, student, page, IP, name, email and note. This is the record, even if the email never arrived. |
| `rejected.jsonl` | One line per refusal: time, origin, IP and a reason code (`unexpected_field`, `honeypot`, `rate_limited`, `not_configured`…). The submitted text is never stored here. |
| `errors.jsonl` | Server problems, such as `mail()` failing. Should be empty. |
| `ratelimit/` | Small counter files. Safe to delete at any time. |

If there's no `storage/` folder at all, no request has ever reached that student's `contact.php`. The usual causes are the 409 bot check, a wrong `action` path, or testing from Live Server.

If a request returns `500 server_error` and nothing is logged, `contact.php` couldn't load `contact-private/config.php`. It's usually missing, in the wrong place, or has a syntax error from a bad edit (often a missing quote around the email). The detail goes to the server's PHP `error_log`, in a line starting `[art346-contact]`.

## How it handles the brief's requirements

| Requirement | How |
|---|---|
| POST only | Anything else gets `405` with `Allow: POST, OPTIONS`. |
| Form, FormData and JSON | Accepts `x-www-form-urlencoded`, `multipart/form-data` and `application/json`. Anything else gets `415`. |
| Who may post | Only pages on `https://students.moravianinteractive.com`, and only from the **same student folder** the `contact.php` copy is in (`403 wrong_student_folder` otherwise), so nobody can point a form at a classmate's copy. |
| Exactly four fields | Any other field, including a named submit button, gets `400 unexpected_field`. Arrays and nested JSON are rejected. |
| Lengths | name ≤ 100, email ≤ 254, note ≤ 5000 characters. The whole body is capped at 16 KB and checked before parsing (`413`). |
| Header injection | Newlines and control characters are rejected in `name` and `email`. The recipient and `From` come from config only. The only user values in headers are the name in the subject (RFC 2047-encoded when not plain ASCII) and `Reply-To`, which has passed `FILTER_VALIDATE_EMAIL`. |
| HTML email | A single `text/html` part, base64-encoded, with `\n` line endings, plus `Date` and `Message-ID` headers. It is **not** `multipart/alternative`: the host's outgoing mail filter keeps only the first part of a multipart email, which threw the HTML away (tested on the server in November 2026; only single-part base64 HTML arrived intact). Every user value in the HTML is escaped with `htmlspecialchars`. The accent color must match `#rgb` or `#rrggbb`, or the default is used. |
| Setup mistakes | A `to_email` that's still `CHANGE-ME@…`, or isn't a valid address, gets `500 not_configured` with a message telling the site owner what to fix. Nothing is stored or sent. |
| Honeypot | When filled, the bot gets a normal `{"ok":true}`. Nothing is stored or emailed, and the attempt is logged as `honeypot`. |
| Rate limit | 5 per 10 minutes and 20 per day, per IP, per student's copy. Only accepted submissions count. |
| Output | Errors are fixed messages written in the code. JSON uses hex-escaping and HTML pages use `htmlspecialchars`. |
| Storage | Inside `contact-private/`, behind `.htaccess` (tested under Apache 2.4: `403` for the storage file, `config.php` and the folder listing). Files are created `0600`. No `eval`, `unserialize` or request-controlled paths. |
| Fail closed | Every PHP warning becomes an exception. The visitor sees a generic `500`; the detail goes to `errors.jsonl`. |

## Trade-offs and decisions

- **Each student runs their own copy of the back end.** That's what lets a student set their own email without you editing anything. The cost: 15–20 copies of `contact.php` on the server, and a fix means handing out the new file again.
- **Private files sit inside the web root,** because students can only write to their own folder. `.htaccess` is the only thing protecting them, hence the setup check above and the upload warning in the guide.
- **No local testing.** The form posts to a PHP file next to the page, and Live Server doesn't run PHP. Students test on the real site. `allow_localhost` is off.
- **The bot-check cookie is set from JavaScript.** It works, but it's tied to the host's cookie name. The no-JavaScript fallback (a plain form post) is still blocked by the 409 page until the browser has the cookie.
- **Students are identified by `Referer`.** All sites share one origin, so the page path is the only way to tell them apart, and to check that the page is in the same folder as the script. Each failure has its own clear error, and the guide tells agents not to set a referrer policy.
- **The visitor's IP isn't in the email.** It's still saved in `accepted.jsonl`.
- **The honeypot is `website`, not `company`,** because Chrome's address autofill fills "company" fields.
- **No plain-text version of the email.** The host's filter strips any second part, so the email is HTML only. Every current mail app shows HTML.
- **If mail fails, the visitor still sees success.** The submission is saved and the failure is logged to `errors.jsonl`.
