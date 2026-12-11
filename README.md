<div align="center">

# 🏛️ Schema Cathedral

### See your database's security. Literally.

**One SQL function turns any Supabase schema into a living 3D city.**<br/>
Tables are towers. Foreign keys are bridges. RLS policies are shields. Leaks burn red.

[![CI](https://github.com/vnmoorthy/schema-cathedral/actions/workflows/ci.yml/badge.svg)](https://github.com/vnmoorthy/schema-cathedral/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/live-demo-ff7a2f?style=flat-square)](https://vnmoorthy.github.io/schema-cathedral/)
![Supabase](https://img.shields.io/badge/Supabase-Auth_·_Postgres_·_Realtime-3ecf8e?style=flat-square&logo=supabase&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-React_Three_Fiber-111111?style=flat-square&logo=threedotjs&logoColor=white)
![Blender](https://img.shields.io/badge/Blender-rendered_intro-e87d0d?style=flat-square&logo=blender&logoColor=white)
[![License: MIT](https://img.shields.io/badge/license-MIT-ffffff?style=flat-square)](LICENSE)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-ffb35c?style=flat-square)](CONTRIBUTING.md)

[**▶ Live demo**](https://vnmoorthy.github.io/schema-cathedral/) ·
[Quickstart](#quickstart) ·
[Use it on your own schema](#use-it-on-your-own-schema) ·
[How it works](#how-it-works) ·
[Roadmap](#roadmap) ·
[Slides](https://vnmoorthy.github.io/schema-cathedral/deck.html) ·
[3-minute pitch](docs/PITCH.md)

<img src="media/screenshot-city.png" alt="A Supabase schema rendered as a city at night: 25 towers under glass shields, one tower burning red" width="820" />

<sub>The hosted demo: 25 real Postgres tables. The red tower is <code>invoices</code>, the one table with Row Level Security off.</sub>

</div>

---

## Contents

- [The problem](#the-problem)
- [What it does](#what-it-does)
- [Try it in 30 seconds](#try-it-in-30-seconds)
- [Quickstart](#quickstart)
- [Use it on your own schema](#use-it-on-your-own-schema)
- [How it works](#how-it-works)
- [Project status](#project-status)
- [Roadmap](#roadmap)
- [FAQ](#faq)
- [Security notes](#security-notes)
- [Contributing](#contributing)

## The problem

Row Level Security is the most important setting in a Supabase project, and it is invisible.

A table with RLS and a table without it look exactly the same in your code, your dashboard and your tests. The difference only shows up when someone reads your customers' data with the public key that ships in every browser bundle. Nobody hacked anything. A flag was off.

Schema Cathedral makes that flag something a whole room can see, and then proves it from the outside.

## What it does

<img src="media/screenshot-audit.png" alt="Scan results, leaked rows and the auditor's explanation next to the red invoices tower" width="820" />

| | What you get | Why it is real |
| --- | --- | --- |
| **See** | Every table as a tower sized by row count, every foreign key as a bridge, every RLS policy as a shield | One SQL function reads `pg_class`, `pg_policy` and `pg_constraint` |
| **Score** | A security score for the whole database: shielded tables out of total, policies, and rows at risk | Computed from the live catalog. It moves when you fix a table |
| **Scan** | *Scan all tables as anonymous*: one click probes every table from the outside | A real `select` per table with the public key, sorted into exposed, blocked by RLS, and public by an explicit policy |
| **Prove** | Probe one table and read the rows you should not be able to read | Runs in your own browser session, not on a server you have to trust |
| **Explain** | The auditor says who can read the table and writes the policy | Rule-based out of the box. OpenAI-backed when a key is set |
| **Fix** | Apply the policy and the shield closes | Real DDL through a whitelisted `security definer` function, then a Realtime broadcast |
| **Join** | A room scans a QR code and each person becomes a light on the `visitors` tower | Supabase anonymous Auth, Postgres Changes, Presence |

Also in the box: a click-to-fly camera, an offline demo mode that keeps every button working if the network dies, presenter-only controls (`?host`), and a cinematic intro rendered headless in Blender from [one Python script](media/render_intro.py).

<details>
<summary>The cinematic intro</summary>
<br/>
<img src="media/hero.gif" alt="Blender-rendered fly-through of the city" width="640" />
</details>

## Try it in 30 seconds

1. Open the [live demo](https://vnmoorthy.github.io/schema-cathedral/).
2. Click **Scan all tables as anonymous** (top left). You should see `1 exposed: invoices`.
3. Click the red tower, then **Probe as anonymous**. Those rows are coming back to your browser with the public key.
4. Click **Explain why** to see the policy that fixes it.

The **Apply fix** and **Reset demo** buttons only appear when the site is opened with `?host`, so a room full of people cannot fight over the demo state.

## Quickstart

Run the whole demo on your own Supabase project:

```bash
git clone https://github.com/vnmoorthy/schema-cathedral && cd schema-cathedral
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push            # demo schema, RPCs, policies, seed data
npx supabase config push        # enables anonymous sign-ins

cd app
cp .env.example .env.local      # VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm install && npm run dev
```

Optional extras (see [Project status](#project-status)):

```bash
npx supabase functions deploy ai-explain stripe-webhook --no-verify-jwt
npx supabase secrets set OPENAI_API_KEY=sk-...            # OpenAI-backed auditor
npx supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...  # gold districts
```

No Supabase project? `npm run dev` with no `.env.local` starts in demo mode on built-in data.

## Use it on your own schema

The city is driven by a single function, [`get_city()`](supabase/migrations/20261210000000_init.sql). It introspects whatever is in `public` and returns one JSON document:

```jsonc
{
  "tables": [
    { "name": "invoices", "rows": 120, "rls": false, "policies": [], "columns": [{ "name": "id", "type": "uuid" }] }
  ],
  "fks": [{ "from": "invoices", "to": "projects", "column": "project_id" }]
}
```

To point Schema Cathedral at an existing project, install only `_count_rows` and `get_city` from the migration, then run the app against that project. You do not need the demo tables, `apply_fix`, or `reset_demo`.

Two things to decide first:

- `get_city()` exposes table names, row counts and policy expressions. The demo grants it to `anon` on purpose. On a real project, grant it to a role you trust instead.
- The scan and probe send ordinary `select` requests with the key you configure. They only ever read.

## How it works

```mermaid
flowchart LR
  subgraph Room["The room"]
    P["📱 Phones<br/>join + probe"]
    S["🖥️ Presenter<br/>3D city · React Three Fiber"]
  end

  subgraph Supabase["Supabase project"]
    A["Auth<br/>anonymous sign-in"]
    DB[("Postgres<br/>schema + RLS")]
    RPC["RPC<br/>get_city · apply_fix · reset_demo"]
    RT["Realtime<br/>Changes · Broadcast · Presence"]
    EF["Edge Functions<br/>ai-explain · stripe-webhook"]
  end

  BL["Blender<br/>render_intro.py"]

  P -- "signInAnonymously" --> A
  P -- "insert visitor · select invoices" --> DB
  S -- "rpc get_city" --> RPC
  RPC -- "pg_catalog" --> DB
  S -- "rpc apply_fix" --> RPC
  DB -- "INSERT visitors" --> RT
  RT -- "lights, shields" --> S
  S -. "optional" .-> EF
  BL -. "intro.mp4" .-> S
```

The loop the demo is built around:

```mermaid
sequenceDiagram
  participant Phone
  participant City as Presenter (city)
  participant API as Supabase Data API
  participant PG as Postgres
  participant RT as Realtime

  City->>API: rpc get_city()
  API->>PG: read pg_class, pg_policy, pg_constraint
  PG-->>City: tables, row counts, RLS flags, policies, FKs
  Phone->>API: signInAnonymously, insert visitor
  PG-->>RT: INSERT on visitors
  RT-->>City: a new light on the visitors tower
  Phone->>API: select * from invoices
  API-->>Phone: rows (RLS is off)
  City->>API: rpc apply_fix('invoices')
  API->>PG: enable RLS, create policy
  City->>RT: broadcast "fix"
  Phone->>API: select * from invoices
  API-->>Phone: [] (blocked by RLS)
```

| Layer | Built with |
| --- | --- |
| Frontend | React 19, Vite, Three.js via React Three Fiber and drei, bloom post-processing on wide screens |
| Auth | Supabase anonymous sign-in. The visitor's JWT is what the leak probe runs under |
| Database | Postgres catalogs, `security definer` RPCs, RLS policies, whitelisted DDL for the live fix |
| Realtime | Postgres Changes (visitors, districts), Broadcast (fix, reset, probe), Presence (live viewers) |
| Edge Functions | `ai-explain` (OpenAI with model fallback), `stripe-webhook` (signature check, idempotent upsert) |
| Intro | Procedural Blender scene rendered headless, encoded with ffmpeg |

```
app/                  React + Three.js frontend (Vite)
supabase/migrations/  Schema, RLS, introspection and fix RPCs, seed data
supabase/functions/   ai-explain, stripe-webhook
media/                Blender script, screenshots
docs/                 Pitch, storyboard, slide deck
```

## Project status

This was built solo in one evening at **Supabase Builder Day × Codex Community, San Francisco** (Dec 10, 2026). Here is exactly what is live in the hosted demo and what is in the repo but not switched on.

| Piece | Hosted demo | Notes |
| --- | --- | --- |
| 3D city from the real Postgres catalog | ✅ live | 25 tables, 23 foreign keys |
| Security score and whole-database anonymous scan | ✅ live | |
| Anonymous Auth, room join, Realtime | ✅ live | Tested with one device at a time. Not yet tested with a full room |
| Leak probe, live fix (`apply_fix`), reset | ✅ live | Verified end to end against the hosted database |
| Blender intro | ✅ live | Colour-graded to the current theme |
| Auditor | ✅ rule-based | The OpenAI-backed `ai-explain` function is written but not deployed |
| Stripe gold districts | ⏳ code only | Webhook function, `districts` table and rendering exist. No Payment Link wired |
| Storage snapshots | ⏳ bucket and policies only | No upload button yet |

## Roadmap

- [ ] Deploy the OpenAI-backed auditor and show which model answered
- [ ] "View as" probes: run the scan as any role or user, not only anonymous
- [ ] Policy history: replay how a schema's shields changed across migrations
- [ ] CI mode: `npx schema-cathedral audit` that fails a build when the score drops
- [ ] Multi-schema cities (`auth`, `storage`, custom schemas as districts)
- [ ] Stripe districts and Storage snapshots switched on in the hosted demo
- [ ] Write and update/delete probes, not only reads

Ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## FAQ

**Is the leak in the demo real?**
Yes. `invoices` really has RLS off and the rows really reach your browser. All of the data is fake and the leak is deliberate.

**Does it need my service role key?**
No. The frontend only uses the public key. Introspection happens inside Postgres through `get_city()`.

**Can I use it on a production database?**
Install only `get_city()` and restrict who can execute it. Do not install `apply_fix()` or `reset_demo()`; they are written for the demo table.

**What is the skyline in the distance?**
Scenery. Every labelled tower is a real table. The dim unlabelled buildings on the horizon are not.

**Why a city?**
Because "one of your tables is public" is easy to ignore in a linter and hard to ignore when it is the only building on fire.

## Security notes

- All seed data is fake.
- `apply_fix()` and `reset_demo()` are `security definer` functions whitelisted to the single demo table. They cannot run arbitrary SQL.
- The Data API is read-only for `anon` and `authenticated`, except a column-limited insert into `visitors`.
- The Stripe webhook verifies the `Stripe-Signature` HMAC and is idempotent on the Checkout Session id.
- Found a problem? See [SECURITY.md](SECURITY.md).

## Contributing

Bug reports, schema edge cases and visual ideas are all welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). The app runs in demo mode with no backend, so you can work on the 3D scene without a Supabase project.

## How the idea was chosen

50 candidate ideas were generated, then scored, voted on and attacked by a red team of 50 judge-persona agents (room voters, Supabase staff, Stripe and OpenAI people). Schema Cathedral won with 14 first-place votes and zero vetoes. The build follows the red team's strongest advice: cut everything except one unbroken, real loop. Full results are in [`redteam-results.json`](redteam-results.json).

## License

[MIT](LICENSE)

<div align="center">
<sub>If this made Row Level Security click for you, a ⭐ helps the next person find it.</sub>
</div>
