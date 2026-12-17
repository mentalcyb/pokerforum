'use client'
import Link from 'next/link'
import { CalendarDays, Calculator, Download, MessageCircle, Moon, Newspaper, Settings, ShieldCheck, Spade, Sun, Trophy, Tv } from 'lucide-react'
import { HolidayLights, SantaHat } from '@/components/Holiday'
import { useApp } from '@/contexts/AppContext'
import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { User } from '@supabase/supabase-js'
import PokerAvatar from '@/components/PokerAvatar'
import { LanguageDropdown, LanguageSegmented } from '@/components/LanguageSwitcher'
import { openInstallCard, isStandaloneApp } from '@/components/InstallApp'

export default function Navbar() {
  const { t, dark, toggleDark } = useApp()
  const [user, setUser] = useState<User | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [isMod, setIsMod] = useState(false)
  const [avatar, setAvatar] = useState<string>('spade')
  const [unreadCount, setUnreadCount] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [liveCount, setLiveCount] = useState(0)
  const [canInstall, setCanInstall] = useState(false)
  const [chatUnread, setChatUnread] = useState(0)
  const menuRef = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const chatPoll = useRef<ReturnType<typeof setInterval> | null>(null)
  const supabase = createClient()

  async function loadProfile(uid: string) {
    try {
      const { data: p } = await supabase
        .from('profiles').select('is_admin, is_moderator, avatar').eq('id', uid).single()
      if (p) {
        if (p.is_admin) {
          const check = async () => {
            const { data: { session } } = await supabase.auth.getSession()
            const r = await fetch('/api/admin/concierge?count=1', { headers: { Authorization: `Bearer ${session?.access_token ?? ''}` } }).catch(() => null)
            if (r?.ok) setChatUnread((await r.json()).unread ?? 0)
          }
          check()
          if (chatPoll.current) clearInterval(chatPoll.current)
          chatPoll.current = setInterval(check, 30000)
        }
        setIsAdmin(p.is_admin || false)
        setIsMod(p.is_moderator || false)
        setAvatar(p.avatar || 'spade')
      }
      supabase.from('profiles').update({ last_seen: new Date().toISOString() }).eq('id', uid).then(() => {})
      supabase.from('messages').select('id', { count: 'exact', head: true })
        .eq('receiver_id', uid).eq('read', false)
        .then(({ count }) => setUnreadCount(count ?? 0))
    } catch (e) {
      console.warn('[Navbar] failed to load profile:', e)
    }
  }

  useEffect(() => {
    setCanInstall(!isStandaloneApp())
    fetch('/api/streams/live').then(r => r.json()).then(j => setLiveCount(j.live?.length ?? 0)).catch(() => {})
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user)
      if (data.user) loadProfile(data.user.id)
    }).catch(e => console.warn('[Navbar] auth check failed:', e))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      setUser(session?.user ?? null)
      if (session?.user) loadProfile(session.user.id)
      else { setIsAdmin(false); setIsMod(false); setAvatar('spade'); setUnreadCount(0) }
    })
    const onAvatarUpdated = (e: Event) => setAvatar((e as CustomEvent).detail)
    window.addEventListener('avatar-updated', onAvatarUpdated)

    // Close menu on outside click
    function handleOutsideClick(e: MouseEvent) {
      const target = e.target as Node
      const clickedInsideMenu = menuRef.current?.contains(target)
      const clickedToggleBtn = toggleRef.current?.contains(target)
      if (!clickedInsideMenu && !clickedToggleBtn) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)

    return () => {
      subscription.unsubscribe()
      if (chatPoll.current) clearInterval(chatPoll.current)
      window.removeEventListener('avatar-updated', onAvatarUpdated)
      document.removeEventListener('mousedown', handleOutsideClick)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setUser(null); setIsAdmin(false); setIsMod(false); setAvatar('spade'); setUnreadCount(0)
    setMenuOpen(false)
  }

  const close = () => setMenuOpen(false)

  return (
    <nav className="sticky top-0 z-50 bg-white/85 dark:bg-gray-950/80 backdrop-blur border-b border-gray-200 dark:border-gray-800">
      <HolidayLights />
      <div className="w-full px-4 lg:px-6 flex items-center justify-between gap-4 h-14">

        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 shrink-0" onClick={close}>
          <span className="relative shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.svg" alt="pokerforum.ge logo" width={48} height={48} className="rounded-full" />
            <SantaHat />
          </span>
          <span className="font-semibold text-gray-900 dark:text-white">{t.siteName}</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://flagcdn.com/w20/ge.png" width={20} height={14} alt="GE" className="inline-block" />
        </Link>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-1.5 lg:gap-2 whitespace-nowrap">
          <LanguageDropdown />
          <button onClick={toggleDark}
            className="w-8 h-8 flex items-center justify-center rounded-md border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-gray-700 dark:text-gray-300"
            title={dark ? t.lightMode : t.darkMode} aria-label={dark ? t.lightMode : t.darkMode}>
            {dark ? <Sun className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> : <Moon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />}
          </button>

            <Link href="/news" className="px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors font-medium hidden lg:inline-flex items-center gap-1.5 title={t.news} aria-label={t.news}">
              <Newspaper className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> <span className="hidden min-[1760px]:inline">{t.news}</span>
            </Link>
            <Link href="/rankings" className="px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors font-medium hidden lg:inline-flex items-center gap-1.5 title={t.rankings} aria-label={t.rankings}">
              <Trophy className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> <span className="hidden min-[1760px]:inline">{t.rankings}</span>
            </Link>
            <Link href="/streams" className="px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors font-medium hidden lg:inline-flex items-center gap-1.5 title={t.streams} aria-label={t.streams}">
              <Tv className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> <span className="hidden min-[1760px]:inline">{t.streams}</span>
              {liveCount > 0 && <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" title={t.streamsLiveNow} />}
            </Link>
            <Link href="/odds-calculator" className="px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors font-medium hidden lg:inline-flex items-center gap-1.5 title={t.oddsCalc} aria-label={t.oddsCalc}">
              <Calculator className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> <span className="hidden min-[1760px]:inline">{t.oddsCalc}</span>
            </Link>
            <Link href="/home-games" className="px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors font-medium hidden lg:inline-flex items-center gap-1.5 title={t.homeGames} aria-label={t.homeGames}">
              <Spade className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> <span className="hidden min-[1760px]:inline">{t.homeGames}</span>
            </Link>

          {user ? (
            <>
              {(isAdmin || isMod) && (
                <Link href="/admin" title={isAdmin ? t.adminBadge : t.isModerator}
                  className="px-2.5 py-1.5 text-sm text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors font-medium">
                  {isAdmin ? <Settings className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> : <ShieldCheck className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />}<span className="sr-only">{isAdmin ? t.adminBadge : t.isModerator}</span>
                </Link>
              )}
              {isAdmin && (
                <Link href="/chats" title="სტუმრების ჩატი" className="relative flex items-center justify-center w-8 h-8 rounded-md border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
                  <MessageCircle className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  {chatUnread > 0 && <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 bg-red-600 text-white text-[10px] rounded-full flex items-center justify-center font-bold">{chatUnread}</span>}
                </Link>
              )}
              <Link href="/new-post" className="px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white text-sm rounded-lg transition-colors font-medium">
                + {t.newPost}
              </Link>
              <Link href="/inbox" className="relative flex items-center justify-center w-8 h-8 rounded-md border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-gray-600 dark:text-gray-400" title={t.inbox}>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
                </svg>
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-brand-600 text-white text-xs rounded-full flex items-center justify-center font-bold leading-none">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>
              <Link href="/profile" className="flex items-center hover:opacity-80 transition-opacity" title={t.profile}>
                <PokerAvatar avatarId={avatar} size={30} />
              </Link>
              <button onClick={handleLogout} title={t.logout}
                className="px-2 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
                </svg>
                <span className="sr-only">{t.logout}</span>
              </button>
            </>
          ) : (
            <>
              <Link href="/auth?mode=login" className="px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors">
                {t.login}
              </Link>
              <Link href="/auth?mode=register" className="px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white text-sm rounded-lg transition-colors font-medium">
                {t.register}
              </Link>
            </>
          )}
        </div>

        {/* Mobile: unread badge + hamburger */}
        <div className="flex md:hidden items-center gap-2">
          {user && unreadCount > 0 && (
            <Link href="/inbox" onClick={close} className="relative flex items-center justify-center w-8 h-8 text-gray-600 dark:text-gray-400">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
              </svg>
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-brand-600 text-white text-xs rounded-full flex items-center justify-center font-bold leading-none">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            </Link>
          )}
          <button
            ref={toggleRef}
            onClick={() => setMenuOpen(v => !v)}
            className="w-9 h-9 flex items-center justify-center rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-gray-700 dark:text-gray-300"
            aria-label={t.menu}
          >
            {menuOpen ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/>
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16"/>
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile dropdown */}
      {menuOpen && (
        <div ref={menuRef} className="md:hidden border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 px-4 py-3 space-y-1">

          {/* Language + theme row */}
          <div className="flex items-center gap-2 pb-3 border-b border-gray-100 dark:border-gray-800">
            <LanguageSegmented />
            <button onClick={toggleDark}
              className="flex-1 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-gray-700 dark:text-gray-300 text-center">
              <span className="inline-flex items-center gap-2">{dark ? <Sun className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" /> : <Moon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />}{dark ? t.lightMode : t.darkMode}</span>
            </button>
          </div>

          {/* Tools (always visible) */}
          <div className="pb-2 border-b border-gray-100 dark:border-gray-800 space-y-1">
            <Link href="/news" onClick={close} className="flex items-center gap-3 py-2.5 px-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
              <Newspaper className="w-5 h-5 text-gray-500 dark:text-gray-400" strokeWidth={1.75} aria-hidden="true" />
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{t.news}</span>
            </Link>
            <Link href="/tournaments" onClick={close} className="flex items-center gap-3 py-2.5 px-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
              <CalendarDays className="w-5 h-5 text-gray-500 dark:text-gray-400" strokeWidth={1.75} aria-hidden="true" />
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{t.tournamentsNav}</span>
            </Link>
            <Link href="/rankings" onClick={close} className="flex items-center gap-3 py-2.5 px-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
              <Trophy className="w-5 h-5 text-gray-500 dark:text-gray-400" strokeWidth={1.75} aria-hidden="true" />
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{t.rankingsTitle}</span>
            </Link>
            {canInstall && (
              <button onClick={() => { close(); openInstallCard() }} className="w-full flex items-center gap-3 py-2.5 px-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors text-left">
                <Download className="w-5 h-5 text-gray-500 dark:text-gray-400" strokeWidth={1.75} aria-hidden="true" />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{t.installButton}</span>
              </button>
            )}
            <Link href="/streams" onClick={close} className="flex items-center gap-3 py-2.5 px-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
              <Tv className="w-5 h-5 text-gray-500 dark:text-gray-400" strokeWidth={1.75} aria-hidden="true" />
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{t.streams}</span>
              {liveCount > 0 && <span className="ml-auto text-[11px] font-bold px-2 py-0.5 rounded bg-red-600 text-white">● {liveCount} LIVE</span>}
            </Link>
            <Link href="/odds-calculator" onClick={close} className="flex items-center gap-3 py-2.5 px-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
              <Calculator className="w-5 h-5 text-gray-500 dark:text-gray-400" strokeWidth={1.75} aria-hidden="true" />
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{t.oddsCalc}</span>
            </Link>
            <Link href="/home-games" onClick={close} className="flex items-center gap-3 py-2.5 px-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
              <Spade className="w-5 h-5 text-gray-500 dark:text-gray-400" strokeWidth={1.75} aria-hidden="true" />
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{t.homeGames}</span>
            </Link>
          </div>

          {user ? (
            <>
              {/* User identity */}
              <Link href="/profile" onClick={close} className="flex items-center gap-3 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg px-2 transition-colors">
                <PokerAvatar avatarId={avatar} size={32} />
                <span className="text-sm font-medium text-gray-900 dark:text-white">{t.profile}</span>
              </Link>

              <Link href="/new-post" onClick={close} className="flex items-center gap-3 py-2.5 px-2 rounded-lg bg-brand-600 hover:bg-brand-700 transition-colors">
                <span className="text-sm font-medium text-white">+ {t.newPost}</span>
              </Link>

              <Link href="/inbox" onClick={close} className="flex items-center gap-3 py-2.5 px-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                <svg className="w-5 h-5 text-gray-500 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
                </svg>
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{t.inbox}</span>
                {unreadCount > 0 && (
                  <span className="ml-auto px-1.5 py-0.5 bg-brand-600 text-white text-xs rounded-full font-bold">{unreadCount}</span>
                )}
              </Link>

              {isAdmin && (<>
                <Link href="/chats" onClick={close} className="flex items-center gap-3 py-2.5 px-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                  <MessageCircle className="w-5 h-5 text-gray-500 dark:text-gray-400" strokeWidth={1.75} aria-hidden="true" />
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">სტუმრების ჩატი</span>
                  {chatUnread > 0 && <span className="ml-auto text-[11px] font-bold px-2 py-0.5 rounded bg-red-600 text-white">{chatUnread}</span>}
                </Link>
                <Link href="/admin" onClick={close} className="flex items-center gap-3 py-2.5 px-2 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors">
                  <Settings className="w-5 h-5 text-amber-600 dark:text-amber-400" strokeWidth={1.75} aria-hidden="true" />
                  <span className="text-sm font-medium text-amber-600 dark:text-amber-400">{t.adminBadge}</span>
                </Link>
              </>)}

              <button onClick={handleLogout} className="w-full flex items-center gap-3 py-2.5 px-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors text-left">
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
                </svg>
                <span className="text-sm font-medium text-gray-600 dark:text-gray-400">{t.logout}</span>
              </button>
            </>
          ) : (
            <>
              <Link href="/auth?mode=login" onClick={close} className="flex items-center justify-center py-2.5 px-4 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{t.login}</span>
              </Link>
              <Link href="/auth?mode=register" onClick={close} className="flex items-center justify-center py-2.5 px-4 rounded-lg bg-brand-600 hover:bg-brand-700 transition-colors">
                <span className="text-sm font-medium text-white">{t.register}</span>
              </Link>
            </>
          )}
        </div>
      )}
    </nav>
  )
}
