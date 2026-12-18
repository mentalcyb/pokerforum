'use client'
import { useEffect, useState } from 'react'
import { Coins, Globe, Spade, Trophy, Users } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useApp } from '@/contexts/AppContext'
import { createClient } from '@/lib/supabase'
import { homeGamesFetch } from '@/lib/poker/client'

type TableSummary = {
  code: string
  name: string
  isHost: boolean
  config: { smallBlind: number; bigBlind: number; startingStack: number; maxSeats: number; turnSeconds: number; mode?: 'cash' | 'tournament'; levelMinutes?: number; game?: 'holdem' | 'omaha' }
  players: number
  phase: string
}

type PublicTable = { code: string; game: 'holdem' | 'omaha'; smallBlind: number; bigBlind: number; maxSeats: number; players: number; playing: boolean }

const BLIND_OPTIONS = [
  [1, 2], [5, 10], [10, 20], [25, 50], [50, 100],
] as const
const STACK_IN_BB = [50, 100, 200] as const
const SEAT_OPTIONS = [2, 4, 6, 8, 9] as const
const TIMER_OPTIONS = [15, 30, 45, 60] as const
const LEVEL_OPTIONS = [3, 5, 10, 15, 20] as const

export default function HomeGamesLobby() {
  const { t } = useApp()
  const router = useRouter()
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null)
  const [tables, setTables] = useState<TableSummary[]>([])
  const [publicTables, setPublicTables] = useState<PublicTable[] | null>(null)
  const [name, setName] = useState('')
  const [blinds, setBlinds] = useState(1) // index into BLIND_OPTIONS
  const [stackBB, setStackBB] = useState<number>(100)
  const [seats, setSeats] = useState<number>(6)
  const [timer, setTimer] = useState<number>(30)
  const [mode, setMode] = useState<'cash' | 'tournament'>('cash')
  const [game, setGame] = useState<'holdem' | 'omaha'>('holdem')
  const [levelMinutes, setLevelMinutes] = useState<number>(10)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // open tables: shown to everyone, refreshed so the player counts stay current
  useEffect(() => {
    let alive = true
    const load = () => fetch('/api/home-games/public', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (alive && d?.tables) setPublicTables(d.tables) })
      .catch(() => { /* offline: keep the last list */ })
    load()
    const id = setInterval(load, 15_000)
    return () => { alive = false; clearInterval(id) }
  }, [])

  useEffect(() => {
    createClient().auth.getSession().then(({ data }) => {
      setLoggedIn(!!data.session)
      if (data.session) loadTables()
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function loadTables() {
    const res = await homeGamesFetch<{ tables: TableSummary[] }>('')
    if (res.ok) setTables(res.data.tables)
  }

  async function create(e: React.FormEvent) {
    e.preventDefault()
    setCreating(true)
    setError(null)
    const [sb, bb] = BLIND_OPTIONS[blinds]
    const res = await homeGamesFetch<{ code: string }>('', {
      method: 'POST',
      body: { name, smallBlind: sb, bigBlind: bb, startingStack: bb * stackBB, maxSeats: seats, turnSeconds: timer, mode, levelMinutes, game },
    })
    setCreating(false)
    if (!res.ok) { setError(t.hgErrors[res.error] ?? t.loadError); return }
    router.push(`/home-games/${res.data.code}`)
  }

  const chip = (active: boolean) =>
    `px-3 py-1.5 text-sm rounded-lg border transition-colors ${active
      ? 'bg-brand-600 border-brand-600 text-white'
      : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:border-brand-400'}`

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 bg-brand-600 rounded-xl flex items-center justify-center text-white"><Spade className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" /></div>
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">{t.hgTitle}</h1>
      </div>
      <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">{t.hgSubtitle}</p>
      <p className="text-xs text-amber-700 dark:text-amber-400 mb-6">{t.hgPlayChips}</p>

      {publicTables && publicTables.length > 0 && (
        <section className="mb-6" aria-labelledby="public-tables">
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-x-3 gap-y-0.5 mb-2">
            <h2 id="public-tables" className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-brand-600 dark:text-brand-400" strokeWidth={1.75} aria-hidden="true" />{t.hgPublicTitle}
            </h2>
            <span className="text-xs text-gray-500 dark:text-gray-400">{t.hgPublicHint}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {publicTables.map(pt => (
              <Link key={pt.code} href={`/home-games/${pt.code}`}
                className="group flex items-center gap-4 p-4 rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:border-brand-400 transition-colors">
                <div className="w-11 h-11 rounded-xl bg-brand-600 text-white flex items-center justify-center shrink-0 font-bold text-sm">
                  {pt.game === 'omaha' ? 'PLO' : 'NL'}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-gray-900 dark:text-white truncate">{t.hgPublicTableName(pt.game === 'omaha')}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 flex items-center gap-1.5">
                    <span>{pt.smallBlind}/{pt.bigBlind}</span>·
                    <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />{pt.players}/{pt.maxSeats}</span>
                  </div>
                  <div className={`text-xs mt-0.5 flex items-center gap-1.5 ${pt.playing ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-gray-500 dark:text-gray-400'}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${pt.playing ? 'bg-emerald-500 animate-pulse' : 'bg-gray-400'}`} aria-hidden="true" />
                    {pt.playing ? t.hgPublicPlaying : t.hgPublicWaitingShort}
                  </div>
                </div>
                <span className="text-xs font-semibold text-brand-600 dark:text-brand-400 shrink-0 group-hover:translate-x-0.5 transition-transform">
                  {pt.players < pt.maxSeats ? t.hgPublicJoin : t.hgPublicWatch} →
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {loggedIn === false && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-6 text-center">
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">{t.hgLoginRequired}</p>
          <div className="flex justify-center gap-2">
            <Link href="/auth?mode=login" className="px-4 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300">{t.login}</Link>
            <Link href="/auth?mode=register" className="px-4 py-2 text-sm rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-medium">{t.register}</Link>
          </div>
        </div>
      )}

      {loggedIn && (
        <>
          <form onSubmit={create} className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5 mb-6 space-y-4">
            <h2 className="font-semibold text-gray-900 dark:text-white">{t.hgCreateTitle}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {([
                ['cash', null, t.hgModeCash, t.hgModeCashHint],
                ['tournament', null, t.hgModeTournament, t.hgModeTournamentHint],
              ] as const).map(([m, icon, title, hint]) => (
                <button type="button" key={m} onClick={() => setMode(m)}
                  className={`text-left p-3 rounded-xl border-2 transition-colors ${mode === m ? 'border-brand-600 bg-brand-50 dark:bg-brand-900/20' : 'border-gray-200 dark:border-gray-700 hover:border-brand-300'}`}>
                  <div className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-1.5">{m === 'cash' ? <Coins className="w-4 h-4 text-brand-600 dark:text-brand-400" strokeWidth={1.75} aria-hidden="true" /> : <Trophy className="w-4 h-4 text-brand-600 dark:text-brand-400" strokeWidth={1.75} aria-hidden="true" />}{title}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{hint}</div>
                </button>
              ))}
            </div>
            <div>
              <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1.5">{t.hgGame}</div>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => setGame('holdem')} aria-pressed={game === 'holdem'} className={chip(game === 'holdem')}>{t.hgGameHoldem}</button>
                <button type="button" onClick={() => setGame('omaha')} aria-pressed={game === 'omaha'} className={chip(game === 'omaha')}>{t.hgGameOmaha}</button>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5">{game === 'omaha' ? t.hgGameOmahaHint : t.hgGameHoldemHint}</p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1.5">{t.hgTableName}</label>
              <input value={name} onChange={e => setName(e.target.value)} maxLength={40} placeholder={t.hgTableNamePlaceholder}
                className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500" />
            </div>
            <div>
              <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1.5">{mode === 'tournament' ? t.hgStartingBlinds : t.hgBlinds}</div>
              <div className="flex flex-wrap gap-1.5">
                {BLIND_OPTIONS.map(([sb, bb], i) => (
                  <button type="button" key={bb} onClick={() => setBlinds(i)} className={chip(blinds === i)}>{sb}/{bb}</button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1.5">{t.hgStartingStack}</div>
              <div className="flex flex-wrap gap-1.5">
                {STACK_IN_BB.map(n => (
                  <button type="button" key={n} onClick={() => setStackBB(n)} className={chip(stackBB === n)}>
                    {(BLIND_OPTIONS[blinds][1] * n).toLocaleString()} <span className="opacity-70">({n} BB)</span>
                  </button>
                ))}
              </div>
            </div>
            {mode === 'tournament' && (
              <div>
                <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1.5">{t.hgLevelLength}</div>
                <div className="flex flex-wrap gap-1.5">
                  {LEVEL_OPTIONS.map(n => <button type="button" key={n} onClick={() => setLevelMinutes(n)} className={chip(levelMinutes === n)}>{n} {t.hgMinutes}</button>)}
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-6">
              <div>
                <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1.5">{t.hgSeats}</div>
                <div className="flex flex-wrap gap-1.5">
                  {SEAT_OPTIONS.map(n => <button type="button" key={n} onClick={() => setSeats(n)} className={chip(seats === n)}>{n}</button>)}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1.5">{t.hgTurnTime}</div>
                <div className="flex flex-wrap gap-1.5">
                  {TIMER_OPTIONS.map(n => <button type="button" key={n} onClick={() => setTimer(n)} className={chip(timer === n)}>{n}{t.hgSeconds}</button>)}
                </div>
              </div>
            </div>
            {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
            <button type="submit" disabled={creating}
              className="w-full py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors">
              {creating ? t.hgCreating : t.hgCreate}
            </button>
          </form>

          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800">
              <h2 className="font-semibold text-gray-900 dark:text-white">{t.hgMyTables}</h2>
            </div>
            {tables.length === 0 ? (
              <div className="p-6 text-center text-sm text-gray-400">{t.hgNoTables}</div>
            ) : tables.map(tb => (
              <Link key={tb.code} href={`/home-games/${tb.code}`}
                className="flex items-center gap-3 px-5 py-3.5 border-b border-gray-50 dark:border-gray-800 last:border-0 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-900 dark:text-white truncate">
                    {tb.name}
                    {tb.config.mode === 'tournament' && <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">🏆 {t.hgTournamentBadge}</span>}
                    {tb.isHost && <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400">{t.hgHostBadge}</span>}
                  </div>
                  <div className="text-xs text-gray-400 mt-0.5">
                    {tb.config.game === 'omaha' ? t.hgGameOmahaShort : t.hgGameHoldemShort} · {tb.config.smallBlind}/{tb.config.bigBlind} · {t.hgPlayers(tb.players)} / {tb.config.maxSeats}
                  </div>
                </div>
                <span className="text-xs font-semibold text-brand-600">{t.hgOpen} →</span>
              </Link>
            ))}
          </div>
        </>
      )}
      {/* How it works + FAQ: helps new visitors (and search engines) understand the page */}
      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-3">{t.hgHowTitle}</h2>
          <ol className="space-y-2 text-sm text-gray-600 dark:text-gray-400 list-decimal list-inside">
            {t.hgHowSteps.map((step, i) => <li key={i}>{step}</li>)}
          </ol>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-3">{t.hgFaqTitle}</h2>
          <dl className="space-y-2.5 text-sm">
            {t.hgFaq.map((f, i) => (
              <div key={i}>
                <dt className="font-medium text-gray-800 dark:text-gray-200">{f.q}</dt>
                <dd className="text-gray-600 dark:text-gray-400">{f.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </div>
  )
}
