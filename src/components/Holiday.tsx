'use client'
import { useEffect, useRef, useState } from 'react'
import { useApp } from '@/contexts/AppContext'

/**
 * Temporary New Year decorations. They switch themselves off after HOLIDAY_END
 * (Tbilisi time) — nothing to remove by hand. To end early, set the date to the past.
 */
const HOLIDAY_START = Date.parse('2026-12-14T00:00:00+04:00')
const HOLIDAY_END = Date.parse('2027-01-14T00:00:00+04:00')
const SNOW_OFF_KEY = 'pf-snow-off'

const inSeason = (now: number) => now >= HOLIDAY_START && now < HOLIDAY_END

// Decided during render (server and browser agree, except in the very second the season
// starts or ends), so the greeting card is in the first paint instead of popping in and
// pushing the page down (that jump cost the home page its layout-shift score).
export function useHoliday(): boolean {
  const [on, setOn] = useState(() => inSeason(Date.now()))
  useEffect(() => { setOn(inSeason(Date.now())) }, [])
  return on
}

// ── Falling snow + a small button to turn it off ─────────────────────────────
export function Snowfall() {
  const on = useHoliday()
  const { t } = useApp()
  const [snow, setSnow] = useState(true)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    try { if (localStorage.getItem(SNOW_OFF_KEY) === '1') setSnow(false) } catch { /* private mode */ }
  }, [])

  useEffect(() => {
    if (!on || !snow) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let w = 0, h = 0, raf = 0
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth; h = window.innerHeight
      canvas.width = w * dpr; canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)
    const count = w < 640 ? 35 : 70
    const flakes = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: 1 + Math.random() * 2.6, s: 0.35 + Math.random() * 0.9,
      d: Math.random() * Math.PI * 2, o: 0.45 + Math.random() * 0.5,
    }))
    let last = performance.now()
    const frame = (now: number) => {
      const dt = Math.min((now - last) / 16.7, 3); last = now
      ctx.clearRect(0, 0, w, h)
      for (const f of flakes) {
        f.y += f.s * dt; f.d += 0.012 * dt; f.x += Math.sin(f.d) * 0.4 * dt
        if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w }
        if (f.x > w + 5) f.x = -5; else if (f.x < -5) f.x = w + 5
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255,255,255,${f.o})`
        ctx.shadowColor = 'rgba(150,180,220,0.6)'; ctx.shadowBlur = 2
        ctx.fill()
      }
      raf = requestAnimationFrame(frame)
    }
    const onVis = () => { cancelAnimationFrame(raf); if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame) } }
    raf = requestAnimationFrame(frame)
    document.addEventListener('visibilitychange', onVis)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', onVis) }
  }, [on, snow])

  if (!on) return null
  const toggle = () => {
    const next = !snow
    setSnow(next)
    try { localStorage.setItem(SNOW_OFF_KEY, next ? '0' : '1') } catch { /* ignore */ }
  }
  return (
    <>
      {snow && <canvas ref={canvasRef} aria-hidden="true" className="fixed inset-0 w-full h-full pointer-events-none z-[60]" />}
      <button type="button" onClick={toggle} title={snow ? t.snowOff : t.snowOn}
        className="fixed bottom-4 left-4 z-[61] w-10 h-10 rounded-full bg-white/90 dark:bg-gray-800/90 border border-gray-200 dark:border-gray-700 shadow-md flex items-center justify-center text-lg hover:scale-105 transition-transform">
        {snow ? '❄️' : '☃️'}
      </button>
    </>
  )
}

// ── String of blinking lights along the bottom edge of the navbar ────────────
const BULB_COLORS = ['#ef4444', '#facc15', '#22c55e', '#3b82f6', '#f97316', '#ec4899']
export function HolidayLights() {
  const on = useHoliday()
  if (!on) return null
  return (
    <div aria-hidden="true" className="pointer-events-none absolute left-0 right-0 -bottom-[9px] h-[14px] overflow-hidden">
      <svg className="absolute inset-x-0 top-0 w-full h-[6px]" preserveAspectRatio="none" viewBox="0 0 100 6">
        <path d="M0 1 Q 2.5 5 5 1 T 10 1 T 15 1 T 20 1 T 25 1 T 30 1 T 35 1 T 40 1 T 45 1 T 50 1 T 55 1 T 60 1 T 65 1 T 70 1 T 75 1 T 80 1 T 85 1 T 90 1 T 95 1 T 100 1"
          fill="none" stroke="#334155" strokeWidth="0.35" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="absolute inset-x-0 top-[2px] flex justify-around">
        {Array.from({ length: 40 }, (_, i) => (
          <span key={i} className={`pf-bulb ${i >= 20 ? 'hidden md:block' : ''}`}
            style={{ background: BULB_COLORS[i % BULB_COLORS.length], color: BULB_COLORS[i % BULB_COLORS.length], animationDelay: `${(i % 6) * 0.25}s` }} />
        ))}
      </div>
    </div>
  )
}

// ── Little Santa hat sitting on the logo ─────────────────────────────────────
export function SantaHat() {
  const on = useHoliday()
  if (!on) return null
  return (
    <svg aria-hidden="true" viewBox="0 0 40 34" className="pointer-events-none absolute -top-[13px] -left-[6px] w-[30px] h-[26px] -rotate-[18deg]">
      <path d="M5 26 C 9 10, 22 2, 34 8 C 28 10, 27 16, 29 25 Z" fill="#dc2626" />
      <rect x="2" y="24" width="30" height="8" rx="4" fill="#f8fafc" />
      <circle cx="35" cy="9" r="4.5" fill="#f8fafc" />
    </svg>
  )
}

// ── Greeting card at the top of the home page ────────────────────────────────
export function HolidayBanner() {
  const on = useHoliday()
  const { t } = useApp()
  if (!on) return null
  return (
    <div className="relative overflow-hidden rounded-2xl mb-6 px-6 py-5 text-white shadow-sm"
      style={{ background: 'linear-gradient(120deg, #7f1d1d 0%, #b91c1c 45%, #14532d 100%)' }}>
      <div aria-hidden="true" className="absolute -right-3 -top-4 text-7xl opacity-20 select-none">❄</div>
      <div aria-hidden="true" className="absolute right-24 -bottom-6 text-6xl opacity-15 select-none">❄</div>
      <div className="relative flex items-center gap-4">
        <div className="text-4xl shrink-0" aria-hidden="true">🎄</div>
        <div>
          <div className="text-base sm:text-lg font-semibold">{t.holidayText}</div>
        </div>
      </div>
    </div>
  )
}
