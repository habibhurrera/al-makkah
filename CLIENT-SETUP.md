# Setting up a new client

Everything that changes per client, in the order it should be done. A full setup is
configuration and content — no component code should need editing.

Budget roughly half a day, most of which is waiting for the client to send content.

---

## 0. What to collect first

Ask for all of this before starting, because steps 1–7 stall without it.

| Item | Where it ends up | Blocking? |
|---|---|---|
| Company name | `NEXT_PUBLIC_BRAND_NAME` | Yes |
| Logo (SVG preferred) | `src/components/layout/wordmark.tsx` | No — a wordmark works |
| Brand colours | `src/app/globals.css` | No — the default palette works |
| Typefaces | `src/app/layout.tsx` | No — placeholders work |
| Phone, WhatsApp, email, office address | Admin → Settings | **Yes** — buttons hide without them |
| City and region covered | `src/lib/brand.ts`, `prisma/seed.ts` | Yes |
| Their real verification procedure | `Verification` checks | **Yes** — see step 6 |
| Hero film, if they want one | `NEXT_PUBLIC_HERO_VIDEO_URL` | No — the drawn hero is the default |
| Privacy policy and terms text | New pages | Before go-live |

Everything marked "No" has a working placeholder, so the site can be stood up and demoed
before the client has finished sending content.

---

## 1. Name and market

Set `NEXT_PUBLIC_BRAND_NAME` on the deployment, then redeploy. City, region and the prefix on
property references (`AMK-1042`) are in `src/lib/brand.ts`. Set the prefix before the first
listing and leave it alone afterwards, because references are quoted over the phone.

That propagates to the wordmark, the footer, page titles, the admin panel and the verified
badge. **Do not** go looking for the name elsewhere — body copy is written in the first
person ("we verify", "our team") precisely so it never needs rewriting.

If the client covers a different city, also replace the locality list in `prisma/seed.ts`
before running `npm run db:seed`. Areas are curated, not free text.

---

## 2. Colours and type

`src/app/globals.css` has two blocks that matter:

- `@theme { ... }` — the raw brand scale (`--color-brand-*`, `--color-ink-*`)
- `:root { ... }` — the semantic tokens (`--accent`, `--surface`, `--text`, `--border`)

Change the brand scale and the semantic tokens follow. Roughly ten lines rebrands the whole
site. Check the result at `/styleguide` before going further — it renders every primitive on
one page.

The typeface is loaded in `src/app/layout.tsx` via `next/font/google` and self-hosted at build
time. Swap it there and `--font-sans` and `--font-display` carry it everywhere.

---

## 3. Logo

`src/components/layout/wordmark.tsx` draws the mark and the name. Replace its contents and the
header, footer and mobile menu all follow. Replace `src/app/icon.svg` for the browser tab, and
the small mark in `src/server/share-image.tsx` for link previews.

Keep the header logo under about 40px tall or the sticky header grows and eats the hero.

---

## 4. Infrastructure

Each client gets **their own** Supabase project and Vercel project. Do not share a database
between clients — this is single-tenant by design, and the row-level security policies assume
one agency per database.

```bash
cp .env.example .env.local          # fill in from the new Supabase project
npm.cmd run db:deploy               # apply migrations
psql "$DIRECT_URL" -f prisma/sql/rls-policies.sql
npm.cmd run db:seed                 # areas, amenities, settings row
npm.cmd run db:storage              # the three buckets
npm.cmd run admin:create            # first admin account
```

To show the site before the client has supplied any property, run `npm.cmd run db:demo`. It adds
14 listings labelled "Sample listing". Run `npm.cmd run db:demo:remove` before going live.

Then confirm with `GET /api/health` — it reports database connectivity, reference-data
counts, the active rate-limit store and whether lead notifications are configured.

Disable public sign-ups in Supabase Auth. There is no registration page, but the setting is
the actual guarantee.

---

Put the Supabase project on a paid plan before launch. Free projects pause after a week without
activity, and every listing goes with them until someone presses Restore.

---

## 5. Contact details

Sign in at `/admin`, go to **Settings**, and enter phone, WhatsApp, email and office address.

Until this is done the property pages show no call or WhatsApp buttons and the contact page
shows only the form. That is deliberate — a dead `tel:` link is worse than no link — but it
means an empty Settings page looks like a half-finished site.

---

## 6. The verification procedure

**This is the one step that cannot be skipped or guessed.**

The six checks behind the verified badge are a placeholder. Three of them currently gate the
badge: ownership documents seen, location confirmed, price confirmed with owner.

Replace them with what the agency actually does, and make sure the gating set matches. The
badge is a public trust claim; if it means something different from what the client tells
buyers it means, that is a problem for them and eventually for you.

The checks live in the `Verification` model and the gating logic in
`src/server/actions/admin.ts`.

---

## 7. The hero

Nothing to do. The drawn roofscape needs no footage. To use a film the client owns, host it on
their Supabase storage and set `NEXT_PUBLIC_HERO_VIDEO_URL` and `NEXT_PUBLIC_HERO_POSTER_URL`.

---

## 8. Optional services

Both degrade to a sane default, so neither blocks launch.

**Lead email** — set `RESEND_API_KEY` and `LEAD_NOTIFY_TO`. Leads are always written to the
database and visible at `/admin/leads`; email is a convenience on top.

**Shared rate limiting** — set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. Worth
doing once the site gets real traffic; without it, limits are per serverless instance.

---

## 9. Legal pages

Privacy policy and terms are not written — they are legal documents specific to the client's
jurisdiction and business, and boilerplate would be worse than nothing. Get the text from the
client and add two routes under `src/app/(public)/`, then link them from the footer.

---

## Go-live checklist

- [ ] `src/lib/brand.ts` updated
- [ ] Colours and fonts applied, `/styleguide` reviewed
- [ ] Logo in header and footer
- [ ] Own Supabase project, migrations applied, RLS policies applied
- [ ] Public sign-ups disabled in Supabase Auth
- [ ] Seeded areas match the client's actual coverage
- [ ] Admin account created, password handed over securely
- [ ] Contact details entered at Admin → Settings
- [ ] Verification checks replaced with the client's real procedure
- [ ] Licensed hero film rendered and uploaded
- [ ] Privacy policy and terms published and linked
- [ ] `SUPABASE_SERVICE_ROLE_KEY` confirmed absent from the client bundle
- [ ] `npm.cmd test`, `npm.cmd run lint`, `npm.cmd run build` all clean
- [ ] `GET /api/health` returns `ok`
- [ ] At least one listing published end to end, then deleted
