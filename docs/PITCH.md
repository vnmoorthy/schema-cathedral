# Schema Cathedral: the 3-minute pitch

**Before you go up:** open https://vnmoorthy.github.io/schema-cathedral/?host, click the `invoices` tower, and press **Reset demo** if it is not red.

**0:00 — reload the page, let the intro play**

> Every Supabase project has one setting that decides whether your customers' data is private or public. It's called Row Level Security, and you can't see it. A table with it and a table without it look identical, right up until someone reads your users' data with the public key that ships in every browser. So tonight I made it visible.

**0:25 — the city appears**

> This is a real Postgres database, live. Every tower is a table, 25 of them. Height is row count. The bridges are foreign keys. The glass shields are RLS policies, read straight from the Postgres catalog. And one tower has no shield. It's burning red. That's `invoices`.

**0:50 — point top left, click *Scan all tables as anonymous***

> Up here is the score for the whole database: 96 out of 100. One table exposed, 120 rows at risk. Don't take my word for it. That button just hit every table from the outside, as an anonymous stranger. Twenty-three held. One leaked.

**1:15 — point at the QR code**

> Now you do it. Scan this. No sign-up, that's Supabase anonymous auth. You're now a light on that tower. Tap *Try to read invoices*.
>
> *(pause)* That's customer emails and card digits, on your phone. Nobody hacked anything. RLS is just off.

**1:45 — click *Explain why***

> The auditor reads the table's columns and policies and writes the fix: enable RLS, one policy, owners see only their own rows.

**2:05 — click *Apply fix*, pause for the flash**

> That just ran real DDL on the database. Score: 100. Now tap that button on your phone again.
>
> *(pause)* Zero rows. Same phone, same key, same query.

**2:35 — let the city turn**

> That's Schema Cathedral. One SQL function turns any Supabase schema into this: a security audit you can watch. Built tonight on Supabase Auth, Postgres and Realtime, with an intro rendered in Blender. It's open source. Point it at your own database, before somebody else does.

## If something goes wrong

- **Phones do not join:** skip the QR beat and click **Probe as anonymous** yourself. The loop works without the audience.
- **The tower is already shielded:** press **Reset demo**.
- **Wifi dies:** the site falls back to built-in demo data (a "demo data" badge appears) and every button still works.
