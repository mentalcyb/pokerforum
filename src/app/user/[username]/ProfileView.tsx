'use client'
import { useEffect, useRef, useState } from 'react'
import { CalendarDays, Inbox, Mail, MessageSquare, Pencil } from 'lucide-react'
import OwnerRoleControl from '@/components/OwnerRoleControl'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useApp } from '@/contexts/AppContext'
import { catName, formatDate } from '@/lib/i18n'
import Link from 'next/link'
import PokerAvatar from '@/components/PokerAvatar'
import ErrorState from '@/components/ErrorState'

import type { PublicProfile as Profile, ProfilePost as Post } from '@/lib/forumData'

/** `initial` is the profile as rendered on the server. */
export default function ProfileView({ initial }: { initial?: { profile: Profile; posts: Post[] } }) {
  const { t, lang } = useApp()
  const params = useParams()
  const username = decodeURIComponent(params.username as string)
  const [profile, setProfile] = useState<Profile | null>(initial?.profile ?? null)
  const [posts, setPosts] = useState<Post[]>(initial?.posts ?? [])
  const usedInitial = useRef(false)
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(!initial)
  const [pageError, setPageError] = useState<string | null>(null)
  const [msgText, setMsgText] = useState('')
  const [msgSending, setMsgSending] = useState(false)
  const [msgSent, setMsgSent] = useState(false)
  const [msgError, setMsgError] = useState<string | null>(null)
  const [showMsgForm, setShowMsgForm] = useState(false)
  const supabase = createClient()

  async function load(silent = false) {
    if (!silent) { setLoading(true); setPageError(null) }
    try {
      const { data: { user } } = await supabase.auth.getUser()
      setCurrentUserId(user?.id ?? null)

      const { data: prof, error: profErr } = await supabase
        .from('profiles')
        .select('id, username, avatar, signature, is_admin, created_at')
        .eq('username', username)
        .single()

      if (profErr && profErr.code !== 'PGRST116') throw profErr
      if (!prof) { setLoading(false); return }
      setProfile(prof as Profile)

      const { data: ps, error: psErr } = await supabase
        .from('posts')
        .select('id, title, created_at, reply_count, view_count, categories(*)')
        .eq('user_id', prof.id)
        .order('created_at', { ascending: false })
        .limit(20)
      if (psErr) throw psErr

      setPosts((ps as unknown as Post[]) ?? [])
    } catch (e) {
      console.error('[user profile] failed to load:', e)
      if (!silent) setPageError(t.loadError)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    // server copy first, then a quiet refresh (also finds out who is looking: message form, owner tools)
    const fromServer = !!initial && !usedInitial.current && initial.profile.username === username
    usedInitial.current = true
    load(fromServer)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username])

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault()
    if (!currentUserId || !profile || !msgText.trim()) return
    setMsgSending(true); setMsgError(null)
    const { error } = await supabase.from('messages').insert({
      sender_id: currentUserId,
      receiver_id: profile.id,
      content: msgText.trim(),
    })
    if (error) { setMsgError(error.message); setMsgSending(false); return }
    setMsgText(''); setMsgSent(true); setShowMsgForm(false); setMsgSending(false)
  }

  function timeAgo(dateStr: string) {
    const diff = Date.now() - new Date(dateStr).getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 60) return `${mins} ${t.min} ${t.ago}`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return `${hrs} ${t.hr} ${t.ago}`
    const days = Math.floor(hrs / 24)
    if (days < 30) return `${days} ${t.day} ${t.ago}`
    return formatDate(new Date(dateStr), t)
  }

  if (loading) return <div className="flex items-center justify-center min-h-screen text-gray-400">{t.loading}</div>
  if (pageError) return (
    <div className="flex items-center justify-center min-h-screen">
      <ErrorState message={pageError} retryLabel={t.retry} onRetry={load} />
    </div>
  )
  if (!profile) return <div className="flex items-center justify-center min-h-screen text-gray-400">{t.userNotFound}</div>

  const joinDate = formatDate(new Date(profile.created_at), t)
  const isOwnProfile = currentUserId === profile.id
  const canMessage = !!currentUserId && !isOwnProfile

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <Link href="/" className="text-brand-600 text-sm hover:underline mb-4 block">← {t.home}</Link>

      {/* Profile card */}
      <div className="bg-white dark:bg-gray-900 rounded-card border border-gray-200 dark:border-gray-800 p-6 mb-6">
        <div className="flex items-start gap-5">
          <PokerAvatar avatarId={profile.avatar} size={72} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">{profile.username}</h1>
              {profile.is_admin && (
                <span className="px-2 py-0.5 text-xs font-semibold rounded bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400">
                  {t.adminBadge}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-4 mt-2 text-sm text-gray-500 dark:text-gray-400">
              <span className="inline-flex items-center gap-1.5"><CalendarDays className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />{t.joinDate}: {joinDate}</span>
              <span className="inline-flex items-center gap-1.5"><MessageSquare className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />{posts.length} {t.postCountLabel}</span>
            </div>
            {profile.signature && (
              <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-800 text-sm text-gray-500 dark:text-gray-400 italic">
                &ldquo;{profile.signature}&rdquo;
              </div>
            )}
          </div>
          <div className="flex flex-col gap-2 flex-shrink-0">
            {isOwnProfile && (
              <Link href="/profile" className="px-3 py-1.5 text-xs border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors text-center inline-flex items-center justify-center gap-1.5">
                <Pencil className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> {t.profileSettings}
              </Link>
            )}
            {canMessage && (
              <button
                onClick={() => { setShowMsgForm(v => !v); setMsgSent(false) }}
                className="px-3 py-1.5 text-xs bg-brand-600 hover:bg-brand-700 text-white rounded-lg transition-colors inline-flex items-center justify-center gap-1.5"
              >
                <Mail className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> {t.sendMessage}
              </button>
            )}
            {currentUserId && (
              <Link href="/inbox" className="px-3 py-1.5 text-xs border border-brand-200 dark:border-brand-800 text-brand-600 rounded-lg hover:bg-brand-50 dark:hover:bg-brand-900/20 transition-colors text-center inline-flex items-center justify-center gap-1.5">
                <Inbox className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> {t.inbox}
              </Link>
            )}
          </div>
        </div>

        {!isOwnProfile && <OwnerRoleControl userId={profile.id} />}

        {/* Message form */}
        {showMsgForm && (
          <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
            <form onSubmit={sendMessage} className="space-y-2">
              <textarea
                value={msgText}
                onChange={e => setMsgText(e.target.value)}
                rows={3}
                placeholder={t.messagePlaceholder}
                className="w-full px-3 py-2.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
              />
              {msgError && <p className="text-xs text-red-500">{msgError}</p>}
              <div className="flex gap-2">
                <button type="submit" disabled={msgSending || !msgText.trim()}
                  className="px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors">
                  {msgSending ? t.loading : t.sendMessage}
                </button>
                <button type="button" onClick={() => setShowMsgForm(false)}
                  className="px-4 py-2 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 text-sm rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                  {t.cancel}
                </button>
              </div>
            </form>
          </div>
        )}
        {msgSent && (
          <div className="mt-3 px-3 py-2 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 text-sm rounded-lg">
            ✓ {t.messageSent}
          </div>
        )}
      </div>

      {/* Recent posts */}
      <div className="bg-white dark:bg-gray-900 rounded-card border border-gray-200 dark:border-gray-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800">
          <h2 className="font-semibold text-gray-900 dark:text-white text-sm">{t.recentPosts}</h2>
        </div>
        {posts.length === 0 ? (
          <div className="p-8 text-center text-gray-400">{t.noPostsYet}</div>
        ) : posts.map(post => (
          <Link key={post.id} href={`/post/${post.id}`}
            className="flex items-center gap-4 px-5 py-4 border-b border-gray-50 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors last:border-0">
            <div className="flex-1 min-w-0">
              <div className="text-xs text-brand-600 mb-0.5">{catName(post.categories, lang)}</div>
              <div className="font-medium text-gray-900 dark:text-white text-sm truncate">{post.title}</div>
              <div className="text-xs text-gray-400 mt-0.5" suppressHydrationWarning>{timeAgo(post.created_at)}</div>
            </div>
            <div className="text-right flex-shrink-0 text-xs text-gray-400 space-y-0.5">
              <div>{post.reply_count} {t.replies}</div>
              <div>{post.view_count} {t.views}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
