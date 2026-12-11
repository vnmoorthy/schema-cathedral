# Contributing to Schema Cathedral

Thanks for wanting to help. This project started as a one-evening hackathon build, so there is plenty of room.

## Run it locally

```bash
cd app
npm install
npm run dev
```

With no `.env.local` the app starts in **demo mode** on built-in data. That is enough to work on the 3D scene, the panels and the layout. To work on anything that talks to Supabase, follow the Quickstart in the README.

## Where things live

| Path | What it is |
| --- | --- |
| `app/src/City.tsx` | The 3D scene: towers, shields, bridges, skyline, camera |
| `app/src/App.tsx` | Data loading, Realtime, the score, the scan, the panels, the phone join sheet |
| `app/src/data.ts` | Types, the Supabase client, demo data, the rule-based auditor |
| `supabase/migrations/` | Demo schema, `get_city()`, `apply_fix()`, seed data |
| `supabase/functions/` | `ai-explain` and `stripe-webhook` |
| `media/render_intro.py` | The Blender intro, fully procedural |

## Ground rules

- **The city must not lie.** Anything that looks like data has to come from the database. Scenery (like the distant skyline) stays unlabelled.
- **Probes only read.** Do not add anything that writes to a user's tables.
- **Demo mode keeps working.** Every button should do something sensible with no backend.
- Keep `npm run build` passing. CI runs it on every pull request.

## Good first issues

- Schemas with views, partitioned tables or more than about 60 tables (layout gets crowded)
- A legend explaining the colours
- Keyboard navigation between towers
- Reduced-motion mode

## Reporting security problems

Please do not open a public issue. See [SECURITY.md](SECURITY.md).
