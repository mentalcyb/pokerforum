'use client'
import { useState } from 'react'
import { Spade } from 'lucide-react'

// Series named in a headline, shown big on the cover when a story has no photo.
const SERIES = ['WSOP', 'WPT', 'EPT', 'Triton', 'PokerStars', 'GGPoker', 'APT', 'Merit', 'PLO', 'Hustler']

/**
 * A story's photo: the source's own preview image, loaded from the source and credited.
 * No photo, or it fails to load → a designed cover in the site's colours instead of a broken box.
 */
export default function NewsImage({ src, title, source, className = '', priority = false, credit = true }: {
  src?: string | null
  title: string
  source: string
  className?: string
  priority?: boolean
  credit?: boolean
}) {
  const [failed, setFailed] = useState(false)
  const show = !!src && !failed
  const series = SERIES.find(s => title.toLowerCase().includes(s.toLowerCase()))

  return (
    <div className={`relative overflow-hidden bg-gray-900 ${className}`}>
      {show ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src!} alt="" loading={priority ? 'eager' : 'lazy'} decoding="async"
            referrerPolicy="no-referrer" onError={() => setFailed(true)}
            className="absolute inset-0 w-full h-full object-cover" />
          {credit && (
            <span className="absolute right-1.5 bottom-1.5 px-1.5 py-0.5 rounded bg-black/55 text-white/85 text-[10px] leading-none">
              © {source}
            </span>
          )}
        </>
      ) : (
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgb(var(--brand-700))_0%,rgb(var(--brand-950))_55%,rgb(var(--gray-950))_100%)]">
          <Spade className="absolute -right-4 -bottom-6 w-32 h-32 text-white/[0.06]" strokeWidth={1.25} />
          <div className="absolute inset-0 flex flex-col items-start justify-end p-4">
            {series && <span className="text-2xl sm:text-3xl font-bold tracking-tight text-white/90">{series}</span>}
            <span className="text-[11px] font-medium text-brand-200/80">{source}</span>
          </div>
        </div>
      )}
    </div>
  )
}
