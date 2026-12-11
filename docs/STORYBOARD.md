# Schema Cathedral: 3-minute demo storyboard

**Presenter screen:** https://vnmoorthy.github.io/schema-cathedral/?host (the `?host` shows the Apply fix / Reset buttons; open it once before you go up)
**Audience:** scan the QR code on screen (it opens the same site in join mode)

Before you walk up: open the presenter link, let the intro finish, click the red `invoices` tower, press **Reset demo** once so the tower is red.

| Time | What you do | What you say |
| --- | --- | --- |
| 0:00 – 0:20 | Reload the page. The Blender fly-through plays, then dissolves into the live city. | "Every Supabase project has one setting that decides whether your customers' data is private. You cannot see it. So I made it visible. This is a real Postgres database, right now, as a city." |
| 0:20 – 0:45 | Let the city rotate. Point at the towers, the bridges, the domes. | "Every tower is a table. The height is the row count. The bridges are foreign keys. And these force fields are Row Level Security policies, read live from the Postgres catalog. One tower has no shield. It's glowing red. That's `invoices`. Top left is the score for the whole database: 96 out of 100, one table exposed, 120 rows at risk." |
| 0:45 – 1:15 | Point at the QR code. Wait for orbs to start dropping onto the `visitors` tower. | "Scan this. No sign-up, Supabase anonymous auth. Every light landing on that tower is one of you, live, through Realtime. Now tap **Try to read invoices**." |
| 1:15 – 1:40 | Click **Scan all tables as anonymous** (top left): 1 exposed, 23 blocked. Then click **Probe as anonymous** yourself. The red table of leaked rows appears. Watch the ticker fill with "anonymous read 5 rows". | "That is customer emails, amounts and card digits, on your phone, read with the public key. Nobody hacked anything. RLS is just off. This is the most common Supabase mistake there is." |
| 1:40 – 2:05 | Click **Explain why**. Read the first sentence of the explanation, point at the SQL. | "The auditor reads the table's columns and policies and writes the fix: enable RLS, one policy, owners see their own rows." |
| 2:05 – 2:30 | Click **Apply fix**. Flash, shockwave, the shield closes. Pause for it. | "That just ran real DDL on the database, and every screen in this room saw the shield close at the same moment. Now tap the button again." |
| 2:30 – 2:45 | Click **Probe as anonymous** again: green "0 rows, blocked by RLS". | "Zero rows. Same phone, same query, same key. That's what a policy does, and now you've seen one." |
| 2:45 – 3:00 | Let the city rotate. | "Schema Cathedral. It's open source, it runs on any Supabase project with one SQL function, and it was built tonight on Supabase Auth, Postgres and Realtime. Point it at your own database before someone else does." |

## If something goes wrong

- **Wifi dies:** the site falls back to built-in demo data automatically (a small "demo data" badge appears). Every button still works; skip the QR step.
- **Someone has already applied the fix:** press **Reset demo** and carry on.
- **Phones can't join:** carry on with your own Probe button; the loop works without the audience.

## 10-minute version (for judges at your table)

1. Run the 3-minute loop.
2. Click other towers: show that `payments` and `profiles` have real policies and that the probe returns 0 rows for them.
3. Open the repo and show `get_city()` in `supabase/migrations`: one `security definer` SQL function that reads `pg_class`, `pg_policy` and `pg_constraint`. That is the whole "integration".
4. Show `apply_fix()`: whitelisted DDL, not arbitrary SQL.
5. Show `media/render_intro.py`: the intro is a procedural Blender scene rendered headless.
6. Show `redteam-results.json`: 50 ideas scored by 50 judge personas; this one won with 14 first-place votes and zero vetoes.
