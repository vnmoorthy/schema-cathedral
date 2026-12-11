import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export type Policy = { name: string; cmd: string; roles: string[]; using: string | null }
export type Table = { name: string; rows: number; rls: boolean; policies: Policy[]; columns: { name: string; type: string }[] }
export type FK = { from: string; to: string; column: string }
export type City = { tables: Table[]; fks: FK[] }
export type Visitor = { id: string; user_id?: string; name: string; emoji: string; created_at: string }
export type District = { id: string; sponsor_name: string; amount_cents: number; created_at: string }
export type Explain = { explanation: string; sql: string; source: 'openai' | 'fallback' }

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const STRIPE_LINK = (import.meta.env.VITE_STRIPE_LINK as string | undefined) || ''

export const supabase: SupabaseClient | null = URL && KEY ? createClient(URL, KEY) : null

const own = (cols: string): Policy[] => [
  { name: 'owner can read', cmd: 'SELECT', roles: ['authenticated'], using: `(auth.uid() = ${cols})` },
]
const c = (...n: string[]) => n.map((x) => {
  const [name, type] = x.split(':')
  return { name, type: type || 'text' }
})

export const MOCK_CITY: City = {
  tables: [
    { name: 'profiles', rows: 128, rls: true, policies: own('id'), columns: c('id:uuid', 'username', 'avatar_url', 'created_at:timestamptz') },
    { name: 'teams', rows: 14, rls: true, policies: [{ name: 'members read team', cmd: 'SELECT', roles: ['authenticated'], using: 'is_member(id)' }], columns: c('id:uuid', 'name', 'created_at:timestamptz') },
    { name: 'team_members', rows: 61, rls: true, policies: own('user_id'), columns: c('team_id:uuid', 'user_id:uuid', 'role') },
    { name: 'projects', rows: 42, rls: true, policies: [{ name: 'team reads projects', cmd: 'SELECT', roles: ['authenticated'], using: 'is_member(team_id)' }], columns: c('id:uuid', 'team_id:uuid', 'name', 'status') },
    { name: 'invoices', rows: 312, rls: false, policies: [], columns: c('id:uuid', 'project_id:uuid', 'customer_email', 'amount_cents:int8', 'card_last4', 'status') },
    { name: 'payments', rows: 287, rls: true, policies: [{ name: 'service only', cmd: 'ALL', roles: ['service_role'], using: 'true' }], columns: c('id:uuid', 'invoice_id:uuid', 'amount_cents:int8', 'paid_at:timestamptz') },
    { name: 'comments', rows: 940, rls: true, policies: own('author_id'), columns: c('id:uuid', 'project_id:uuid', 'author_id:uuid', 'body') },
    { name: 'visitors', rows: 0, rls: true, policies: [{ name: 'anyone reads', cmd: 'SELECT', roles: ['anon', 'authenticated'], using: 'true' }, { name: 'self insert', cmd: 'INSERT', roles: ['authenticated'], using: null }], columns: c('id:uuid', 'user_id:uuid', 'name', 'emoji', 'created_at:timestamptz') },
    { name: 'districts', rows: 0, rls: true, policies: [{ name: 'anyone reads', cmd: 'SELECT', roles: ['anon', 'authenticated'], using: 'true' }], columns: c('id:uuid', 'sponsor_name', 'amount_cents:int8', 'created_at:timestamptz') },
  ],
  fks: [
    { from: 'team_members', to: 'teams', column: 'team_id' },
    { from: 'team_members', to: 'profiles', column: 'user_id' },
    { from: 'projects', to: 'teams', column: 'team_id' },
    { from: 'invoices', to: 'projects', column: 'project_id' },
    { from: 'payments', to: 'invoices', column: 'invoice_id' },
    { from: 'comments', to: 'projects', column: 'project_id' },
    { from: 'comments', to: 'profiles', column: 'author_id' },
    { from: 'visitors', to: 'profiles', column: 'user_id' },
  ],
}

export const MOCK_LEAK = [
  { id: 'a91f…', customer_email: 'ceo@acme.io', amount_cents: 1299900, card_last4: '4242', status: 'paid' },
  { id: 'b22c…', customer_email: 'cfo@globex.com', amount_cents: 480000, card_last4: '1881', status: 'open' },
  { id: 'c7e0…', customer_email: 'ops@initech.co', amount_cents: 99000, card_last4: '0005', status: 'paid' },
  { id: 'd013…', customer_email: 'jane@umbrella.org', amount_cents: 2500000, card_last4: '3220', status: 'overdue' },
  { id: 'e5b9…', customer_email: 'bob@hooli.xyz', amount_cents: 15000, card_last4: '9999', status: 'paid' },
]

export const MOCK_VISITORS: Visitor[] = [
  { id: 'm1', name: 'Ada', emoji: '🦄', created_at: '2026-01-01' },
  { id: 'm2', name: 'Linus', emoji: '🐧', created_at: '2026-01-02' },
  { id: 'm3', name: 'Grace', emoji: '🚀', created_at: '2026-01-03' },
]
export const MOCK_DISTRICTS: District[] = [{ id: 'd1', sponsor_name: 'Demo Sponsor', amount_cents: 500, created_at: '2026-01-01' }]

export function fallbackExplain(table: string, t?: Table): Explain {
  if (t && t.rls) {
    const rules = t.policies.map((p) => `${p.cmd} for ${p.roles.join(', ')} where ${p.using ?? 'true'}`).join('; ')
    return {
      source: 'fallback',
      explanation: `Row Level Security is ON for public.${table}. A request only sees rows that pass a policy: ${rules || 'there are no policies, so nothing is visible'}. An anonymous visitor matches no rows, so the API returns an empty list. The shield is holding.`,
      sql: `-- No change needed. Policies on public.${table}:\n` + (t.policies.map((p) => `--   "${p.name}" (${p.cmd}) using ${p.using ?? 'true'}`).join('\n') || '--   (none: default deny)'),
    }
  }
  const sensitive = (t?.columns ?? []).map((c) => c.name).filter((c) => /email|card|amount|token|phone|address/i.test(c))
  return {
    source: 'fallback',
    explanation: `Row Level Security is OFF on public.${table}. Supabase serves every table in the public schema through its Data API, and the publishable key ships in every browser bundle. So anyone, including every phone in this room, can select all ${t?.rows ?? ''} rows${sensitive.length ? `, including ${sensitive.join(', ')}` : ''}. Enabling RLS denies everything by default; one policy then gives each signed-in user back only the rows they own.`,
    sql: `alter table public.${table} enable row level security;\n\ncreate policy "owners read their ${table}"\n  on public.${table} for select\n  to authenticated\n  using (owner_id = (select auth.uid()));`,
  }
}

export function fallbackFixSql(table: string) {
  return `alter table public.${table} enable row level security;`
}
