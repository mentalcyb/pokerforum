import { createAdminClient } from '@/lib/supabase-admin'

/**
 * Sliding-window limit kept in the database (supabase/security_hardening.sql → rate_events),
 * so it holds across Vercel's serverless instances. Returns true when the call is allowed
 * (and records it). If the table is missing it lets the call through rather than break the site.
 */
export async function rateLimit(key: string, max: number, windowSeconds: number): Promise<boolean> {
  const admin = createAdminClient()
  const since = new Date(Date.now() - windowSeconds * 1000).toISOString()
  const { count, error } = await admin
    .from('rate_events').select('id', { count: 'exact', head: true })
    .eq('key', key).gte('created_at', since)
  if (error) return true
  if ((count ?? 0) >= max) return false
  await admin.from('rate_events').insert({ key })
  // light housekeeping: now and then drop rows older than a day
  if (Math.random() < 0.02) {
    await admin.from('rate_events').delete().lt('created_at', new Date(Date.now() - 86400_000).toISOString())
  }
  return true
}
