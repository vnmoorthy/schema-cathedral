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

export function fallbackExplain(table: string): Explain {
  return {
    source: 'fallback',
    explanation: `Row Level Security is disabled on public.${table}. Supabase exposes every table in the public schema through its REST API, and the anon key ships inside every browser bundle. With RLS off, anyone holding that key — any visitor to your site — can run select * on ${table} and read every row, including customer emails and payment details. Enabling RLS denies all access by default; a policy then grants back only the rows each user owns.`,
    sql: `alter table public.${table} enable row level security;\n\ncreate policy "${table}_owner_read"\n  on public.${table} for select\n  to authenticated\n  using (auth.uid() = (select owner_id from public.projects p where p.id = project_id));`,
  }
}

export function fallbackFixSql(table: string) {
  return `alter table public.${table} enable row level security;`
}
