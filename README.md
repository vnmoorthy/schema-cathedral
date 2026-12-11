<div align="center">

# 🏙️ Schema Cathedral

### Your Supabase database as a living 3D city.

[![Live demo](https://img.shields.io/badge/live-demo-ff7a2f?style=for-the-badge)](https://vnmoorthy.github.io/schema-cathedral/)
![Supabase](https://img.shields.io/badge/Supabase-Auth_·_Postgres_·_Realtime-3ecf8e?style=for-the-badge&logo=supabase&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-React_Three_Fiber-111111?style=for-the-badge&logo=threedotjs&logoColor=white)
![Blender](https://img.shields.io/badge/Blender-rendered_intro-e87d0d?style=for-the-badge&logo=blender&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-ffffff?style=for-the-badge)

**Tables are towers. Foreign keys are bridges. RLS policies are force fields. Leaks glow red.**

[**▶ Live demo**](https://vnmoorthy.github.io/schema-cathedral/) · [Architecture](#architecture) · [Run it on your own project](#run-it-on-your-own-supabase-project) · [3-minute demo script](docs/STORYBOARD.md) · [Slides](https://vnmoorthy.github.io/schema-cathedral/deck.html)

![Schema Cathedral](media/hero.gif)

*Built solo in 90 minutes at **Supabase Builder Day × Codex Community, San Francisco** (Dec 10, 2026).*

</div>

---

## What it does at a glance

Schema Cathedral is an outside-in Row Level Security audit you can watch.

| | What you get | How it is real |
| --- | --- | --- |
| **See** | Every table as a tower, every foreign key as a bridge, every RLS policy as a force field | One SQL function reads `pg_class`, `pg_policy`, `pg_constraint`. The hosted demo has 25 tables |
| **Score** | A security score for the whole database: shielded tables out of total, and how many rows are at risk | Computed live from the catalog; it moves when you fix a table |
| **Scan** | "Scan all tables as anonymous": one click probes every table from the outside with the public key | Real `select` per table. Results are split into exposed, blocked by RLS, and public by an explicit policy |
| **Prove** | Probe one table and read the rows you should not be able to read | Runs in your own browser session |
| **Explain** | The auditor says who can read the table and writes the policy | Rule-based out of the box, OpenAI-backed when a key is set |
| **Fix** | Apply the policy; the shield closes on every screen in the room | Real DDL through a whitelisted `security definer` function + Realtime Broadcast |
| **Join** | The room scans a QR code and becomes lights on the `visitors` tower | Anonymous Auth, Postgres Changes, Presence |

## Why

Row Level Security is the single most important thing in a Supabase project, and it is invisible. A table without RLS looks exactly like a table with it, right up until somebody reads your customers' data with the public anon key.

Schema Cathedral makes that visible to a whole room at once:

- It reads the **real Postgres catalog** of a Supabase project and raises a city from it.
- Tables protected by RLS sit inside a **cyan force field**. A table with RLS off **pulses red** with its gate open.
- Everyone in the room scans a QR code, signs in anonymously, and **their own phone reads the leaked rows**. No slides, no trust-me.
- One click asks an AI auditor to explain the leak and write the policy. One more click applies it, and the **shield snaps shut on every screen in the room at the same moment**. The same phones now get zero rows.

## The 60-second loop

| Step | What the room sees | What is really happening |
| --- | --- | --- |
| 1 | A Blender fly-through dissolves into a live neon city | `get_city()` RPC introspects `pg_catalog` (tables, row counts, FKs, RLS flags, policies) |
| 2 | Phones join, orbs of light drop onto the `visitors` tower | Supabase anonymous Auth → insert → Realtime Postgres Changes; Presence drives the live counter |
| 3 | The `invoices` tower pulses red; phones tap **Try to read invoices** and see real rows | A plain `select` with the visitor's own session. RLS is off, so the Data API returns everything |
| 4 | **Explain why** explains the leak and writes the SQL | The auditor reads the table's columns + policies. With an OpenAI key set, Edge Function `ai-explain` asks a model; otherwise the built-in rule-based auditor answers |
| 5 | **Apply fix**: flash, shockwave, shield closes on every screen | `apply_fix()` runs `alter table … enable row level security` + `create policy`, then a Realtime Broadcast |
| 6 | Phones tap again: **0 rows, blocked by RLS** | Same query, same session, now filtered by the new policy |
| 7 | *(optional, needs Stripe keys)* Someone pays $5 in Stripe test mode and a gold tower rises | Stripe Checkout → signed webhook → Edge Function → `districts` row → Realtime |

## Features

- **Schema → city generator**: towers sized by row count, labelled, clickable, with a camera fly-to. The hosted demo has 25 real tables. The dim, unlabeled skyline in the distance is scenery; every labelled tower is a real table.
- **Foreign-key bridges** with light pulses travelling along them.
- **RLS force fields** and red "RLS OFF" warning rings, driven by `pg_class.relrowsecurity` and `pg_policy`.
- **Security score**: shielded tables out of total, policies, foreign keys and rows at risk, live in the header.
- **Scan all tables**: probes every table as an anonymous client and sorts them into exposed, blocked by RLS, and public by policy.
- **Real leak probe**: runs the query from your own browser session and shows you the rows you should not be able to see.
- **Policy auditor**: plain-English explanation plus the SQL fix for the selected tower. Rule-based out of the box; OpenAI-backed when a key is set.
- **Live fix, live reset**: apply the policy and watch every connected screen update; reset to run the demo again. These presenter controls only appear when the site is opened with `?host`.
- **Room mode**: QR join, anonymous sign-in, one orb of light per person, live viewer count.
- **Stripe districts**: a completed test payment raises a gold skyscraper with the patron's name on every screen.
- **Blender-rendered cinematic intro** (script included, fully procedural).
- **Offline demo mode**: if the network dies on stage, the city runs on built-in data and every button still works.

## Status (honest version)

This was built in one 90-minute sitting. What is live in the hosted demo and what is in the repo but not switched on:

| Piece | Hosted demo | Notes |
| --- | --- | --- |
| 3D city from the real Postgres catalog (`get_city`) | ✅ live | 25 tables, 23 foreign keys |
| Security score and whole-database anonymous scan | ✅ live | |
| Anonymous Auth, room join, Realtime (Postgres Changes, Broadcast, Presence) | ✅ live | |
| Real leak probe, live fix (`apply_fix`), reset | ✅ live | verified end to end |
| Blender intro | ✅ live | `media/render_intro.py` |
| Policy auditor | ✅ built-in rule-based auditor | `supabase/functions/ai-explain` (OpenAI-backed) is written but not deployed: needs `supabase functions deploy` + an `OPENAI_API_KEY` secret |
| Stripe gold districts | ⏳ code only | `supabase/functions/stripe-webhook` + the `districts` table and Realtime rendering exist; needs a Stripe test Payment Link and webhook secret |
| Storage snapshots | ⏳ bucket + policies only | no upload button in the UI yet |

## Architecture

```mermaid
flowchart LR
  subgraph Room["The room"]
    P["📱 Phones<br/>join sheet + probe"]
    S["🖥️ Projector<br/>3D city (React Three Fiber)"]
  end

  subgraph Supabase["Supabase project"]
    A["Auth<br/>anonymous sign-in"]
    DB[("Postgres<br/>demo schema + RLS")]
    RPC["RPC<br/>get_city · apply_fix · reset_demo"]
    RT["Realtime<br/>Postgres Changes · Broadcast · Presence"]
    EF1["Edge Function<br/>ai-explain"]
    EF2["Edge Function<br/>stripe-webhook"]
    ST["Storage<br/>snapshots bucket"]
  end

  OAI["OpenAI model"]
  STR["Stripe Checkout<br/>(test mode)"]
  BL["Blender<br/>render_intro.py → intro.mp4"]

  P -- "signInAnonymously" --> A
  P -- "insert visitor / select invoices" --> DB
  S -- "rpc get_city" --> RPC
  RPC -- "pg_catalog introspection" --> DB
  S -- "rpc apply_fix" --> RPC
  DB -- "INSERT visitors, districts" --> RT
  RT -- "orbs, shields, gold towers" --> S
  RT -- "fix / reset / probe events" --> P
  S -- "invoke" --> EF1
  EF1 --> OAI
  P -- "pay $5" --> STR
  STR -- "signed webhook" --> EF2
  EF2 -- "upsert districts (service role)" --> DB
  BL -. "cinematic intro" .-> S
```

### How each sponsor tool is used

| Tool | Used for |
| --- | --- |
| **Supabase Auth** | Anonymous sign-in so 270 people can join in one tap; the visitor's JWT is what the leak probe runs under |
| **Supabase Postgres** | The demo schema, `pg_catalog` introspection via `security definer` RPCs, RLS policies, whitelisted DDL for the live fix |
| **Supabase Realtime** | Postgres Changes (new visitors, new districts), Broadcast (fix / reset / probe events), Presence (live viewers) |
| **Supabase Edge Functions** | `ai-explain` (OpenAI call with fallback) and `stripe-webhook` (signature verification, idempotent upsert). Written, not yet deployed to the hosted demo |
| **Supabase Storage** | Public `snapshots` bucket for shareable city images (bucket and policies only so far) |
| **Stripe** | Payment Link / Checkout in test mode; the webhook is what changes the shared scene. Code only, not yet wired in the hosted demo |
| **OpenAI** | An OpenAI model powers the auditor once an `OPENAI_API_KEY` secret is set (`supabase/functions/ai-explain`). Not yet switched on in the hosted demo |
| **Blender** | `media/render_intro.py` procedurally builds and renders the intro fly-through |

## Run it on your own Supabase project

```bash
git clone https://github.com/vnmoorthy/schema-cathedral && cd schema-cathedral
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push            # demo schema, RPCs, policies, seed data
npx supabase config push        # enables anonymous sign-ins
npx supabase functions deploy ai-explain stripe-webhook --no-verify-jwt
npx supabase secrets set OPENAI_API_KEY=sk-...          # optional: without it the auditor uses the built-in explainer
npx supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_... # optional: for gold districts

cd app
cp .env.example .env.local      # fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm install && npm run dev
```

To point the city at **your own schema**, you only need `get_city()` from the migration: it introspects whatever is in `public`.

## Security notes

- All seed data is fake. The `invoices` leak is deliberate and is the point of the demo.
- `apply_fix()` and `reset_demo()` are `security definer` functions whitelisted to the single demo table; they cannot run arbitrary SQL.
- The API is read-only for `anon` / `authenticated` except a column-limited insert into `visitors`.
- The Stripe webhook verifies the `Stripe-Signature` HMAC and is idempotent on the Checkout Session id.

## How the idea was chosen

50 candidate ideas were generated and then scored, voted on and attacked by a red team of 50 judge-persona agents (room voters, Supabase staff, Stripe and OpenAI people). Schema Cathedral won with 14 first-place votes and zero vetoes. The build follows the red team's strongest advice: cut everything except one unbroken, real loop. Full results: [`redteam-results.json`](redteam-results.json).

## Repo layout

```
app/                  React + Three.js frontend (Vite)
supabase/migrations/  Schema, RLS, introspection + fix RPCs, seed data
supabase/functions/   ai-explain, stripe-webhook
media/                Blender script, hero image
docs/                 Slide deck and 3-minute storyboard
```

## License

MIT
