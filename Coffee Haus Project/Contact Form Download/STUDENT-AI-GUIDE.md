# ART 346 contact form: instructions for your AI agent

> **Student:** your site folder already has the form's back end from your instructor: `contact.php` and the `contact-private` folder. Put your email address in `contact-private/config.php` (the `to_email` line).
>
> Then give this whole file to your AI agent and say:
> *"Add the contact form to my site following STUDENT-AI-GUIDE.md exactly. Match my site's design, but don't change the field names, the form action or the JavaScript logic."*

---

## To the AI agent reading this

You are adding a contact form to a student's website. **This is front-end work only: HTML, CSS and JavaScript.** The back end is already in the student's site folder, set up by the instructor:

```
(the student's site folder, published at https://students.moravianinteractive.com/fall2026/USERNAME/)
├── contact.php                   ← already there. Do not create, edit, move or rename it.
├── contact-private/              ← already there. Do not touch it.
│   ├── .htaccess
│   └── config.php
├── contact.html                  ← YOU add the form here (or whichever page the student wants)
├── contact.js                    ← YOU create this (section 3)
└── (the site's stylesheet)       ← YOU add the required CSS (section 3)
```

`contact.php` is strict: if you change anything in the contract below, submissions will be rejected. Follow this document exactly. Style the form to match the site, but **don't invent fields, libraries, services or back-end code.**

### Steps

1. **Add the form** (HTML, CSS and JavaScript) from section 3 to the page the student wants it on. Match the site's look.
2. **Set the form's `action`** to the path from that page to `contact.php`. If the page and `contact.php` are in the same folder, that's `action="contact.php"`. If the page is in a subfolder, use `action="../contact.php"`, and so on. Don't use a full `https://` address.
3. **Go through the checklist** in section 4.
4. **Tell the student to upload and test on the live site** (section 5). The form can't send from VS Code Live Server or a double-clicked file, because those can't run PHP.

If `contact.php` isn't in the student's folder, stop and tell the student to get it from the instructor. Don't write a replacement.

### The values that matter

| | |
|---|---|
| **Form `action`** | the relative path to `contact.php` (usually `contact.php`) |
| **Method** | `post` |
| **Honeypot field name** | `website` |
| **Where the site must live** | `https://students.moravianinteractive.com/fall2026/USERNAME/` (the student's own folder, opened with **https**) |

---

## 1. The contract

The form sends **exactly these four fields and nothing else**:

| `name` attribute | Required | Rules (the server enforces these) |
|---|---|---|
| `name` | yes | Plain text, one line, 1–100 characters |
| `email` | yes | A valid email address, one line, up to 254 characters |
| `note` | no | The message, up to 5000 characters; line breaks allowed |
| `website` | **must be empty** | Hidden spam trap. Humans never see or fill it. |

**Do NOT:**

- Add any other field: no `phone`, `subject`, `newsletter` checkbox, hidden `_redirect`, `_next`, `_subject`, CSRF token, reCAPTCHA or timestamp. **Any extra field makes the server reject the whole submission.**
- Put a `name` attribute on the submit button. `<button type="submit" name="submit">` sends a fifth field and gets rejected. Use `<button type="submit">` only.
- Rename the fields (for example to `message`, `fullname` or `Email`). The names are case-sensitive and must be exactly `name`, `email`, `note`, `website`.
- Add a "send to" or recipient field. The recipient is set in `contact-private/config.php`, which only the student edits.
- Create, edit or replace any back-end code: no PHP, Node or serverless functions, and no Formspree, Netlify Forms, EmailJS and the like.
- Set a `Content-Type` header yourself when sending `FormData`. The browser sets it.
- Turn off the referrer. Don't add `referrerpolicy="no-referrer"` to the form, `<meta name="referrer" content="no-referrer">` to the page, or `referrerPolicy: 'no-referrer'` to `fetch()`. The server needs the page address to know whose site it is.
- Remove the `document.cookie = 'humans_21909=1…'` line from the JavaScript. The server's bot check blocks the form without it (HTTP 409).
- Link to the site or the form page with `http://`. Always use `https://`.

---

## 2. What the server sends back

Every response is JSON (when sent with `fetch`):

```json
{ "ok": true }
```

```json
{ "ok": false, "error": "Please enter a valid email address.", "code": "email_invalid", "field": "email" }
```

- `error` is a human-readable sentence. **Show it to the user as-is.**
- `field` is `"name"`, `"email"` or `"note"` when the problem belongs to one input, otherwise `null`. Use it to highlight that input.
- `code` is a stable identifier for program logic:

| HTTP | `code` | Meaning | What to do |
|---|---|---|---|
| 200 | *(ok: true)* | Sent | Show the success message and reset the form |
| 422 | `name_required`, `name_too_long`, `name_invalid` | Problem with name | Show `error` next to the name field |
| 422 | `email_required`, `email_invalid`, `email_too_long` | Problem with email | Show `error` next to the email field |
| 422 | `note_too_long`, `note_invalid` | Problem with the message | Show `error` next to the message field |
| 400 | `unexpected_field` | The form sends a field that isn't allowed | **Developer bug.** Fix the HTML (see section 1). The message names the field. |
| 400 | `bad_value`, `bad_json` | Malformed submission | Developer bug: check the JavaScript |
| 403 | `use_https` | The page was opened with `http://` | Open it with `https://` |
| 403 | `student_unknown` | The page isn't inside `/fall2026/USERNAME/`, or the referrer was turned off | Move the site into the student folder; remove any `no-referrer` policy |
| 403 | `wrong_student_folder` | The form posts to a `contact.php` in someone else's folder | Point `action` at the student's own `contact.php` |
| 403 | `student_not_listed` | The username isn't on the instructor's class list | Ask the instructor to add the username |
| 403 | `origin_not_allowed`, `origin_missing` | The page isn't on `students.moravianinteractive.com` | Upload the site and test it there |
| 405 | `method_not_allowed` | Not a POST | Developer bug: the form must use `method="post"` |
| 413 | `too_large` | Submission too big | Show `error` |
| 415 | `unsupported_type` | Wrong body format | Developer bug: send `FormData` as shown below |
| 429 | `rate_limited` | Too many messages recently | Show `error` and ask the user to wait a few minutes |
| 500 | `not_configured` | The student hasn't put their email in `contact-private/config.php` | Tell the student to set `to_email` there and upload that file again |
| 500 | `server_error` | Server problem | Show `error`; the student should tell the instructor |

> **A filled honeypot also returns `{"ok": true}`, but the message is thrown away.** If a test shows success but no email arrives, check that the `website` field is truly empty and hidden.

---

## 3. Reference form

Use this as the starting point. You may change **classes, wrapper elements, labels, placeholder text and CSS** to match the site. Keep the field `name`s, the honeypot markup, `method`, `novalidate` and the JavaScript logic. Set `action` as described in step 2 above.

### HTML

```html
<form id="contact-form" class="contact-form"
      action="contact.php"
      method="post" novalidate>

  <div class="field">
    <label for="cf-name">Name</label>
    <input id="cf-name" name="name" type="text" required maxlength="100"
           autocomplete="name" aria-describedby="cf-name-error">
    <p class="field-error" id="cf-name-error" hidden></p>
  </div>

  <div class="field">
    <label for="cf-email">Email</label>
    <input id="cf-email" name="email" type="email" required maxlength="254"
           autocomplete="email" aria-describedby="cf-email-error">
    <p class="field-error" id="cf-email-error" hidden></p>
  </div>

  <div class="field">
    <label for="cf-note">Message <span class="optional">(optional)</span></label>
    <textarea id="cf-note" name="note" rows="6" maxlength="5000"
              aria-describedby="cf-note-error"></textarea>
    <p class="field-error" id="cf-note-error" hidden></p>
  </div>

  <!-- Spam trap: hidden from people and screen readers. Leave it empty and keep it exactly like this. -->
  <div class="hp-field" aria-hidden="true">
    <label for="cf-website">Website</label>
    <input id="cf-website" name="website" type="text" tabindex="-1" autocomplete="off">
  </div>

  <button type="submit">Send message</button>

  <p class="form-status" role="status" aria-live="polite"></p>
</form>

<script src="contact.js" defer></script>
```

Why it's built this way:

- `action` and `method="post"` keep the form working **without JavaScript**: the browser posts directly and the server shows a simple confirmation page.
- `novalidate` turns off the browser's built-in popups so the script can show friendlier inline errors.
- `aria-describedby`, `role="status"` and `aria-live` make errors and the result readable by screen readers.
- The honeypot uses `tabindex="-1"` (keyboard users skip it), `autocomplete="off"` (browsers don't autofill it) and `aria-hidden` (screen readers skip it). It's hidden with CSS, not `type="hidden"`, because bots look for visible-looking inputs.

### CSS (required parts, style the rest to match the site)

```css
/* Hide the spam trap off-screen. Do not use display:none on the input itself. */
.contact-form .hp-field {
  position: absolute;
  left: -10000px;
  width: 1px;
  height: 1px;
  overflow: hidden;
}

.contact-form .field-error { color: #b00020; font-size: 0.9em; margin: 0.25em 0 0; }
.contact-form [aria-invalid="true"] { border-color: #b00020; outline-color: #b00020; }
.contact-form .form-status.is-success { color: #1b5e20; }
.contact-form .form-status.is-error   { color: #b00020; }
.contact-form button[disabled] { opacity: 0.6; cursor: progress; }
```

### JavaScript: `contact.js`

Save this as `contact.js` and load it with `<script src="contact.js" defer></script>` (adjust the path if the page is in a subfolder). No libraries.

<!-- BEGIN FILE upload/form/contact.js -->
```js
(function () {
  const form = document.getElementById('contact-form');
  if (!form) return;

  const statusEl = form.querySelector('.form-status');
  const button = form.querySelector('button[type="submit"]');
  const FIELDS = ['name', 'email', 'note'];
  const LIMITS = { name: 100, email: 254, note: 5000 };

  function showFieldError(field, message) {
    const input = form.elements[field];
    const box = document.getElementById('cf-' + field + '-error');
    if (!input || !box) return;
    input.setAttribute('aria-invalid', 'true');
    box.textContent = message;
    box.hidden = false;
  }

  function clearErrors() {
    FIELDS.forEach(function (field) {
      const input = form.elements[field];
      const box = document.getElementById('cf-' + field + '-error');
      if (input) input.removeAttribute('aria-invalid');
      if (box) {
        box.textContent = '';
        box.hidden = true;
      }
    });
    setStatus('', '');
  }

  function setStatus(message, kind) {
    statusEl.textContent = message;
    statusEl.classList.remove('is-success', 'is-error');
    if (kind) statusEl.classList.add('is-' + kind);
  }

  function validate() {
    const name = form.elements.name.value.trim();
    const email = form.elements.email.value.trim();
    const note = form.elements.note.value.trim();
    const errors = {};

    if (!name) {
      errors.name = 'Please enter your name.';
    } else if (name.length > LIMITS.name) {
      errors.name = 'Name is too long (maximum 100 characters).';
    }

    if (!email) {
      errors.email = 'Please enter your email.';
    } else if (email.length > LIMITS.email || !form.elements.email.checkValidity()) {
      errors.email = 'Please enter a valid email address.';
    }

    if (note.length > LIMITS.note) {
      errors.note = 'Message is too long (maximum 5000 characters).';
    }

    return errors;
  }

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    clearErrors();

    const errors = validate();
    const bad = Object.keys(errors);
    if (bad.length) {
      bad.forEach(function (field) {
        showFieldError(field, errors[field]);
      });
      form.elements[bad[0]].focus();
      setStatus('Please fix the highlighted fields.', 'error');
      return;
    }

    button.disabled = true;
    setStatus('Sending…', '');

    // The host's bot check answers any request without this cookie with a
    // 409 and a reload script, which fetch() can't run. Setting the cookie
    // first lets the POST reach contact.php. If the host renames the cookie,
    // update the name here.
    document.cookie = 'humans_21909=1; path=/; SameSite=Lax';

    let response;
    try {
      response = await fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { 'Accept': 'application/json' }
      });
    } catch (networkError) {
      console.error('[contact form] Request failed:', networkError);
      setStatus(
        'Could not reach the server. Check your connection and try again. ' +
        '(Site owner: if this keeps happening, see the browser console.)',
        'error'
      );
      button.disabled = false;
      return;
    }

    let data = null;
    try {
      data = await response.json();
    } catch (error) {
      // A non-JSON response is handled below.
    }

    if (response.ok && data && data.ok) {
      form.reset();
      setStatus('Thanks! Your message has been sent.', 'success');
    } else if (data && data.error) {
      if (data.field && FIELDS.includes(data.field)) {
        showFieldError(data.field, data.error);
        form.elements[data.field].focus();
        setStatus('Please fix the highlighted field.', 'error');
      } else {
        setStatus(data.error, 'error');
      }

      if (['unexpected_field', 'bad_value', 'bad_json', 'unsupported_type', 'method_not_allowed'].includes(data.code)) {
        console.error('[contact form] Developer error from server:', data.code, data.error);
      }
    } else {
      setStatus('Something went wrong (HTTP ' + response.status + '). Please try again later.', 'error');
    }

    button.disabled = false;
  });

  FIELDS.forEach(function (field) {
    const input = form.elements[field];
    if (!input) return;
    input.addEventListener('input', function () {
      if (input.getAttribute('aria-invalid') === 'true') {
        input.removeAttribute('aria-invalid');
        const box = document.getElementById('cf-' + field + '-error');
        if (box) {
          box.textContent = '';
          box.hidden = true;
        }
      }
    });
  });
})();
```
<!-- END FILE -->

### Allowed variations

- Different visible labels ("Your name", "Message") are fine. The **`name` attributes** must stay `name`, `email`, `note`, `website`.
- Different ids are fine if you update the matching `for`, `aria-describedby` and `'cf-' + field + '-error'` lookups.
- Sending JSON instead of `FormData` is fine: `body: JSON.stringify({ name, email, note, website: '' })` with `headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }`. Send all four keys, and nothing else.
- Frameworks (React and so on) are fine if the request is identical: same four fields, same `contact.php`, POST, and the cookie line before sending.
- If the site has several pages, the form can live on any of them. Point `action` at `contact.php` with the right relative path.

---

## 4. Checklist before you finish

- [ ] You didn't create or change `contact.php` or anything in `contact-private/`.
- [ ] The form has exactly four named inputs: `name`, `email`, `note`, `website`. The button has no `name`.
- [ ] `action` is the relative path to `contact.php`, and `method="post"`.
- [ ] `contact.js` is loaded, and still sets the `humans_21909` cookie before `fetch`.
- [ ] The honeypot CSS is in the stylesheet.

---

## 5. Testing checklist (tell the student this)

Upload the whole site folder to `fall2026/YOUR-USERNAME/`. Keep `contact.php` and the `contact-private` folder there, including the hidden `.htaccess` file inside it. (On a Mac, press **Cmd + Shift + .** in Finder to see hidden files; in FTP apps, turn on "Show hidden files".)

Test **on the real site**: `https://students.moravianinteractive.com/fall2026/USERNAME/…`. Live Server and double-clicked files can't run PHP, so the form can't send from them.

1. Submit with everything empty → "Please enter your name." appears under Name, and nothing is sent.
2. Enter `bob@@example` as the email → an inline email error appears.
3. Fill in a real name and email → "Thanks! Your message has been sent." and the form clears.
4. Open DevTools → Network, submit again and click the `contact.php` request:
   - The **Payload** shows only `name`, `email`, `note`, `website` (empty).
   - The **Response** is `{"ok":true}`.
5. Check the inbox of your `to_email` address, including the spam folder. The subject reads `[ART 346] New message from …`.

---

## 6. Troubleshooting

| What you see | Cause | Fix |
|---|---|---|
| "Something went wrong (HTTP 409)" | The server's bot check blocked the request | Make sure `contact.js` still sets `humans_21909=1` before `fetch`. If it still happens, tell the instructor: the cookie name may have changed. |
| "This contact form is not set up yet" | `to_email` in `contact-private/config.php` is still `CHANGE-ME@…` or not a valid address | Put your email there and upload that file again |
| "Something went wrong on the server" (500) | The back-end files are missing, moved or edited | Re-copy `contact.php` and `contact-private/` from your instructor; change only `to_email` |
| A 404 on the `contact.php` request | `action` doesn't point at `contact.php`, or it wasn't uploaded | Fix the relative path in `action`; upload `contact.php` |
| The page downloads `contact.php`, or shows its code | The page wasn't opened from the student server | Open the `https://students.moravianinteractive.com/…` address |
| "Could not reach the server" | Opened from Live Server or `file://`, or no connection | Test on the real site |
| "Open your site with https://" | Page opened with `http://` | Use the `https://` address |
| "Couldn't tell which student's site this came from" | The site isn't inside `/fall2026/USERNAME/`, or a `no-referrer` policy is set | Move the site into your folder; remove the referrer policy |
| "This contact form belongs to fall2026/…" | The form posts to a classmate's `contact.php` | Point `action` at your own `contact.php` |
| `unexpected field "submit"` | The submit button has a `name` attribute | Remove `name` from the button |
| `unexpected field "something"` | An extra input was added | Remove it; only the four fields are allowed |
| Success message, but no email arrives | Spam folder; a typo in `to_email`; or the honeypot `website` was filled | Check spam and `to_email`. Make sure the honeypot has `autocomplete="off"`, `tabindex="-1"` and the hiding CSS, and is empty in the Network payload. |
| `405` / "only accepts form submissions" | The form is sending GET | `method="post"` on the form and `method: 'POST'` in fetch |
| `415` / `unsupported_type` | A manual `Content-Type` header doesn't match the body | Remove the header when sending `FormData` |
| `429` / "Too many messages" | Rate limit: 5 per 10 minutes, 20 per day | Wait and try again |
