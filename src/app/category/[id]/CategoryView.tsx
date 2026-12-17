'use client'
import { useEffect, useRef, useState } from 'react'
import { CalendarDays } from 'lucide-react'
import CategoryIcon from '@/components/CategoryIcon'
import { timeAgo as timeAgoText } from '@/lib/timeAgo'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useApp } from '@/contexts/AppContext'
import Link from 'next/link'
import PokerAvatar from '@/components/PokerAvatar'
import ErrorState from '@/components/ErrorState'
import { flagUrl, trField } from '@/data/tournaments'
import { useUpcomingTournaments } from '@/lib/useUpcomingTournaments'
import { catName, catDesc } from '@/lib/i18n'


import type { ForumCategory as Category, CategoryPost as Post } from '@/lib/forumData'

const PAGE_SIZE = 20

/** `initial` is the first page of topics as rendered on the server. */
export default function CategoryView({ initial }: { initial?: { category: Category; posts: Post[] } }) {
  const { t, lang } = useApp()
  const upcoming = useUpcomingTournaments()
  const params = useParams()
  const [category, setCategory] = useState<Category | null>(initial?.category ?? null)
  const [posts, setPosts] = useState<Post[]>(initial?.posts ?? [])
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(!initial)
  const usedInitial = useRef(false)
  const [error, setError] = useState<string | null>(null)
  const supabase = createClient()

  async function load(pageToLoad: number, silent = false) {
    if (!silent) { setLoading(true); setError(null) }
    try {
      const from = pageToLoad * PAGE_SIZE
      const to = from + PAGE_SIZE - 1
      const postsBy = (col: string) => supabase
        .from('posts')
        .select('id, title, created_at, reply_count, view_count, profiles(username, avatar)')
        .eq('category_id', params.id)
        .order(col, { ascending: false })
        .range(from, to)
      let [{ data: cat, error: catErr }, { data: ps, error: psErr }] = await Promise.all([
        supabase.from('categories').select('*').eq('id', params.id).single(),
        postsBy('last_activity_at'),
      ])
      // before supabase/last_activity.sql has been run
      if (psErr) ({ data: ps, error: psErr } = await postsBy('created_at'))
      if (catErr) throw catErr
      if (psErr) throw psErr
      setCategory(cat)
      setPosts((ps as unknown as Post[]) ?? [])
      setPage(pageToLoad)
    } catch (e) {
      console.error('[category] failed to load:', e)
      if (!silent) setError(t.loadError)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    // server copy first, then a quiet refresh (it may be up to a minute old)
    const fromServer = !!initial && !usedInitial.current && String(initial.category.id) === String(params.id)
    usedInitial.current = true
    load(0, fromServer)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id])

  const totalPages = category ? Math.max(1, Math.ceil(category.post_count / PAGE_SIZE)) : 1

  const timeAgo = (dateStr: string) => timeAgoText(dateStr, t)

  if (loading) return (
    <div className="flex items-center justify-center min-h-screen text-gray-400">{t.loading}</div>
  )

  if (error) return (
    <div className="flex items-center justify-center min-h-screen">
      <ErrorState message={error} retryLabel={t.retry} onRetry={() => load(page)} />
    </div>
  )

  if (!category) return (
    <div className="flex items-center justify-center min-h-screen text-gray-400">{t.categoryNotFound}</div>
  )

  const seriesColors: Record<string, string> = {
    EPT: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400',
    WPT: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400',
    'WSOP Europe': 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400',
    'WSOP Circuit': 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400',
    RPT: 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400',
    Merit: 'bg-cyan-100 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-400',
    APT: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400',
    Local: 'bg-brand-100 dark:bg-brand-900/30 text-brand-700 dark:text-brand-400',
    PokerStars: 'bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-400',
    Triton: 'bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-400',
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-400 mb-6">
        <Link href="/" className="hover:text-brand-600 transition-colors">{t.home}</Link>
        <span>›</span>
        <span className="text-gray-700 dark:text-gray-300 font-medium">{catName(category, lang)}</span>
      </div>

      {/* Category header */}
      <div className="bg-white dark:bg-gray-900 rounded-card border border-gray-200 dark:border-gray-800 p-6 mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-400 rounded-xl flex items-center justify-center flex-shrink-0">
            <CategoryIcon name={category.icon} className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">{catName(category, lang)}</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{catDesc(category, lang)}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 tabular">{category.post_count} {t.posts}</p>
          </div>
        </div>
        <Link
          href={`/new-post?category=${category.id}`}
          className="flex-shrink-0 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg transition-colors"
        >
          + {t.newPost}
        </Link>
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Posts list */}
        <div className="lg:col-span-2">
          <div className="bg-white dark:bg-gray-900 rounded-card border border-gray-200 dark:border-gray-800 overflow-hidden">
            {posts.length === 0 ? (
              <div className="p-12 text-center text-gray-400">
                <CategoryIcon name={category.icon} className="w-9 h-9 mx-auto mb-3 text-gray-300 dark:text-gray-600" />
                <div className="font-medium mb-1">{t.noPostsYet}</div>
                <Link href={`/new-post?category=${category.id}`} className="text-brand-600 text-sm hover:underline">
                  {t.beFirst}
                </Link>
              </div>
            ) : (
              posts.map(post => (
                // the whole row opens the topic (stretched link); the author link sits above it,
                // so there is no <a> inside another <a> (invalid HTML, broke server rendering)
                <div
                  key={post.id}
                  className="relative flex items-center gap-4 px-5 py-4 border-b border-gray-50 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors last:border-0"
                >
                  <PokerAvatar avatarId={post.profiles?.avatar ?? undefined} size={36} />
                  <div className="flex-1 min-w-0">
                    <Link href={`/post/${post.id}`}
                      className="block font-medium text-gray-900 dark:text-white text-sm leading-snug truncate after:absolute after:inset-0">
                      {post.title}
                    </Link>
                    <div className="text-xs text-gray-400 mt-0.5">
                      <Link href={`/user/${encodeURIComponent(post.profiles?.username ?? '')}`} className="relative z-10 hover:text-brand-600 transition-colors">
                        {post.profiles?.username ?? 'unknown'}
                      </Link>
                      {' · '}<span suppressHydrationWarning>{timeAgo(post.created_at)}</span>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0 text-xs text-gray-400 space-y-0.5">
                    <div>{post.reply_count} {t.replies}</div>
                    <div>{post.view_count} {t.views}</div>
                  </div>
                </div>
              ))
            )}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-4">
              <button
                onClick={() => load(page - 1)}
                disabled={page <= 0 || loading}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
              >
                ← {t.prevPage}
              </button>
              <span className="text-xs text-gray-400">{page + 1} / {totalPages}</span>
              <button
                onClick={() => load(page + 1)}
                disabled={page >= totalPages - 1 || loading}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
              >
                {t.nextPage} →
              </button>
            </div>
          )}
        </div>

        {/* Sidebar — Tournaments */}
        <div className="lg:col-span-1">
          <div className="bg-white dark:bg-gray-900 rounded-card border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div className="px-4 py-3.5 border-b border-gray-100 dark:border-gray-800 flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-brand-600 dark:text-brand-400" strokeWidth={1.75} aria-hidden="true" />
              <h2 className="font-semibold text-gray-900 dark:text-white text-sm">{t.upcomingTournaments}</h2>
            </div>
            {upcoming.length === 0 && <div className="px-4 py-3 text-xs text-gray-400">{t.noTournaments}</div>}
            {upcoming.slice(0, 5).map(tr => (
              <div key={tr.id} className="px-4 py-3 border-b border-gray-50 dark:border-gray-800 last:border-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${seriesColors[tr.series] ?? 'bg-gray-100 dark:bg-gray-800 text-gray-500'}`}>
                    {tr.series === 'Local' ? t.trLocal : tr.series}
                  </span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={flagUrl(tr)} width={16} height={11} alt={tr.country.toUpperCase()} className="inline-block rounded-[2px]" />
                </div>
                <div className="text-xs font-semibold text-gray-900 dark:text-white leading-snug">{tr.name}</div>
                <div className="text-xs text-gray-400 truncate mt-0.5">{trField(tr, 'location', lang)}</div>
                <div className="text-xs text-gray-400 mt-0.5">{trField(tr, 'dates', lang)}</div>
              </div>
            ))}
            <Link
              href="/tournaments"
              className="flex items-center justify-center gap-1 px-4 py-3 text-xs font-semibold text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-900/20 transition-colors border-t border-gray-100 dark:border-gray-800"
            >
              {t.allSeries} →
            </Link>
          </div>
        </div>

      </div>
    </div>
  )
}
