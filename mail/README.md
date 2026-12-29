# mail/ — carlton.dev serverless mail surface

The function behind the contact form on carlton.dev. Deployed as its own Vercel project
(`carlton-dev`, **Root Directory = `mail`**, production branch `astro`) at
`https://api.carlton.dev`. The Astro site keeps deploying to GitHub Pages; this folder is
not part of that build. Mail goes out through Resend (eu-west-1, domain `carlton.dev`).

## Routes

| Route | Method | What it does |
| --- | --- | --- |
| `/api/contact` | POST | Contact form. Origin check, honeypot, validation (no links in `name`), Turnstile check, then one email to Carlton (reply-to = visitor). A message with a link in it gets `[link]` at the start of the subject. Returns `{ ok, id }`. |
| `/api/unsubscribe` | any | A static page for the links in receipts already sent. It reads and changes nothing. Safe to delete from 2027-03-01. |

`lib/` holds the shared pieces: `cors.ts` (origin allowlist, preflight), `validate.ts` (field
rules, `hasLink`), `turnstile.ts` (the bot check), `page.ts` (the unsubscribe page),
`templates.ts` (the email, HTML + text).

## The flow

```
visitor  ── POST {name,email,message,turnstile,bg,field} ──▶  /api/contact
                                                       │  Turnstile siteverify
                                                       │  emails.send → CONTACT_TO
                                                       ◀── { ok, id }
page: the picture of the visitor's background develops in the form card
```

## Env vars (Vercel → Settings → Environment Variables)

See `.env.example`. `RESEND_API_KEY` and `TURNSTILE_SECRET_KEY` are secrets:
server-side only, never in the site bundle, never in git. Set both for Production only. The
API key needs **Sending access**, limited to `carlton.dev`.

## Resend dashboard state (done by hand, for the record)

- Domain `carlton.dev` verified, region eu-west-1. DNS at Squarespace: TXT `resend._domainkey`
  (DKIM), CNAME `send` and `rsend` → `*.forge.rmta.net` (SPF/Return-Path served through the
  alias). Root SPF and DMARC (`p=quarantine`) belong to Proton and were left alone.
- No webhook and no opens/clicks tracking.

## The email (`lib/templates.ts`)

A stack of operator cards in the site's patch grammar: the message with an open-in-Resend row,
`view · their_field`, input readout, relay strip. The field image is one 600×120 PNG the contact
page renders from the visitor's own background settings, attached inline as `cid:hero`. The page
shows the visitor the same picture, larger, from the same seed. A reply can quote this email, so
nothing in it may be a link that acts on something.

Rendering rules that came out of testing in Apple Mail, Proton, Gmail and Outlook.com
(light and dark): no CSS backgrounds on cells, art is a plain `<img>` with a dark background;
dividers are 1px `bgcolor` rows; spacing is spacer rows; `color-scheme` meta plus `bgcolor`
attributes and `!important` pins keep the dark ground dark; no emoji anywhere. The Resend
inspector never resolves `cid:` images; real sends are the test.

## Local

```
cd mail && npm install
cp .env.example .env.local   # fill in; never commit
npx vercel dev               # http://localhost:3000/api/contact
```

## Smoke test

Send a message from https://carlton.dev/contact/. A request without a fresh Turnstile token gets
a 403, so curl can only show that much:

```
curl -i -X POST https://api.carlton.dev/api/contact \
  -H 'Origin: https://carlton.dev' -H 'Content-Type: application/json' \
  -d '{"name":"Test","email":"test@example.org","message":"Hello from curl, ten chars+"}'
```

## The visitor is never emailed

The form used to send the visitor a receipt. On 28 and 29 December 2026 a bot used it to send
links to strangers: the stranger's address in `email`, the link in `name`, and the receipt opened
with "Hi <name>". The bot ran the real page, left the honeypot empty and waited 18 to 50 seconds
before sending. Any automatic email to an address nobody has proven can be aimed at a stranger, so
the receipt is gone and the confirmation is on the page. Don't bring it back.
`tests/unit/contact.test.mjs` checks that a submission sends one email, to `CONTACT_TO`.

## The bot check (Turnstile)

- The widget is "carlton.dev contact form" in Cloudflare, Managed mode, for `carlton.dev` and
  `localhost`. The site key is public and lives in `contact.astro`.
- Cloudflare's script loads when someone first focuses the form. The check runs on send. Most
  people see nothing; if Cloudflare wants a click, a panel covers the form.
- The server asks Cloudflare about every token, and requires the `contact` action and the
  `carlton.dev` hostname. A token works once.
- If Cloudflare doesn't answer, nothing is sent and the form tells the visitor to email.
- A form on `localhost` can't send through the live API, since its token says `localhost`.

## Known gaps

- The rate limit is one Vercel firewall rule, set by hand: POST `/api/contact`, 5 per 10 minutes
  per IP address. There is no global limit, since a bot could use one to lock everyone out.
- The image is whatever the request sent, as long as it is a small PNG. Only Carlton sees it.
