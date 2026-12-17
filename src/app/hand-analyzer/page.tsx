'use client'
import { useState, useEffect } from 'react'
import { MessageCircle, Sparkles, Target } from 'lucide-react'
import { useApp } from '@/contexts/AppContext'

const SAMPLE_PS = `PokerStars Hand #243000000001: Hold'em No Limit ($0.25/$0.50 USD) - 2024/05/01 20:00:00 ET
Table 'TableName' 6-max Seat #1 is the button
Seat 1: BTN ($50 in chips)
Seat 2: SB ($48 in chips)
Seat 3: BB ($52 in chips)
Seat 4: Hero ($55 in chips)
SB: posts small blind $0.25
BB: posts big blind $0.50
*** HOLE CARDS ***
Dealt to Hero [Ah Kd]
Hero: raises $1.50 to $2
BTN: folds
SB: folds
BB: calls $1.50
*** FLOP *** [Ac 7h 2d]
BB: checks
Hero: bets $2.50
BB: calls $2.50
*** TURN *** [Ac 7h 2d] [Ks]
BB: checks
Hero: bets $6
BB: raises $15 to $21
Hero: calls $15
*** RIVER *** [Ac 7h 2d Ks] [7d]
BB: bets $26.50 and is all-in
Hero: folds
*** SUMMARY ***
Total pot $46.50`

type StreetResult = { assessment: string; status: 'ok' | 'warning' | 'error'; note: string } | null

type Analysis = {
  summary: string
  preflop: StreetResult
  flop: StreetResult
  turn: StreetResult
  river: StreetResult
  keyMistake: string | null
  discussion: string
}

const STATUS_STYLES = {
  ok: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800',
  warning: 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800',
  error: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800',
}
const STATUS_ICON = { ok: '✓', warning: '⚠', error: '✗' }

const LS_KEY = 'hand-analyzer-lang'

export default function HandAnalyzerPage() {
  const { t, lang: siteLang } = useApp()
  const STATUS_LABEL = { ok: t.haGood, warning: t.haQuestionable, error: t.haMistake }
  const [handHistory, setHandHistory] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  // Language of the AI answer: the user's saved choice, otherwise the site language
  const [lang, setLangState] = useState<'en' | 'ka'>(siteLang)

  useEffect(() => {
    const saved = localStorage.getItem(LS_KEY)
    if (saved === 'ka' || saved === 'en') setLangState(saved)
    else setLangState(siteLang)
  }, [siteLang])

  function setLang(l: 'en' | 'ka') {
    setLangState(l)
    localStorage.setItem(LS_KEY, l)
  }

  async function analyze() {
    if (!handHistory.trim()) { setError(t.haErrEmpty); return }
    setLoading(true)
    setError('')
    setAnalysis(null)
    try {
      const res = await fetch('/api/analyze-hand', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ handHistory, lang }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error || t.haErrFailed); return }
      setAnalysis(data.analysis)
    } catch {
      setError(t.networkError)
    } finally {
      setLoading(false)
    }
  }

  const streets: { key: keyof Analysis; label: string }[] = [
    { key: 'preflop', label: t.streetPreflop },
    { key: 'flop', label: t.streetFlop },
    { key: 'turn', label: t.streetTurn },
    { key: 'river', label: t.streetRiver },
  ]

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 bg-brand-600 rounded-xl flex items-center justify-center text-white"><Sparkles className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" /></div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">{t.haTitle}</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">{t.haFormats}</p>
          </div>
        </div>
        <p className="text-sm text-gray-600 dark:text-gray-400 mt-3 leading-relaxed">
          {t.haIntro}
        </p>
      </div>

      {/* Input */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5 mb-5">
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">{t.haHandHistory}</label>
          <button
            onClick={() => setHandHistory(SAMPLE_PS)}
            className="text-xs text-brand-600 hover:text-brand-700 font-medium"
          >
            {t.haLoadExample}
          </button>
        </div>
        <textarea
          value={handHistory}
          onChange={e => setHandHistory(e.target.value)}
          placeholder={t.haPlaceholder}
          rows={12}
          className="w-full text-xs font-mono bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-3 text-gray-800 dark:text-gray-200 resize-y focus:outline-none focus:ring-2 focus:ring-brand-500 placeholder-gray-400"
        />
        {error && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>}

        {/* Language toggle + Analyze button */}
        <div className="mt-3 flex gap-2">
          <div className="flex rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700 flex-shrink-0" role="group" aria-label={t.haAnswerLang} title={t.haAnswerLang}>
            <button
              onClick={() => setLang('ka')}
              className={`px-3 py-2.5 text-sm font-medium transition-colors ${
                lang === 'ka'
                  ? 'bg-brand-600 text-white'
                  : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'
              }`}
            >
              🇬🇪 {t.langGeorgian}
            </button>
            <button
              onClick={() => setLang('en')}
              className={`px-3 py-2.5 text-sm font-medium transition-colors ${
                lang === 'en'
                  ? 'bg-brand-600 text-white'
                  : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'
              }`}
            >
              🇬🇧 {t.langEnglish}
            </button>
          </div>
          <button
            onClick={analyze}
            disabled={loading}
            className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
                </svg>
                {t.haAnalyzing}
              </span>
            ) : t.haAnalyze}
          </button>
        </div>
      </div>

      {/* Results */}
      {analysis && (
        <div className="space-y-4">
          {/* Summary */}
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5">
            <h2 className="font-semibold text-gray-900 dark:text-white mb-2">{t.haSummary}</h2>
            <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">{analysis.summary}</p>
          </div>

          {/* Street breakdown */}
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800">
              <h2 className="font-semibold text-gray-900 dark:text-white">{t.haBreakdown}</h2>
            </div>
            {streets.map(({ key, label }) => {
              const s = analysis[key] as StreetResult
              if (!s) return null
              return (
                <div key={key} className="px-5 py-4 border-b border-gray-50 dark:border-gray-800 last:border-0">
                  <div className="flex items-start gap-3">
                    <span className={`flex-shrink-0 mt-0.5 inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded border ${STATUS_STYLES[s.status]}`}>
                      {STATUS_ICON[s.status]} {STATUS_LABEL[s.status]}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">{label}</div>
                      <p className="text-sm font-medium text-gray-900 dark:text-white leading-snug">{s.assessment}</p>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 leading-relaxed">{s.note}</p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Key mistake */}
          {analysis.keyMistake && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl p-5">
              <div className="flex items-start gap-3">
                <Target className="w-5 h-5 flex-shrink-0 text-brand-600 dark:text-brand-400" strokeWidth={1.75} aria-hidden="true" />
                <div>
                  <h3 className="font-semibold text-red-800 dark:text-red-300 mb-1">{t.haKeySpot}</h3>
                  <p className="text-sm text-red-700 dark:text-red-400 leading-relaxed">{analysis.keyMistake}</p>
                </div>
              </div>
            </div>
          )}

          {/* Discussion starter */}
          <div className="bg-brand-50 dark:bg-brand-900/20 border border-brand-200 dark:border-brand-800 rounded-2xl p-5">
            <div className="flex items-start gap-3">
              <MessageCircle className="w-5 h-5 flex-shrink-0 text-brand-600 dark:text-brand-400" strokeWidth={1.75} aria-hidden="true" />
              <div>
                <h3 className="font-semibold text-brand-800 dark:text-brand-300 mb-1">{t.haDiscussion}</h3>
                <p className="text-sm text-brand-700 dark:text-brand-400 leading-relaxed">{analysis.discussion}</p>
              </div>
            </div>
            <button
              onClick={() => {
                if (!analysis) return
                const streetLines = (['preflop', 'flop', 'turn', 'river'] as const)
                  .map(s => {
                    const r = analysis[s]
                    if (!r) return null
                    const icon = r.status === 'ok' ? '✓' : r.status === 'warning' ? '⚠' : '✗'
                    const label = streets.find(x => x.key === s)?.label ?? s
                    return `${label.toUpperCase()} [${icon}]\n${r.assessment}\n${r.note}`
                  })
                  .filter(Boolean)
                  .join('\n\n')

                const body =
                  `📋 ${t.haSummary.toUpperCase()}\n${analysis.summary}` +
                  `\n\n🃏 ${t.haBreakdown.toUpperCase()}\n${streetLines}` +
                  (analysis.keyMistake ? `\n\n🎯 ${t.haKeySpot.toUpperCase()}\n${analysis.keyMistake}` : '') +
                  `\n\n💬 ${t.haDiscussion.toUpperCase()}\n${analysis.discussion}` +
                  `\n\n---\n📄 ${t.haPostHistory.toUpperCase()}\n${handHistory}`

                localStorage.setItem('hand-analyzer-prefill', body)
                window.location.href = '/post/37'
              }}
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 dark:text-brand-400 hover:text-brand-900 dark:hover:text-brand-200 transition-colors"
            >
              {t.haPostToForum}
            </button>
          </div>
        </div>
      )}

      <p className="mt-8 text-center text-xs text-gray-400 dark:text-gray-600">
        {t.poweredBy}
      </p>
    </div>
  )
}
