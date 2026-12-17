'use client'
import { useEffect, useState } from 'react'
import { MessageCircle } from 'lucide-react'
import Link from 'next/link'
import { useApp } from '@/contexts/AppContext'
import { createClient } from '@/lib/supabase'
import type { NewsItem } from '@/lib/news'
import NewsImage from '@/components/NewsImage'

const SOURCE_COLORS: Record<string, string> = {
  PokerNews: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300',
  Pokerology: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300',
  PokerTube: 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300',
}

export function newsDate(iso: string, lang: 'ka' | 'en', months: string[]): string {
  const d = new Date(iso)
  const now = Date.now()
  const hours = Math.floor((now - d.getTime()) / 3600_000)
  if (hours < 1) return lang === 'ka' ? 'ახლახან' : 'just now'
  if (hours < 24) return lang === 'ka' ? `${hours} სთ წინ` : `${hours}h ago`
  return `${d.getDate()} ${months[d.getMonth()]}`
}

export function discussHref(item: NewsItem, lang: 'ka' | 'en'): string {
  const title = lang === 'ka' ? item.title_ka : item.title_en
  return `/new-post?title=${encodeURIComponent(title)}&ref=${encodeURIComponent(item.source_url)}`
}

/** Full news list (the /news page). Server renders Georgian; English follows the site language. */
export default function NewsList({ items }: { items: NewsItem[] }) {
  const { t, lang } = useApp()
  const [list, setList] = useState(items)
  const [token, setToken] = useState<string | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getSession().then(async ({ data }) => {
      const session = data.session
      if (!session) return
      setToken(session.access_token)
      const { data: p } = await supabase.from('profiles').select('is_admin').eq('id', session.user.id).single()
      setIsAdmin(!!p?.is_admin)
    })
  }, [])

  async function refresh() {
    if (!token) return
    setRefreshing(true)
    setMessage(null)
    try {
      const res = await fetch('/api/cron/news', { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
      const json = await res.json()
      setMessage(json.error ? json.error : [
        t.newsRefreshResult(json.added ?? 0),
        json.photos ? t.newsPhotosResult(json.photos.found, json.photos.blocked, json.photos.none) : '',
      ].filter(Boolean).join(' · '))
      if (json.added > 0 || json.photos?.found > 0) setTimeout(() => window.location.reload(), 2500)
    } catch {
      setMessage(t.networkError)
    } finally {
      setRefreshing(false)
    }
  }

  async function hide(id: number) {
    if (!token || !confirm(t.newsConfirmHide)) return
    const res = await fetch('/api/news/hide', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ id }),
    })
    if (res.ok) setList(l => l.filter(i => i.id !== id))
  }

  return (
    <div>
      {isAdmin && (
        <div className="mb-4 flex flex-wrap items-center gap-3 p-3 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/10">
          <button onClick={refresh} disabled={refreshing}
            className="px-3 py-1.5 text-sm font-semibold rounded-lg bg-amber-500 hover:bg-amber-600 text-white disabled:opacity-60">
            {refreshing ? t.loading : t.newsRefresh}
          </button>
          <span className="text-xs text-amber-800 dark:text-amber-300">{message ?? t.newsAdminHint}</span>
        </div>
      )}

      {list.length > 0 && (() => {
        // lead story: the newest one with a photo among the latest few (else simply the newest)
        const leadIndex = Math.max(0, list.slice(0, 5).findIndex(i => i.image_url))
        const lead = list[leadIndex]
        const rest = list.filter((_, i) => i !== leadIndex)
        const title = (it: NewsItem) => lang === 'ka' ? it.title_ka : it.title_en
        const summary = (it: NewsItem) => lang === 'ka' ? it.summary_ka : it.summary_en
        const date = (it: NewsItem) => (
          <time dateTime={it.published_at} className="absolute left-0 bottom-3 pl-3 pr-4 py-1 bg-white/95 dark:bg-gray-950/90 text-brand-700 dark:text-brand-300 text-xs font-semibold [clip-path:polygon(0_0,100%_0,calc(100%-10px)_100%,0_100%)]">
            {newsDate(it.published_at, lang, t.months)}
          </time>
        )
        const adminHide = (it: NewsItem) => isAdmin && (
          <button onClick={() => hide(it.id)} className="text-xs text-red-500 hover:underline">{t.newsHide}</button>
        )
        return (
          <div className="space-y-8">
            {/* lead story: big photo beside the headline */}
            <article className="group grid md:grid-cols-2 gap-5 md:gap-7 items-center">
              <Link href={`/news/${lead.id}`} className="relative block rounded-card overflow-hidden" tabIndex={-1} aria-hidden="true">
                <NewsImage src={lead.image_url} title={lead.title_en} source={lead.source} priority
                  className="aspect-[16/10] group-hover:scale-[1.02] transition-transform duration-300" />
                {date(lead)}
              </Link>
              <div>
                <div className="flex items-center gap-2 mb-2 text-xs">
                  <span className={`font-bold px-2 py-0.5 rounded-full ${SOURCE_COLORS[lead.source] ?? 'bg-gray-100 dark:bg-gray-800 text-gray-600'}`}>{lead.source}</span>
                  <span className="ml-auto">{adminHide(lead)}</span>
                </div>
                <h2 className="text-2xl sm:text-[28px] font-bold leading-tight tracking-tight text-gray-900 dark:text-white">
                  <Link href={`/news/${lead.id}`} className="hover:text-brand-600 dark:hover:text-brand-400">{title(lead)}</Link>
                </h2>
                <p className="mt-3 text-gray-600 dark:text-gray-400 leading-relaxed line-clamp-4">{summary(lead)}</p>
                <div className="flex flex-wrap items-center gap-4 mt-4 text-sm">
                  <Link href={`/news/${lead.id}`} className="font-semibold text-brand-600 dark:text-brand-400 hover:underline">{t.newsReadMore} →</Link>
                  <Link href={discussHref(lead, lang)} className="font-medium text-gray-600 dark:text-gray-300 hover:text-brand-600">
                    <MessageCircle className="inline w-4 h-4 -mt-0.5 mr-1" strokeWidth={1.75} aria-hidden="true" />{t.newsDiscuss}
                  </Link>
                </div>
              </div>
            </article>

            {/* the rest: photo cards */}
            {rest.length > 0 && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-8">
                {rest.map(item => (
                  <article key={item.id} className="group flex flex-col">
                    <Link href={`/news/${item.id}`} className="relative block rounded-card overflow-hidden" tabIndex={-1} aria-hidden="true">
                      <NewsImage src={item.image_url} title={item.title_en} source={item.source}
                        className="aspect-[16/9] group-hover:scale-[1.03] transition-transform duration-300" />
                      {date(item)}
                    </Link>
                    <div className="mt-3 flex items-center gap-2 text-[11px]">
                      <span className="font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">{item.source}</span>
                      <span className="ml-auto">{adminHide(item)}</span>
                    </div>
                    <h3 className="mt-1 text-[17px] font-semibold leading-snug text-gray-900 dark:text-white line-clamp-3">
                      <Link href={`/news/${item.id}`} className="hover:text-brand-600 dark:hover:text-brand-400">{title(item)}</Link>
                    </h3>
                    <p className="mt-1.5 text-sm text-gray-600 dark:text-gray-400 leading-relaxed line-clamp-2">{summary(item)}</p>
                  </article>
                ))}
              </div>
            )}
          </div>
        )
      })()}

    </div>
  )
}
