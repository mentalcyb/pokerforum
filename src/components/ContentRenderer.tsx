'use client'
import React, { useEffect, useState } from 'react'
import { useApp } from '@/contexts/AppContext'

// ── YouTube ──────────────────────────────────────────────────────────────────
function extractYouTubeId(url: string): string | null {
  try {
    const p = new URL(url)
    if (p.hostname === 'youtu.be') return p.pathname.slice(1).split('/')[0] || null
    if (p.hostname.endsWith('youtube.com')) {
      if (p.pathname === '/watch') return p.searchParams.get('v')
      const m = p.pathname.match(/^\/(embed|shorts|v)\/([^/?]+)/)
      if (m) return m[2]
    }
  } catch { /* not a URL */ }
  return null
}

// ── Image detection ───────────────────────────────────────────────────────────
const IMAGE_EXT = /\.(jpe?g|png|gif|webp|svg|avif|bmp)(\?.*)?$/i

function isImageUrl(url: string): boolean {
  try {
    const p = new URL(url)
    // Extension-based
    if (IMAGE_EXT.test(p.pathname)) return true
    // Supabase storage public URLs
    if (p.pathname.includes('/storage/v1/object/public/')) return true
  } catch { /* not a URL */ }
  return false
}

// ── Segment parser ────────────────────────────────────────────────────────────
const URL_REGEX = /https?:\/\/[^\s<>"]+/g

type Segment =
  | { type: 'text';    value: string }
  | { type: 'youtube'; value: string; videoId: string }
  | { type: 'image';   value: string }
  | { type: 'link';    value: string }

function parseContent(text: string): Segment[] {
  const segments: Segment[] = []
  let lastIndex = 0
  const re = new RegExp(URL_REGEX.source, 'g')
  let match: RegExpExecArray | null

  while ((match = re.exec(text)) !== null) {
    let url = match[0]
    const start = match.index
    // uploaded photo links end in their extension: anything glued on after it
    // (e.g. ":/" typed right after the link) is text, not part of the address
    const glued = url.match(/^(https?:\/\/[^\s]*\/storage\/v1\/object\/public\/[^\s]*?\.(?:jpe?g|png|gif|webp|avif|bmp|heic))(.+)$/i)
    if (glued) {
      url = glued[1]
      re.lastIndex = start + url.length
    }

    if (start > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, start) })
    }

    const videoId = extractYouTubeId(url)
    if (videoId) {
      segments.push({ type: 'youtube', value: url, videoId })
    } else if (isImageUrl(url)) {
      segments.push({ type: 'image', value: url })
    } else {
      segments.push({ type: 'link', value: url })
    }

    lastIndex = re.lastIndex
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) })
  }

  return segments
}

// ── Image with a visible fallback (instead of an empty gap) ──────────────────
function ImageSegment({ url }: { url: string }) {
  const { t } = useApp()
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(false)
  if (failed) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 my-2 px-3 py-1.5 text-xs rounded-lg border border-gray-200 dark:border-gray-700 text-brand-600 hover:underline">
        🖼️ {t.imageLoadFailed}
      </a>
    )
  }
  return (
    <div className="my-3">
      <button type="button" onClick={() => setOpen(true)} title={t.imageZoomHint}
        className="group relative block max-w-full cursor-zoom-in">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt="user uploaded image"
          loading="lazy"
          className="max-w-full rounded-lg border border-gray-200 dark:border-gray-700"
          style={{ maxHeight: '480px', objectFit: 'contain' }}
          onError={() => setFailed(true)}
        />
        <span className="absolute bottom-2 right-2 px-2 py-1 rounded-md bg-black/60 text-white text-xs opacity-80 group-hover:opacity-100">🔍</span>
      </button>
      {open && <Lightbox url={url} onClose={() => setOpen(false)} />}
    </div>
  )
}

// ── Full-screen viewer: tap the photo to see it at full size, tap outside / ✕ / Esc to close ──
function Lightbox({ url, onClose }: { url: string; onClose: () => void }) {
  const { t } = useApp()
  const [zoomed, setZoomed] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[100] bg-black/90" onClick={onClose} role="dialog" aria-modal="true">
      <div className={`w-full h-full ${zoomed ? 'overflow-auto' : 'flex items-center justify-center p-3'}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt=""
          onClick={e => { e.stopPropagation(); setZoomed(z => !z) }}
          className={zoomed ? 'max-w-none cursor-zoom-out' : 'max-w-full max-h-full object-contain cursor-zoom-in rounded-md'}
        />
      </div>
      <div className="fixed top-3 right-3 flex gap-2" onClick={e => e.stopPropagation()}>
        <a href={url} target="_blank" rel="noopener noreferrer" title={t.imageOpenOriginal}
          className="w-10 h-10 flex items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white text-lg">↗</a>
        <button type="button" onClick={onClose} aria-label="Close"
          className="w-10 h-10 flex items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white text-xl">✕</button>
      </div>
    </div>
  )
}

// ── Component ─────────────────────────────────────────────────────────────────
interface Props { content: string; className?: string }

export default function ContentRenderer({ content, className = '' }: Props) {
  return (
    <div className={className}>
      {parseContent(content).map((seg, i) => {
        if (seg.type === 'youtube') {
          return (
            <div key={i} className="my-3">
              <div className="relative w-full rounded-lg overflow-hidden" style={{ paddingBottom: '56.25%' }}>
                <iframe
                  src={`https://www.youtube.com/embed/${seg.videoId}`}
                  title="YouTube video"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="absolute inset-0 w-full h-full"
                />
              </div>
            </div>
          )
        }

        if (seg.type === 'image') {
          return <ImageSegment key={i} url={seg.value} />
        }

        if (seg.type === 'link') {
          return (
            <a key={i} href={seg.value} target="_blank" rel="noopener noreferrer"
              className="text-brand-600 hover:underline break-all">
              {seg.value}
            </a>
          )
        }

        return <span key={i} className="whitespace-pre-wrap">{seg.value}</span>
      })}
    </div>
  )
}
