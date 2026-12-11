// ai-explain: an OpenAI model reads the live schema + policies and explains
// why a table is exposed, then writes the RLS fix. Falls back to a
// deterministic explanation if no key is set or the API is slow.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Policy = { name: string; cmd: string; roles: string[]; using: string | null };
type Table = { name: string; rows: number; rls: boolean; policies: Policy[]; columns: { name: string; type: string }[] };

function fallback(t: Table | undefined, table: string) {
  const cols = (t?.columns ?? []).map((c) => c.name);
  const sensitive = cols.filter((c) => /email|card|amount|token|secret|phone|address/i.test(c));
  const owner = cols.find((c) => /owner_id|user_id|profile_id|author_id/.test(c)) ?? "owner_id";
  if (t && t.rls) {
    return {
      explanation:
        `Row Level Security is ON for "${table}" with ${t.policies.length} polic${t.policies.length === 1 ? "y" : "ies"}. ` +
        `A request only sees rows that pass: ${t.policies.map((p) => `${p.cmd} → ${p.using ?? "true"}`).join("; ") || "(no policy, so nothing)"}. ` +
        `An anonymous visitor has no matching rows, so the API returns an empty list. The shield is holding.`,
      sql: `-- No change needed. Current policies on public.${table}:\n` +
        (t.policies.map((p) => `--   ${p.name} (${p.cmd}) using ${p.using ?? "true"}`).join("\n") || "--   (none)"),
      source: "fallback",
    };
  }
  return {
    explanation:
      `"${table}" has Row Level Security turned OFF, so the Data API hands every one of its ${t?.rows ?? "N"} rows to anyone holding the public anon key` +
      (sensitive.length ? `, including ${sensitive.join(", ")}` : "") +
      `. Every phone in this room can read it right now. The fix is to enable RLS and add a policy so a signed-in user only sees rows where ${owner} matches their own id.`,
    sql:
      `alter table public.${table} enable row level security;\n` +
      `create policy "owners read their ${table}" on public.${table}\n` +
      `  for select to authenticated\n` +
      `  using (${owner} = (select auth.uid()));`,
    source: "fallback",
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  let table = "invoices";
  let t: Table | undefined;
  try {
    const body = await req.json();
    table = String(body.table ?? "invoices").replace(/[^a-z0-9_]/gi, "").slice(0, 63);
    t = (body.city?.tables as Table[] | undefined)?.find((x) => x.name === table);
  } catch (_) { /* use defaults */ }

  const fb = fallback(t, table);
  const key = Deno.env.get("OPENAI_API_KEY");
  if (!key) return Response.json(fb, { headers: cors });

  // Try GPT-6 Astra first (or OPENAI_MODEL), then a smaller model, then the built-in auditor.
  const models = [...new Set([Deno.env.get("OPENAI_MODEL") ?? "gpt-6-astra", "gpt-5-mini"])];
  try {
    for (const model of models) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 12000);
      try {
        const r = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          signal: ctrl.signal,
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model,
            response_format: { type: "json_object" },
            messages: [
              {
                role: "system",
                content:
                  "You are a Postgres Row Level Security auditor for a Supabase project. Given one table's columns, row count, RLS flag and policies, explain in at most 3 plain-English sentences who can read it through the public Data API and why. Then give the minimal SQL fix (or a SQL comment saying no change is needed). Reply as JSON: {\"explanation\": string, \"sql\": string}. Use (select auth.uid()) in policies.",
              },
              { role: "user", content: JSON.stringify({ table, details: t ?? null }) },
            ],
          }),
        });
        clearTimeout(timer);
        if (!r.ok) continue;
        const j = await r.json();
        const out = JSON.parse(j.choices[0].message.content);
        if (!out.explanation || !out.sql) continue;
        return Response.json({ explanation: String(out.explanation), sql: String(out.sql), source: "openai", model }, { headers: cors });
      } catch (_) {
        clearTimeout(timer);
      }
    }
    return Response.json(fb, { headers: cors });
  } catch (_) {
    return Response.json(fb, { headers: cors });
  }
});
