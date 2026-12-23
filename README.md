# Real Estate Platform

A white-label property platform for a single agency, built to be branded per client and deployed per client.

Not a brochure site. Four systems sharing one property engine:

| System | What it is |
|---|---|
| Marketing site | Home, contact — premium, architectural, trust-first |
| Drawn hero | A Hyderabad roofscape that answers the search form, lit for the time of day |
| Public marketplace | Buy and Rent, server-side search and filtering, SEO-indexable property pages |
| Private back office | Seller submissions, verification workflow, lead inbox, admin dashboard |

**Branding is data, not code.** One setting, `NEXT_PUBLIC_BRAND_NAME`, carries the company name. Body copy is written in the first person throughout, so it reads correctly for any client without rewriting. See [CLIENT-SETUP.md](CLIENT-SETUP.md) for the onboarding runbook.

---

## Contents

1. [Quick start](#quick-start)
2. [Environment variables](#environment-variables)
3. [Commands](#commands)
4. [Architecture](#architecture)
5. [Data model](#data-model)
6. [Security model](#security-model)
7. [Tests](#tests)
8. [Admin accounts](#admin-accounts)
9. [How a property reaches the website](#how-a-property-reaches-the-website)
10. [The verification badge](#the-verification-badge)
11. [Media and storage](#media-and-storage)
12. [The homepage hero](#the-homepage-hero)
13. [The maps](#the-maps)
14. [Design system](#design-system)
15. [Deployment](#deployment)
16. [Decisions and why](#decisions-and-why)
17. [What is not built yet](#what-is-not-built-yet)

---

## Quick start

Requires **Node 22 LTS**. Developed on Windows with PowerShell.

```bash
npm.cmd install
npm.cmd run dev
```

> **Windows note.** PowerShell 5.1 does not support `&&` as a command separator, and its
> execution policy usually blocks `npm.ps1`. Use `npm.cmd` rather than `npm`, and put each
> command on its own line or separate them with `;`.

The app runs at `http://localhost:3000`. The public site works without a database; anything
that reads or writes property data needs the environment configured below.

---

## Environment variables

Copy `.env.example` to `.env.local` and fill it in. `.env.local` is gitignored and must never
be committed.

| Variable | Where it comes from | Notes |
|---|---|---|
| `DATABASE_URL` | Supabase → Database → **Transaction pooler** | Port **6543**, keep `?pgbouncer=true` |
| `DIRECT_URL` | Same page → **Session pooler** | Port **5432** |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → API → Project URL | Public |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → API → anon key | Public |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → API → service_role | **Server only.** Bypasses row-level security |
| `SUPABASE_BUCKET_MEDIA` | — | `property-media` |
| `SUPABASE_BUCKET_DOCUMENTS` | — | `property-documents` |
| `SUPABASE_BUCKET_SUBMISSIONS` | — | `submissions` |
| `NEXT_PUBLIC_SITE_URL` | — | Optional. Falls back to the Vercel production URL |
| `UPSTASH_REDIS_REST_URL` | Upstash → REST API | Optional. Without it, rate limits are per-instance |
| `UPSTASH_REDIS_REST_TOKEN` | Same page | Optional. Both must be set together |
| `RESEND_API_KEY` | Resend → API keys | Optional. Without it, no lead email is sent |
| `LEAD_NOTIFY_TO` | — | Optional. Comma-separated recipients |
| `LEAD_NOTIFY_FROM` | — | Optional. Must be a verified sending domain |
| `NEXT_PUBLIC_BRAND_NAME` | — | The company name shown everywhere. Defaults to "Your Company" |
| `NEXT_PUBLIC_HERO_VIDEO_URL` | — | Optional. A film in place of the drawn hero |
| `NEXT_PUBLIC_HERO_POSTER_URL` | — | Optional. Its still image |

Every optional group degrades to a working default. Nothing in the second half of that table
is required to run the site.

### Two gotchas that cost real time

**The legacy direct host does not resolve.** `db.<ref>.supabase.co` is IPv6-only on new
Supabase projects. On an IPv4 network it fails with `ENOTFOUND`. `DIRECT_URL` must use the
**session pooler** (`aws-0-<region>.pooler.supabase.com:5432`), not the legacy host.

**Do not hand-edit the placeholders.** The connection strings in the Supabase dashboard
already contain the project ref and region. Replace the whole line, then swap
`[YOUR-PASSWORD]` for the database password.

---

## Commands

| Command | What it does |
|---|---|
| `npm.cmd run dev` | Development server |
| `npm.cmd run build` | Production build |
| `npm.cmd test` | Run the test suite |
| `npm.cmd run test:watch` | Tests in watch mode |
| `npm.cmd run typecheck` | `tsc --noEmit` |
| `npm.cmd run lint` | ESLint |
| `npm.cmd run db:migrate` | Create and apply a migration (development) |
| `npm.cmd run db:deploy` | Apply migrations (production) |
| `npm.cmd run db:seed` | Seed 42 Hyderabad areas, 20 amenities, site settings |
| `npm.cmd run db:demo` | Add 14 sample listings, each labelled as a sample. Asks first |
| `npm.cmd run db:demo:remove` | Remove them. Real listings are not touched |
| `npm.cmd run db:storage` | Create the three storage buckets, idempotent |
| `npm.cmd run db:studio` | Prisma Studio |
| `npm.cmd run admin:create` | Create an admin account |
| `npm.cmd run admin:manage` | List, deactivate, reactivate, rename, change password, delete |
| `npm.cmd run media:thumbnails` | Generate missing thumbnails for already-published images |

Row-level security policies are applied separately, after the first migration:

```bash
psql "$DIRECT_URL" -f prisma/sql/rls-policies.sql
```

---

## Architecture

```
src/
├─ app/
│  ├─ (public)/            Public site — its own layout with header and footer
│  │   ├─ page.tsx         Homepage
│  │   ├─ buy/ rent/       Marketplace, server-side filtered
│  │   ├─ sell/            Public property submission
│  │   ├─ contact/         Enquiry form plus configured contact channels
│  │   ├─ property/[slug]/ Property detail page and its link preview image
│  │   ├─ area/[slug]/     One page per locality
│  │   ├─ shortlist/       Saved properties, compared side by side
│  │   └─ styleguide/      Internal design-system review page (noindex)
│  ├─ admin/               Outside the public group, so it never renders public chrome
│  │   ├─ login/
│  │   ├─ submissions/     Review, approve, reject
│  │   ├─ properties/      List, publish, verify, feature
│  │   │   ├─ new/         Create a listing directly
│  │   │   ├─ [id]/edit/   Edit a listing
│  │   │   └─ [id]/media/  Gallery manager
│  │   ├─ leads/
│  │   └─ settings/        Contact details shown across the site
│  ├─ api/                 health · properties · inquiries · seller-submissions · admin/property-media
│  ├─ robots.ts sitemap.ts
│  └─ globals.css          Design tokens
├─ components/
│  ├─ ui/                  Primitives — button, badge, card, field, states, layout
│  ├─ property/            Card, filters, results, location map
│  ├─ hero/                Drawn hero, search form, optional film
│  ├─ home/                City map, plot size comparison
│  ├─ shortlist/           Save button and comparison table
│  ├─ forms/               Inquiry form, seller form
│  ├─ admin/               Admin-only components
│  └─ layout/              Header, footer
├─ server/                 ALL database access lives here
│  ├─ auth.ts              requireAdmin, audit log
│  ├─ queries/             Read paths
│  ├─ actions/             Write paths (server actions)
│  └─ services/            Media upload and thumbnails, lead notifications
├─ lib/                    brand · db · supabase · storage · images · units ·
│                          validation · rate-limit · security/csp · hero-config · env
├─ proxy.ts                CSP nonce, session refresh, /admin redirect
└─ types/

tests/                     Vitest — validation, units, CSP, storage, rate limiting
../remotion/               Separate project that renders the hero film
```

**One rule shapes this layout:** components never import Prisma. Every database call goes
through `src/server/`, which is what stops an authorisation check being bypassed by an
accidental import into a component.

### Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · Prisma 7 · PostgreSQL (Supabase) ·
Zod · Leaflet · Vitest · Vercel

---

## Data model

14 tables. The important ones:

| Table | Purpose |
|---|---|
| `Property` | The listing. Includes `areaValue` + `areaUnit` as entered, plus a derived `areaSqFt` |
| `Area` | Localities, admin-managed |
| `PropertyMedia` | Photos, video, floor plans — storage paths and thumbnail paths, never binaries |
| `PropertyDocument` | Ownership papers. Private bucket only, never public |
| `Verification` | The record behind the verified badge, with per-check booleans |
| `SellerSubmission` | Raw public submission, kept separate from `Property` |
| `Inquiry` | Every lead — buy, rent, sell, contact, viewing |
| `AdminUser` | Maps to a Supabase Auth user plus a role |
| `AuditLog` | Append-only trail of consequential admin actions |
| `SiteSetting` | Single row: the agency's phone, WhatsApp, email, address |

### Area units

Property here is quoted in square yards, marla, kanal and square feet interchangeably, so
the uploader picks the unit and the site displays it verbatim. Alongside it, `areaSqFt` is
derived on every write.

Without that derived column, "sort by largest" and the area filter would compare 2 kanal
against 400 sq ft as if they were the same scale — a bug that produces wrong results while
the page still looks correct. `areaSqFt` is recomputed on every create and every edit, and
the conversion table is covered by tests.

---

## Security model

Six independent layers. No single one is trusted alone.

**1. There is no sign-up.** No registration page exists anywhere, and public sign-ups are
disabled in Supabase Auth. Accounts exist only via `npm run admin:create`.

**2. The proxy redirects anonymous visitors** away from `/admin`. This is convenience, not
the security boundary — it runs before the request reaches the handler and cannot be the
only thing standing between a request and privileged data.

**3. `requireAdmin()` runs on every admin query and mutation.** Authenticating with Supabase
is not enough: an active `AdminUser` row must exist for that auth id. The role is read from
the database, never from JWT claims. Sign-in uses `getUser()` (revalidates the token) not
`getSession()` (reads an unverified cookie).

**4. Public input schemas structurally omit privileged fields.** `src/lib/validation/public.ts`
has no field for `status`, `verificationStatus`, `isFeatured`, `adminNotes` or `refNo`, and
the parsed output is the only thing handed to Prisma. A hostile client can send them; they
are stripped before reaching the database. **Covered by tests.**

**5. Row-level security** at the database. Public reads are limited to `PUBLISHED` rows.
`PropertyDocument`, `SellerSubmission`, `Inquiry`, `AuditLog` and `AdminUser` have **no
public policy at all**, so access is denied by default. The audit log is append-only even
for admins.

**6. A Content-Security-Policy, split by path.** `/admin` and `/api` get a fresh nonce per
request, which Next stamps onto every script it emits, so an injected `<script>` — inline or
remote — has no nonce and does not run. Public pages get the same policy without the nonce. `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`
and `form-action 'self'` close the neighbouring holes. Every allowed origin is named; there
are no wildcards. **Covered by tests.**

Plus: rate limiting and honeypot fields on every public form, login limited to 8 attempts per
15 minutes, security headers (`nosniff`, `X-Frame-Options: DENY`, HSTS, Referrer-Policy,
Permissions-Policy), and the image optimiser locked to the project's own Supabase host.

### Why the policy is split

A nonce must be minted per request, and Next can only stamp it on while rendering — so any
route carrying one renders per request and cannot be cached. Measured on the deployed site,
applying nonces everywhere cost about **850ms of TTFB on every visit**, because nothing was
served from the CDN.

That is the right trade inside `/admin`, where a hostile script reaches a session and
privileged actions, and where the pages are dynamic anyway. It is the wrong trade on public
marketing pages, which are cacheable and where the injection vector does not exist: nothing
public renders user content as HTML. React escapes every string it prints, and the only
`dangerouslySetInnerHTML` on the site is a JSON-LD block. Browsers do not execute JSON-LD, but
text containing `</script>` would end the block early, so it goes through `serialiseJsonLd()`,
which escapes it. Do not write listing text into a script tag any other way.

So public pages take `script-src 'self' 'unsafe-inline'` and are statically rendered;
`/admin` and `/api` keep `'nonce-…' 'strict-dynamic'`. Every other directive is identical in
both. Both policies are covered by tests.

**`style-src` keeps `'unsafe-inline'` in both.** React writes inline `style` attributes during
server rendering and a style attribute cannot carry a nonce. A documented exception beats a
policy that is quietly wrong. Injected CSS is a far weaker primitive than injected script.

### Rate limiting has two stores

Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` and counters are shared by every
serverless instance, so the configured budget is the real budget. Leave them unset and the
limiter falls back to an in-memory counter that is per-instance — enough for form spam and
accidental double submits, not for a distributed attacker.

Redis is reached over its REST API with plain `fetch`; there is no SDK dependency. If Redis
is unreachable the limiter falls back to memory rather than failing the request, which is the
right failure direction for a contact form. `GET /api/health` reports which store is live.

---

## Tests

```bash
npm.cmd test
```

77 tests across nine files, run with Vitest. They target the claims this README makes rather
than a coverage number:

| File | What it pins down |
|---|---|
| `tests/validation.test.ts` | Privileged fields are stripped from public input; honeypot rejects; coordinates bounded to the region; search pagination capped |
| `tests/real-form-input.test.ts` | What people really type: phones with spaces, empty optional fields, lowercase and broken search links |
| `tests/json-ld.test.ts` | A listing's text cannot break out of the structured-data script |
| `tests/public-rules.test.ts` | Upload types and sizes; samples are always labelled; the hero follows Hyderabad time |
| `tests/drawing-colours.test.ts` | Drawings on link previews match the ones on the site |
| `tests/storage.test.ts` | A crafted filename cannot escape its folder; every upload key is unique; extensions are sanitised |
| `tests/csp.test.ts` | Nonce and `strict-dynamic` on the admin policy; no `unsafe-eval` in production; hosts named not wildcarded; the public policy stays strict everywhere except `script-src` |
| `tests/rate-limit.test.ts` | The budget is exactly the budget; callers counted separately; windows expire |
| `tests/units.test.ts` | Every unit converts correctly, so filtering and sorting compare like with like |

GitHub Actions runs lint, types, tests and a build on every pull request. The build runs with no
database on purpose: that is what a deploy during a database outage looks like.

These are pure-function tests and need no database, so they run in under a second and are
safe in CI. `server-only` is aliased to an empty module in `vitest.config.ts` — that package
exists to fail a build if server code reaches a client bundle, and there is no such bundle
under a node test runner.

The workflows that genuinely need a database — submission, approval, publishing, verification,
media import — are exercised by hand through the admin UI against a real database, with the
test data deleted afterwards.

---

## Admin accounts

```bash
npm.cmd run admin:create
```

Prompts for email, display name, password (minimum 12 characters) and role. It creates both
the Supabase Auth user and the `AdminUser` row, and rolls back the auth user if the database
row fails, so a half-created account cannot linger.

**It also self-heals.** If the database row exists but its auth user is missing — deleted
from the Supabase dashboard, or by a script — the account looks present while being
impossible to sign into. Re-running `admin:create` detects that and recreates the login
rather than dead-ending on "already exists".

```bash
npm.cmd run admin:manage
```

| Option | Effect |
|---|---|
| Deactivate | Access revoked immediately, live sessions ended, **audit trail intact** |
| Reactivate | Undoes it |
| Delete | Permanent. Requires typing the email again |
| Rename | Changes the display name |
| Set a new password | Also ends any signed-in session |

Deactivating is almost always the right choice for staff who leave; deleting orphans their
audit entries. The script **refuses to remove the last active admin**, because one wrong
keystroke would otherwise lock everyone out.

---

## How a property reaches the website

Two routes in. Both end as an unpublished draft.

**Public submission**

```
Seller fills in /sell with photos and video
        ↓
SellerSubmission row, status SUBMITTED, files in a PRIVATE bucket
        ↓
Admin → Submissions → Approve
        ↓
Creates a Property as DRAFT and UNVERIFIED — still not public
        ↓
Admin → Properties → edit details, add photos, Publish
```

**Walk-in seller**

```
Admin → Properties → Add a property
        ↓
Enter details → redirected straight to the photo page
        ↓
Upload photos → Publish
```

Approving a submission **copies** it into a listing. The seller's original submission stays
untouched as a record of exactly what they sent, which matters if there is ever a
disagreement about a price or a claim.

Publishing and verifying are separate decisions with separate buttons and separate audit
entries, so an ordinary text edit can never quietly publish or verify a property.

When `RESEND_API_KEY` and `LEAD_NOTIFY_TO` are set, a new enquiry or submission also sends an
email. The lead is written to the database first and the notification cannot fail the
request — a mail outage costs a notification, never a lead.

---

## The verification badge

"Verified" is an earned database state, not a label in the markup.

The admin records six checks. Three are **required**:

- Ownership documents seen
- Location confirmed
- Price confirmed with owner

The other three — supporting documents, photos and video checked, site visited — are recorded
and shown on the listing but do not by themselves grant the badge. If the three required
checks are not all ticked, the status stays `IN_PROGRESS` and the badge does not appear.

The `VerifiedBadge` component takes a boolean derived server-side from
`Property.verificationStatus`. The client never receives the raw status, so there is no code
path that renders the badge without a backing verification record.

> The six checks are a **placeholder for the client's real procedure**. They should be
> replaced with what the agency actually does before the badge is shown to the public.

---

## Media and storage

Files go from the browser straight to Supabase. The site checks the name, type and size, then
signs a link that is good for one file at one path. Vercel refuses any request over 4.5 MB, so
files sent through the site itself would fail for most phone photos. Photos are also shrunk in
the browser first, which saves the seller's data and removes the GPS position.

Three Supabase buckets, created by `npm run db:storage`:

| Bucket | Access | Limit |
|---|---|---|
| `property-media` | **Public** | 50 MB — published photos and video |
| `property-documents` | Private | 20 MB — ownership papers, never public |
| `submissions` | Private | 50 MB — raw seller uploads |

A seller's upload never becomes public on its own. Moving a file from the private submissions
bucket into the public media bucket is an explicit, per-file admin decision, recorded in the
audit log. That is what stops an unverified photo — or someone's ownership document —
appearing on the website.

Admins view private files through **10-minute signed URLs** minted per request, so a browser
tab left open on a shared machine stops showing them.

The import action only accepts paths belonging to that listing's own submission. Without that
check, a crafted request could name any object in the private bucket and copy it into public
view.

Cross-bucket copying is a download-then-upload, because Supabase can only copy within a
bucket. The original submission file is left in place.

### Thumbnails

Every image entering a listing's gallery — by admin upload or by importing an approved
submission — gets a WebP thumbnail generated beside it, capped at 800px wide, in
`<propertyId>/thumbs/`. Both routes go through `src/server/services/media-upload.ts`, so
neither can drift from the other.

Cards, gallery tiles and the admin grid render the thumbnail; the detail-page hero renders the
original. Without this, a results page showing twelve listings makes the image optimiser fetch
twelve full-size originals — 3–8 MB each straight off a phone — before it can resize anything.

A failed thumbnail is a slower card, not a failed upload: the gallery falls back to the
original, and `npm run media:thumbnails` fills the gap later. Deleting a file removes its
thumbnail too. The resize also strips EXIF, which on a phone photo carries GPS coordinates.

---

## The homepage hero

The hero is a drawing of a Hyderabad neighbourhood: flat roofs, water tanks, a tiled dome and
the wind catchers the city was known for. It is a picture of the place rather than of one
building, so it needs no footage and no client photography.

- It is lit for the hour in Hyderabad: day, dusk or night (`src/lib/daylight.ts`).
- Choosing a property type, or clicking a building, lights up that kind of building and fades
  the rest. The search form beside it works the same with a keyboard or screen reader.
- `scripts/build-roofscape.mts` generates it from the shapes in `src/lib/drawing/`. The same
  shapes draw the stand-in for a listing that has no photos, always captioned as a drawing.

**Using a film instead.** Set `NEXT_PUBLIC_HERO_VIDEO_URL`. The construction film is still in
the repository, so `/hero/construction.mp4` brings it back exactly as it was. Visitors who ask
for reduced motion or reduced data get the poster image only. Only use footage the client owns.

---

## The maps

| Where | What it is |
|---|---|
| Homepage and area pages | A drawing of the city from OpenStreetMap data, saved in `public/map/`. No tiles, no script |
| Buy and Rent, map view | Leaflet, with each price as a marker |
| Property page | Leaflet, with a shaded circle around the point |
| Admin, edit a listing | Leaflet. Click to set the location |

The circle on the property page is deliberate. Coordinates come from the seller's phone or from
an admin's click, both accurate to a plot and not a doorstep, and a sharp pin would claim more.

Leaflet loads only when a map comes into view. `scripts/build-city-map.mts` rebuilds the city
drawing. The OpenStreetMap credit under each map is a condition of using the data: keep it.

> **Changing tile provider.** `src/lib/map-tiles.ts` is the one file to change.
> OpenStreetMap's public tiles are free and keyless, but their usage policy is written for
> modest traffic. A busy deployment should move to a provider with an SLA and add that host to
> `img-src` in `src/lib/security/csp.ts`. Changing one without the other shows a grey map.

---

## Design system

`src/app/globals.css`, reviewable at `/styleguide`.

Components reference **semantic tokens** (`--accent`, `--surface`, `--text`, `--border`),
which point at a **brand scale**. Editing about ten lines in one file rebrands the entire site
— no component changes.

- Ajrak indigo and madder red, with the turquoise of Hala tiles for verified marks
- One type family, Archivo, set wide for headings
- Radii of 2 to 10px, one easing curve, nothing over 400ms on interface elements
- A visible focus ring everywhere, and `prefers-reduced-motion` respected everywhere

---

## Deployment

Vercel, deploying from `main`. Every push deploys automatically; a build takes about a minute.

1. Import the repository at vercel.com/new
2. Settings → General → **Node.js Version → 22.x**
3. Settings → Environment Variables → paste the contents of `.env.local`
4. Confirm `SUPABASE_SERVICE_ROLE_KEY` did **not** get a `NEXT_PUBLIC_` prefix — that would
   inline it into the browser bundle and hand every visitor full database access
5. Redeploy; environment variables only take effect on a new build

Migrations are **not** run by the build. Run them deliberately from a machine that has
`DIRECT_URL`, so a failed build cannot leave a half-migrated database.

`GET /api/health` returns database connectivity, reference-data counts, which rate-limit store
is active and whether lead notifications are configured. It returns an opaque 503 on failure
rather than leaking the reason.

---

## When the database is down

A free Supabase project pauses after a week without activity, and its address stops resolving.
`vercel.json` has a daily job that calls `/api/health`, which reads the database, to keep it
awake. It is not a guarantee: a production site should be on a paid plan.

To bring a paused project back, open it in the Supabase dashboard and press **Restore**.

Meanwhile the public site stays up:

- Listings already viewed keep showing their last good copy
- Buy and Rent say listings are not loading. They never say there are none
- Forms keep what was typed. If the database refuses an enquiry, it is emailed instead when
  lead email is configured, and otherwise the visitor is told it was not sent
- `/api/health` returns 503, so an uptime monitor pointed at it will notice first

---

## Decisions and why

| Decision | Reasoning |
|---|---|
| One Next.js app, not a separate backend | SSR for SEO, API and admin in one deploy; a separate service doubles ops for no benefit at this scale |
| Supabase Data API **disabled** | The app reaches Postgres through Prisma server-side. The auto-generated REST API would expose the schema to anyone holding the anon key, for no gain |
| Brand name in one module, body copy in first person | Copy that says "we" reads correctly for every client and never needs rewriting; onboarding is one file, not an audit of forty components |
| Sub-categories as query params, not routes | `/buy?type=house` and `/buy?type=plot` are one marketplace with a filter — one property engine behind everything |
| Filtering in Postgres, never in the browser | Indexed columns, bounded page sizes; the browser never receives the listing set |
| `refNo` and `slug` immutable after creation | The reference is quoted to buyers by phone; changing the slug breaks every shared link and search result |
| Unknown search parameters are ignored one by one | A shared link with one bad value should still show results, not an unfiltered page |
| Sample listings labelled from their reference | Anything starting `DEMO-` shows "Sample listing" and stays out of search engines. No flag to forget |
| Remotion for authoring, `<video>` for playback | Remotion generates the hero from geometry and normalises the output; shipping its player to play a static file would not |
| CSP nonces on `/admin` only | Nonces force per-request rendering. Worth 850ms on pages holding a session; not worth it on cacheable marketing pages with no HTML injection vector |
| Thumbnails generated on write, not on read | An on-demand resizer needs a cache, a cache key and an eviction story. Generating once at upload is a single write path and no runtime moving parts |
| Leaflet over an embedded map iframe | An iframe is a third-party frame reading the visitor's IP on every property page. Leaflet renders locally and only fetches tile images |
| CSP nonces over experimental hash-based SRI | SRI would have kept the route cache, but it is an experimental flag. That is a liability in code someone else maintains |
| Notifications optional, database first | A fresh deployment has no mailbox. A hard dependency on one would make the enquiry form fail for a client who has not configured it |
| No testimonials section | Inventing customer quotes would be a false claim. Add one when real ones exist |
| Admin panel outside the `(public)` route group | It never renders public navigation, and no link leads there from the website |

---

## What is not built yet

**Needs information from the client** — see [CLIENT-SETUP.md](CLIENT-SETUP.md):

- Logo, brand colours, typefaces
- Company name and description
- Office address, phone, WhatsApp, email — added at Admin → Settings
- **The real verification procedure** — the six checks are a placeholder
- Testimonials
- Privacy policy and terms

**Not implemented:**

- Public user accounts and saved searches. The shortlist lives in the visitor's own browser
- `Project` entity for an agency's own developments — `Property.projectId` is reserved and
  inert
- Integration tests against a live database; the workflows that need one are still verified
  by hand
