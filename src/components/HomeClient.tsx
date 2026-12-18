'use client'
import { useEffect, useRef, useState } from 'react'
import NewsImage from '@/components/NewsImage'
import { Clock, Eye, Plus, Spade, Sparkles, Trophy, User } from 'lucide-react'
import CategoryIcon from '@/components/CategoryIcon'
import { timeAgo as timeAgoText } from '@/lib/timeAgo'
import { HolidayBanner } from '@/components/Holiday'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { useApp } from '@/contexts/AppContext'
import { usePresence } from '@/contexts/PresenceContext'
import PokerAvatar from '@/components/PokerAvatar'
import ErrorState from '@/components/ErrorState'
import { flagUrl, seriesColor, trField } from '@/data/tournaments'
import { useUpcomingTournaments } from '@/lib/useUpcomingTournaments'
import { catName, catDesc, formatDate } from '@/lib/i18n'
import type { NewsItem } from '@/lib/news'
import { newsDate } from '@/components/NewsList'
import { GEORGIA_TOP, formatUsd } from '@/data/rankings'


type Category = { id: number; name: string; description: string; name_en?: string | null; description_en?: string | null; icon: string; post_count: number }
type Post = { id: number; title: string; created_at: string; last_activity_at?: string | null; reply_count: number; view_count: number; profiles: { username: string }; categories: { name: string; name_en?: string | null } | null }
type Stats = { members: number; posts: number; online: number }
type OnlineUser = { id: string; username: string; avatar: string | null; is_admin: boolean }

/** The newest stories, preferring ones that have a photo; still newest first. */
function pickWithPhotos(items: NewsItem[], n: number): NewsItem[] {
  const withPhoto = items.filter(i => i.image_url)
  const chosen = withPhoto.length >= n ? withPhoto.slice(0, n) : [...withPhoto, ...items.filter(i => !i.image_url)].slice(0, n)
  return chosen.sort((a, b) => b.published_at.localeCompare(a.published_at))
}

export default function HomePage() {
  const { t, lang } = useApp()
  const upcoming = useUpcomingTournaments()
  const [categories, setCategories] = useState<Category[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [stats, setStats] = useState<Stats>({ members: 0, posts: 0, online: 0 })
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([])
  const presence = usePresence()
  const [news, setNews] = useState<NewsItem[]>([])
  const [liveStreams, setLiveStreams] = useState<{ id: number; platform: string; title: string | null; viewers: number | null; username: string; avatar: string | null }[]>([])
  const [loading, setLoading] = useState(true)
  // players at the open home-game tables, for the "play with friends" card
  const [openTablePlayers, setOpenTablePlayers] = useState(0)
  useEffect(() => {
    fetch('/api/home-games/public', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(d => setOpenTablePlayers((d?.tables ?? []).reduce((n: number, t: { players: number }) => n + t.players, 0)))
      .catch(() => { /* the card works without the count */ })
  }, [])
  const [error, setError] = useState<string | null>(null)
  // null until mounted, so the server-rendered HTML never contains a frozen build-time date
  const [now, setNow] = useState<Date | null>(null)
  const supabase = createClient()
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const clockRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    async function init() {
      // Update last_seen BEFORE loading stats so current user appears online
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          const { error: lsErr } = await supabase.from('profiles')
            .update({ last_seen: new Date().toISOString() })
            .eq('id', user.id)
          if (lsErr) console.warn('[last_seen] update failed:', lsErr.message, lsErr.code)
        }
      } catch (e) {
        console.warn('[auth] getUser/last_seen failed:', e)
      }
      await load()
    }
    init()

    // Refresh stats every 30 seconds
    intervalRef.current = setInterval(loadStats, 30000)
    // Tick clock every second
    setNow(new Date())
    clockRef.current = setInterval(() => setNow(new Date()), 1000)
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
      if (clockRef.current) clearInterval(clockRef.current)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function loadStats() {
    try {
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString()
      const [{ count: memberCount }, { count: postCount }, { data: onlineData, error: onlineErr }] = await Promise.all([
        supabase.from('profiles').select('*', { count: 'exact', head: true }),
        supabase.from('posts').select('*', { count: 'exact', head: true }),
        supabase.from('profiles')
          .select('id, username, avatar, is_admin')
          .gte('last_seen', fiveMinutesAgo)
          .order('username'),
      ])
      if (onlineErr) console.warn('[online users] query error:', onlineErr.message, onlineErr.code)
      const online = (onlineData as unknown as OnlineUser[]) ?? []
      setOnlineUsers(online)
      setStats({
        members: memberCount ?? 0,
        posts: postCount ?? 0,
        online: online.length,
      })
    } catch (e) {
      console.warn('[stats] failed to load:', e)
    }
  }

  async function load() {
    setError(null)
    try {
      // Try sort_order first; if column doesn't exist yet fall back to id
      let { data: cats, error: catErr } = await supabase
        .from('categories').select('*').order('sort_order', { ascending: true }).order('id')
      if (catErr) {
        const { data: catsFallback, error: fallbackErr } = await supabase.from('categories').select('*').order('id')
        if (fallbackErr) throw fallbackErr
        cats = catsFallback
      }

      // newest activity first (a reply brings a topic back up); falls back if the column isn't there yet
      let { data: ps, error: psErr } = await supabase
        .from('posts')
        .select('id, title, created_at, last_activity_at, reply_count, view_count, profiles(username), categories(*)')
        .order('last_activity_at', { ascending: false }).limit(10)
      if (psErr) {
        const old = await supabase
          .from('posts')
          .select('id, title, created_at, reply_count, view_count, profiles(username), categories(*)')
          .order('created_at', { ascending: false }).limit(10)
        ps = old.data as typeof ps; psErr = old.error
      }
      if (psErr) throw psErr

      setCategories(cats || [])
      setPosts((ps as any) || [])
      fetch('/api/streams/live').then(r => r.json()).then(j => setLiveStreams(j.live ?? [])).catch(() => {})
      // latest news (optional: the table may not exist yet)
      const newsQuery = (fields: string) => supabase.from('news_items').select(fields)
        .order('published_at', { ascending: false }).limit(12)
      const NEWS_FIELDS = 'id, source, source_url, title_en, title_ka, summary_ka, summary_en, published_at'
      newsQuery(`${NEWS_FIELDS}, image_url`)
        .then(r => r.error ? newsQuery(NEWS_FIELDS) : r) // before supabase/news_images.sql
        .then(({ data }) => setNews(pickWithPhotos((data as unknown as NewsItem[]) ?? [], 4)))
      await loadStats()
    } catch (e) {
      console.error('[home] failed to load forum data:', e)
      setError(t.loadError)
    } finally {
      setLoading(false)
    }
  }

  function getTbilisiTime(date: Date) {
    // UTC+4
    const utc = date.getTime() + date.getTimezoneOffset() * 60000
    const tbilisi = new Date(utc + 4 * 3600000)
    const hh = String(tbilisi.getHours()).padStart(2, '0')
    const mm = String(tbilisi.getMinutes()).padStart(2, '0')
    const ss = String(tbilisi.getSeconds()).padStart(2, '0')
    return {
      time: `${hh}:${mm}:${ss}`,
      date: formatDate(tbilisi, t),
      weekday: t.weekdays[tbilisi.getDay()],
    }
  }

  const timeAgo = (dateStr: string) => timeAgoText(dateStr, t)

  // Members come from recent activity (last 5 min); guests are visitors without an account on the site right now.
  const guestsOnline = presence.ready ? presence.guests : 0
  const totalOnline = stats.online + guestsOnline

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <HolidayBanner />
      {/* Hero: who we are + live numbers, and Georgia's #1 player */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-8">
        <section className="lg:col-span-2 bg-white dark:bg-gray-900 rounded-card border border-gray-200 dark:border-gray-800 p-6 sm:p-8">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 dark:text-white">{t.heroTitle}</h1>
          <p className="mt-2 text-gray-500 dark:text-gray-400">{t.heroText}</p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Link href="/new-post" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition-colors">
              <Plus className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" /> {t.newPost}
            </Link>
            <Link href="/hand-analyzer" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-900 dark:text-white text-sm font-medium transition-colors">
              <Sparkles className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> {t.handAnalyzer}
            </Link>
          </div>
          <dl className="mt-6 pt-5 border-t border-gray-100 dark:border-gray-800 grid grid-cols-3 gap-4">
            <div>
              <dt className="text-xs text-gray-500 dark:text-gray-400">{t.members}</dt>
              <dd className="mt-0.5 text-xl font-semibold tabular text-gray-900 dark:text-white">{loading ? '…' : stats.members.toLocaleString()}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500 dark:text-gray-400">{t.posts}</dt>
              <dd className="mt-0.5 text-xl font-semibold tabular text-gray-900 dark:text-white">{loading ? '…' : stats.posts.toLocaleString()}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-500" aria-hidden="true" />{t.online_now}
              </dt>
              <dd className="mt-0.5 text-xl font-semibold tabular text-gray-900 dark:text-white">{loading ? '…' : totalOnline}</dd>
              {!loading && presence.ready && (
                <dd className="text-[11px] text-gray-500 dark:text-gray-400">{t.onlineBreakdown(stats.online, presence.guests)}</dd>
              )}
            </div>
          </dl>
        </section>
        {liveStreams.length > 0 ? (
          // someone is streaming right now: that is the most useful thing to show first
          <Link href="/streams" className="bg-white dark:bg-gray-900 rounded-card border border-gray-200 dark:border-gray-800 p-6 flex flex-col gap-4 hover:border-red-400/60 transition-colors">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-red-600 dark:text-red-400">
              <span className="relative flex w-2 h-2" aria-hidden="true">
                <span className="absolute inline-flex w-full h-full rounded-full bg-red-500 opacity-75 animate-ping" />
                <span className="relative inline-flex w-2 h-2 rounded-full bg-red-500" />
              </span>
              {t.heroLiveNow}
            </div>
            <ul className="flex-1 space-y-3">
              {liveStreams.slice(0, 3).map(s => (
                <li key={s.id} className="flex items-center gap-3">
                  <PokerAvatar avatarId={s.avatar ?? 'spade'} size={36} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-gray-900 dark:text-white truncate">{s.username}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 truncate">{s.title || s.platform}</div>
                  </div>
                  {s.viewers != null && (
                    <span className="inline-flex items-center gap-1 text-xs tabular text-gray-500 dark:text-gray-400">
                      <Eye className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />{s.viewers}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <div className="text-sm text-gray-500 dark:text-gray-400">{t.heroWatch} →</div>
          </Link>
        ) : (
          // otherwise Georgia's top 3: the leader large, the next two beneath
          <Link href="/rankings" className="group bg-white dark:bg-gray-900 rounded-card border border-gray-200 dark:border-gray-800 p-6 flex flex-col gap-4 hover:border-brand-500/60 transition-colors">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
              <Trophy className="w-4 h-4 text-brand-600 dark:text-brand-400" strokeWidth={1.75} aria-hidden="true" /> {t.heroTopPlayer}
            </div>
            <div>
              <div className="text-3xl font-bold tabular tracking-tight text-brand-600 dark:text-brand-400">{formatUsd(GEORGIA_TOP[0].earnings)}</div>
              <div className="mt-1 text-gray-900 dark:text-white font-medium">{GEORGIA_TOP[0].name}</div>
            </div>
            <ul className="flex-1 border-t border-gray-100 dark:border-gray-800 pt-3 space-y-2">
              {GEORGIA_TOP.slice(1, 3).map(p => (
                <li key={p.rank} className="flex items-center gap-3 text-sm">
                  <span className="w-6 h-6 shrink-0 rounded-md bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-xs font-bold tabular text-gray-600 dark:text-gray-300">{p.rank}</span>
                  <span className="flex-1 truncate text-gray-800 dark:text-gray-200">{p.name}</span>
                  <span className="tabular font-semibold text-gray-900 dark:text-white">{formatUsd(p.earnings)}</span>
                </li>
              ))}
            </ul>
            <div className="text-sm text-gray-500 dark:text-gray-400 group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">{t.rankingsAll} →</div>
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Latest poker news */}
          {news.length > 0 && (
            <div className="bg-white dark:bg-gray-900 rounded-card border border-gray-200 dark:border-gray-800 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                <h2 className="font-semibold text-gray-900 dark:text-white">{t.newsHomeTitle}</h2>
                <Link href="/news" className="text-xs font-semibold text-brand-600 hover:underline">{t.newsAll}</Link>
              </div>
              {news.map(item => (
                <Link key={item.id} href={`/news/${item.id}`} className="flex items-center gap-4 px-5 py-3.5 border-b border-gray-50 dark:border-gray-800 last:border-0 hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors">
                  <NewsImage src={item.image_url} title={item.title_en} source={item.source} credit={false}
                    className="w-24 h-16 sm:w-28 sm:h-[72px] shrink-0 rounded-lg" />
                  <div className="min-w-0">
                    <div className="text-[11px] text-gray-500 dark:text-gray-400 mb-0.5">{item.source} · {newsDate(item.published_at, lang, t.months)}</div>
                    <div className="text-sm font-medium text-gray-900 dark:text-white leading-snug line-clamp-2">{lang === 'ka' ? item.title_ka : item.title_en}</div>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {/* Categories */}
          <div className="bg-white dark:bg-gray-900 rounded-card border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <h2 className="font-semibold text-gray-900 dark:text-white">{t.categories}</h2>
            </div>
            {loading ? (
              <div className="p-8 text-center text-gray-400">{t.loading}</div>
            ) : error ? (
              <ErrorState message={error} retryLabel={t.retry} onRetry={load} />
            ) : categories.map(cat => (
              <Link key={cat.id} href={`/category/${cat.id}`} className="flex items-center gap-4 px-5 py-4 border-b border-gray-50 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors last:border-0">
                <div className="w-10 h-10 bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-400 rounded-xl flex items-center justify-center flex-shrink-0">
                  <CategoryIcon name={cat.icon} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-gray-900 dark:text-white text-sm">{catName(cat, lang)}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate">{catDesc(cat, lang)}</div>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="text-sm font-semibold text-gray-900 dark:text-white">{cat.post_count}</div>
                  <div className="text-xs text-gray-400">{t.postCount}</div>
                </div>
              </Link>
            ))}
          </div>

          {/* Recent posts */}
          <div className="bg-white dark:bg-gray-900 rounded-card border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800">
              <h2 className="font-semibold text-gray-900 dark:text-white">{t.recentPosts}</h2>
            </div>
            {loading ? (
              <div className="p-8 text-center text-gray-400">{t.loading}</div>
            ) : error ? (
              <ErrorState message={error} retryLabel={t.retry} onRetry={load} />
            ) : posts.length === 0 ? (
              <div className="p-8 text-center text-gray-400">
                <Spade className="w-8 h-8 mx-auto mb-2 text-gray-300 dark:text-gray-600" strokeWidth={1.5} aria-hidden="true" />
                <div>{t.noPostsYet}</div>
                <Link href="/new-post" className="text-brand-600 text-sm mt-1 block">{t.beFirst}</Link>
              </div>
            ) : posts.map(post => (
              // stretched link: whole row opens the topic, author link sits above it (no <a> inside <a>)
              <div key={post.id} className="relative flex items-start gap-3 px-5 py-4 border-b border-gray-50 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors last:border-0">
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-brand-600 font-medium mb-1">{catName(post.categories, lang)}</div>
                  <Link href={`/post/${post.id}`} className="block font-medium text-gray-900 dark:text-white text-sm leading-snug after:absolute after:inset-0">{post.title}</Link>
                  <div className="text-xs text-gray-400 mt-1">
                    <Link href={`/user/${encodeURIComponent(post.profiles?.username ?? '')}`} className="relative z-10 hover:text-brand-600 transition-colors">{post.profiles?.username}</Link>
                    {' · '}{timeAgo(post.last_activity_at ?? post.created_at)}
                  </div>
                </div>
                <div className="text-right flex-shrink-0 text-xs text-gray-400 space-y-1">
                  <div>{post.reply_count} {t.replies}</div>
                  <div>{post.view_count} {t.views}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">


          {/* Georgian players TOP 5 — only when the hero card is busy with live streams */}
          {liveStreams.length > 0 && (
          <div className="bg-white dark:bg-gray-900 rounded-card border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800">
              <h2 className="font-semibold text-gray-900 dark:text-white text-sm">{t.rankingsHomeTitle}</h2>
              <p className="text-[11px] text-gray-400 mt-0.5">{t.rankingsHomeNote}</p>
            </div>
            {GEORGIA_TOP.slice(0, 5).map(p => (
              <div key={p.rank} className="flex items-center gap-2 px-4 py-2.5 border-b border-gray-50 dark:border-gray-800 last:border-0 text-sm">
                <span className={`w-6 h-6 shrink-0 rounded-md flex items-center justify-center text-xs font-bold tabular ${p.rank <= 3 ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-400' : 'text-gray-500 dark:text-gray-400'}`}>{p.rank}</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/flags/ge.svg" width={18} height={12} alt="GE" className="inline-block rounded-[2px] shrink-0" />
                <span className="flex-1 truncate text-gray-800 dark:text-gray-200">{p.name}</span>
                <span className="text-xs font-semibold tabular text-brand-600 dark:text-brand-400">{formatUsd(p.earnings)}</span>
              </div>
            ))}
            <Link href="/rankings" className="flex items-center justify-center gap-1 px-5 py-3 text-xs font-semibold text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-900/20 transition-colors border-t border-gray-100 dark:border-gray-800">
              {t.rankingsAll} →
            </Link>
          </div>
          )}

          {upcoming.length > 0 && (
          <div className="bg-white dark:bg-gray-900 rounded-card border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800">
              <h2 className="font-semibold text-gray-900 dark:text-white text-sm">{t.upcomingTournaments}</h2>
            </div>
            {upcoming.slice(0, 4).map(tr => {
              const badge = seriesColor(tr.series)
              return (
                <div key={tr.id} className="px-4 py-3 border-b border-gray-50 dark:border-gray-800 last:border-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${badge}`}>{tr.series === 'Local' ? t.trLocal : tr.series}</span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={flagUrl(tr)} width={16} height={11} alt={tr.country.toUpperCase()} className="inline-block rounded-[2px]" />
                  </div>
                  <div className="text-sm font-medium text-gray-900 dark:text-white leading-snug">{tr.name}</div>
                  <div className="text-xs text-gray-400 mt-0.5 truncate">{trField(tr, 'location', lang)}</div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-gray-400">{trField(tr, 'dates', lang)}</span>
                    <span className="text-xs font-semibold text-brand-600">{tr.buyin}</span>
                  </div>
                </div>
              )
            })}
            <Link href="/tournaments" className="flex items-center justify-center gap-1 px-5 py-3 text-xs font-semibold text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-900/20 transition-colors border-t border-gray-100 dark:border-gray-800">
              {t.allSeries} →
            </Link>
          </div>
          )}

          {/* Online users */}
          <div className="bg-white dark:bg-gray-900 rounded-card border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <h2 className="font-semibold text-gray-900 dark:text-white text-sm">{t.onlineUsers}</h2>
              <span className="flex items-center gap-1.5 text-xs text-gray-400">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse inline-block" />
                {totalOnline}
              </span>
            </div>
            {loading || (onlineUsers.length === 0 && guestsOnline === 0) ? (
              <div className="px-5 py-4 text-xs text-gray-400">
                {loading ? t.loading : t.noOnlineUsers}
              </div>
            ) : (
              <div className="divide-y divide-gray-50 dark:divide-gray-800">
                {onlineUsers.map(u => (
                  <Link key={u.id} href={`/user/${encodeURIComponent(u.username)}`} className="flex items-center gap-2.5 px-5 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors">
                    <div className="relative flex-shrink-0">
                      <PokerAvatar avatarId={u.avatar} size={28} />
                      <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-green-500 border-2 border-white dark:border-gray-900" />
                    </div>
                    <span className={`text-sm truncate hover:text-brand-600 transition-colors ${
                      u.is_admin
                        ? 'font-bold text-gray-900 dark:text-white'
                        : 'font-medium text-gray-700 dark:text-gray-300'
                    }`}>
                      {u.username}
                    </span>
                    {u.is_admin && (
                      <span className="ml-auto flex-shrink-0 text-xs font-semibold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400">
                        {t.adminBadge}
                      </span>
                    )}
                  </Link>
                ))}
                {guestsOnline > 0 && (
                  <div className="flex items-center gap-2.5 px-5 py-2.5">
                    <div className="relative flex-shrink-0 w-7 h-7 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center text-sm">
                      <User className="w-4 h-4 text-gray-500 dark:text-gray-400" strokeWidth={1.75} aria-hidden="true" />
                      <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-green-500 border-2 border-white dark:border-gray-900" />
                    </div>
                    <span className="text-sm text-gray-500 dark:text-gray-400">{t.guestsOnline(guestsOnline)}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Live clock */}
          {(() => {
            const { time, date, weekday } = now ? getTbilisiTime(now) : { time: '--:--:--', date: '\u00a0', weekday: '\u00a0' }
            return (
              <div className="bg-white dark:bg-gray-900 rounded-card border border-gray-200 dark:border-gray-800 px-5 py-4">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2"><Clock className="w-4 h-4 text-gray-400" strokeWidth={1.75} aria-hidden="true" />{t.tbilisiTime}</h2>
                  <span className="text-xs text-gray-400">UTC+4</span>
                </div>
                <div className="text-3xl font-semibold tabular text-gray-900 dark:text-white tracking-tight">{time}</div>
                <div className="text-sm text-gray-600 dark:text-gray-400 mt-1">{weekday}</div>
                <div className="text-xs text-gray-400 mt-0.5">{date}</div>
              </div>
            )
          })()}

          <Link href="/home-games" className="block rounded-card p-5 bg-brand-900 dark:bg-brand-950 border border-brand-800 text-white hover:border-brand-500 transition-colors">
            <Spade className="w-6 h-6 mb-3 text-brand-400" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="font-semibold mb-1">{t.hgPromoTitle}</h2>
            <p className="text-sm text-brand-100/80 mb-4">{t.hgPromoText}</p>
            {openTablePlayers > 0 && (
              <p className="-mt-2 mb-4 text-xs font-semibold text-brand-300 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-brand-400 animate-pulse" aria-hidden="true" />{t.hgPromoLive(openTablePlayers)}
              </p>
            )}
            <span className="inline-block bg-brand-400 text-brand-950 font-semibold text-sm px-4 py-2 rounded-lg">{t.hgPromoCta}</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
