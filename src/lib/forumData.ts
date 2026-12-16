import 'server-only'
import { cache } from 'react'
import { createClient } from '@supabase/supabase-js'

/**
 * Server-side reads of public forum data, for server-rendered pages and metadata.
 * Uses the public (anon) key without a session, so Row Level Security applies exactly as it
 * does for a signed-out visitor — server rendering can never show more than the public sees.
 *
 * Each loader returns `undefined` when the data couldn't be loaded (network / config), so the
 * page falls back to loading in the browser, and `null` when it definitely doesn't exist (404).
 */
function publicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return null
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: cachedFetch },
  })
}

// Public reads may be cached for a minute in Next's data cache (unlike API routes, which
// must always see live rows), so a popular topic doesn't hit the database on every visit.
const cachedFetch: typeof fetch = (input, init) => {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  return fetch(input, { ...init, signal: controller.signal, next: { revalidate: 60 } } as RequestInit)
    .finally(() => clearTimeout(timer))
}

const NOT_FOUND = 'PGRST116'
const isId = (id: string) => /^\d{1,12}$/.test(id)

export type ForumProfileRef = { username: string; avatar?: string | null; signature?: string | null; is_moderator?: boolean }
export type ForumPost = {
  id: number; title: string; content: string; created_at: string
  reply_count: number; view_count: number; user_id: string
  profiles: ForumProfileRef
  categories: { id?: number; name: string; name_en?: string | null } | null
}
export type ForumReply = {
  id: number; content: string; created_at: string; user_id?: string; reply_to?: number | null
  profiles: ForumProfileRef
}

export const REPLY_PAGE_SIZE = 30
export const REPLY_FIELDS = 'id, content, created_at, user_id, reply_to, profiles(username, avatar, signature, is_moderator)'
const POST_FIELDS = 'id, title, content, created_at, reply_count, view_count, user_id, profiles(username, avatar, signature, is_moderator), categories(*)'

export const getPostPage = cache(async (id: string): Promise<{ post: ForumPost; replies: ForumReply[]; hasMore: boolean } | null | undefined> => {
  if (!isId(id)) return null
  const sb = publicClient()
  if (!sb) return undefined
  try {
    const [{ data: post, error: pErr }, { data: rs, error: rErr }] = await Promise.all([
      sb.from('posts').select(POST_FIELDS).eq('id', Number(id)).single(),
      sb.from('replies').select(REPLY_FIELDS).eq('post_id', Number(id))
        .order('created_at', { ascending: false }).limit(REPLY_PAGE_SIZE),
    ])
    if (pErr) return pErr.code === NOT_FOUND ? null : undefined
    if (rErr) return undefined
    const replies = ((rs ?? []) as unknown as ForumReply[]).slice().reverse()
    return { post: post as unknown as ForumPost, replies, hasMore: replies.length === REPLY_PAGE_SIZE }
  } catch {
    return undefined
  }
})

export type ForumCategory = { id: number; name: string; description: string; name_en?: string | null; description_en?: string | null; icon: string; post_count: number }
export type CategoryPost = { id: number; title: string; created_at: string; reply_count: number; view_count: number; profiles: { username: string; avatar?: string | null } | null }
export const CATEGORY_PAGE_SIZE = 20

export const getCategoryPage = cache(async (id: string): Promise<{ category: ForumCategory; posts: CategoryPost[] } | null | undefined> => {
  if (!isId(id)) return null
  const sb = publicClient()
  if (!sb) return undefined
  try {
    const [{ data: category, error: cErr }, { data: posts, error: psErr }] = await Promise.all([
      sb.from('categories').select('*').eq('id', Number(id)).single(),
      sb.from('posts').select('id, title, created_at, reply_count, view_count, profiles(username, avatar)')
        .eq('category_id', Number(id)).order('last_activity_at', { ascending: false }).range(0, CATEGORY_PAGE_SIZE - 1),
    ])
    if (cErr) return cErr.code === NOT_FOUND ? null : undefined
    if (psErr) return undefined
    return { category: category as ForumCategory, posts: (posts ?? []) as unknown as CategoryPost[] }
  } catch {
    return undefined
  }
})

export type PublicProfile = { id: string; username: string; avatar: string | null; signature: string | null; is_admin: boolean; created_at: string }
export type ProfilePost = { id: number; title: string; created_at: string; reply_count: number; view_count: number; categories: { name: string; name_en?: string | null } | null }

export const getProfilePage = cache(async (username: string): Promise<{ profile: PublicProfile; posts: ProfilePost[] } | null | undefined> => {
  const sb = publicClient()
  if (!sb || !username || username.length > 64) return undefined
  try {
    const { data: profile, error } = await sb.from('profiles')
      .select('id, username, avatar, signature, is_admin, created_at').eq('username', username).single()
    if (error) return error.code === NOT_FOUND ? null : undefined
    const { data: posts, error: psErr } = await sb.from('posts')
      .select('id, title, created_at, reply_count, view_count, categories(*)')
      .eq('user_id', profile.id).order('created_at', { ascending: false }).limit(20)
    if (psErr) return undefined
    return { profile: profile as PublicProfile, posts: (posts ?? []) as unknown as ProfilePost[] }
  } catch {
    return undefined
  }
})

/** Topics for the sitemap: newest activity first. */
export async function getSitemapPosts(limit = 5000): Promise<{ id: number; at: string }[]> {
  const sb = publicClient()
  if (!sb) return []
  try {
    const { data } = await sb.from('posts').select('id, created_at, last_activity_at')
      .order('last_activity_at', { ascending: false }).limit(limit)
    return (data ?? []).map((p: { id: number; created_at: string; last_activity_at?: string | null }) => ({ id: p.id, at: p.last_activity_at || p.created_at }))
  } catch {
    return []
  }
}

export async function getSitemapCategories(): Promise<{ id: number }[]> {
  const sb = publicClient()
  if (!sb) return []
  try {
    const { data } = await sb.from('categories').select('id').order('id')
    return (data ?? []) as { id: number }[]
  } catch {
    return []
  }
}

/** Plain-text excerpt of forum markup for meta descriptions. */
export function plainExcerpt(text: string, max = 160): string {
  const plain = text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[*_`>#\[\]]/g, '')
    .replace(/\s+/g, ' ').trim()
  return plain.length > max ? plain.slice(0, max - 1).trimEnd() + '…' : plain
}
