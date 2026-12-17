// Daily poker news: fetch RSS from a few trusted sites, summarize new stories in
// Georgian (and English) with an AI model, store them in news_items.
// Server-only (uses the service-role key and the OpenRouter key).
import { createAdminClient } from '@/lib/supabase-admin'
import { pageImage, rssImage } from '@/lib/newsImages'

export type NewsItem = {
  id: number
  source: string
  source_url: string
  title_en: string
  title_ka: string
  summary_ka: string
  summary_en: string
  published_at: string
  /** full Georgian article written by us (null until generated) */
  body_ka?: string | null
  /** the source's own preview photo (shown from the source, credited); '' = none, null = not checked */
  image_url?: string | null
}

/** Feeds verified to be valid RSS with fresh poker news. */
export const NEWS_SOURCES = [
  { name: 'PokerNews', url: 'https://www.pokernews.com/rss.php' },
  { name: 'Pokerology', url: 'https://www.pokerology.com/feed/' },
  { name: 'PokerTube', url: 'https://www.pokertube.com/feed/' },
] as const

// some news sites only serve their pages to a normal browser
const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
}

const MAX_NEW_PER_RUN = 8
const MAX_AGE_HOURS = 72
// Good Georgian at low cost; override with the NEWS_MODEL env variable if needed.
const DEFAULT_MODEL = 'google/gemini-2.5-flash'

type FeedItem = { source: string; title: string; link: string; description: string; published: Date; image: string | null }

// ── RSS parsing (small and dependency-free; feeds are plain RSS 2.0) ─────────

function decodeEntities(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;|&#039;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
}

function stripHtml(s: string): string {
  return decodeEntities(s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

function tag(xml: string, name: string): string {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'))
  return m ? m[1] : ''
}

export function parseRss(xml: string, source: string): FeedItem[] {
  const items: FeedItem[] = []
  for (const m of Array.from(xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi))) {
    const raw = m[0]
    const title = stripHtml(tag(raw, 'title'))
    const link = decodeEntities(tag(raw, 'link')).trim()
    const published = new Date(decodeEntities(tag(raw, 'pubDate')).trim())
    const description = stripHtml(tag(raw, 'description') || tag(raw, 'content:encoded')).slice(0, 700)
    if (!title || !/^https?:\/\//.test(link) || isNaN(published.getTime())) continue
    items.push({ source, title, link, description, published, image: rssImage(raw) })
  }
  return items
}

/** Last result per feed ('ok 25', 'HTTP 403', 'timeout'…), reported to the admin after a refresh. */
export const feedStatus: Record<string, string> = {}

async function fetchFeed(src: { name: string; url: string }): Promise<FeedItem[]> {
  try {
    // a normal browser's headers: several poker sites' bot protection turns away anything else
    const res = await fetch(src.url, {
      headers: { ...BROWSER_HEADERS, Accept: 'application/rss+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.5' },
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const items = parseRss(await res.text(), src.name)
    feedStatus[src.name] = items.length ? `ok ${items.length}` : 'empty'
    return items
  } catch (e) {
    feedStatus[src.name] = e instanceof Error ? (e.name === 'TimeoutError' ? 'timeout' : e.message) : 'error'
    console.warn(`[news] feed ${src.name} failed:`, e)
    return []
  }
}

// ── AI summaries ───────────────────────────────────────────────────────────

type Summary = { i: number; relevant: boolean; duplicate_of: number | null; title_ka: string; summary_ka: string; summary_en: string }

const SYSTEM_PROMPT = `You write short poker news for pokerforum.ge, a Georgian poker community.
For each story you receive (headline + teaser), write:
- "title_ka": a natural Georgian headline (not a word-for-word translation), max ~90 characters
- "summary_ka": 2–3 sentences in fluent, correct Georgian, based ONLY on the given text. Never invent facts, numbers or quotes.
- "summary_en": the same summary in English, 1–2 sentences
- "relevant": false if the story is not about poker (e.g. other sports, general gambling regulation unrelated to poker) or is pure advertising
- "duplicate_of": the index of an earlier story in this batch about the same event, otherwise null

Georgian style rules:
- Keep player names, tournament names and brands in Latin script exactly as given (e.g. "Adrian Mateos", "WSOP", "EPT Prague").
- Keep money amounts and currencies as given (e.g. $229,500, €5,300).
- Poker terms: buy-in = ბაი-ინი; main event = მთავარი ტურნირი; final table = ფინალური მაგიდა; prize pool = საპრიზო ფონდი;
  guarantee = გარანტია; field / entries = მონაწილეები; chip leader = ჩიპ-ლიდერი; high roller = ჰაი-როლერი;
  bracelet = სამაჯური; heads-up = ჰედზ-აპი; series/festival = სერია/ფესტივალი; online = ონლაინ; live = ცოცხალი (ლაივ).
- Neutral, news style. No emojis, no hype.

Reply with ONLY a JSON array, one object per story, each with the keys: i, relevant, duplicate_of, title_ka, summary_ka, summary_en.`

/** One chat completion on OpenRouter; returns the reply text. */
async function chat(system: string, user: string, timeoutMs: number): Promise<string> {
  // trim: a key pasted with stray spaces/newlines would otherwise be rejected
  const key = process.env.OPENROUTER_API_KEY?.trim()
  if (!key) throw new Error('OPENROUTER_API_KEY is not set')
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://pokerforum.ge',
      'X-Title': 'pokerforum.ge news',
    },
    body: JSON.stringify({
      model: process.env.NEWS_MODEL || DEFAULT_MODEL,
      temperature: 0.3,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`OpenRouter ${res.status}: ${text.slice(0, 300)}`)
  return JSON.parse(text).choices?.[0]?.message?.content ?? ''
}

async function summarize(items: FeedItem[]): Promise<Summary[]> {
  const list = items.map((it, i) => `[${i}] ${it.title}\n${it.description}`).join('\n\n')
  const content = await chat(SYSTEM_PROMPT, list, 45000)
  const json = content.match(/\[[\s\S]*\]/)
  if (!json) throw new Error('AI reply had no JSON array')
  const parsed = JSON.parse(json[0]) as Summary[]
  return parsed.filter(s =>
    typeof s.i === 'number' && s.i >= 0 && s.i < items.length &&
    typeof s.title_ka === 'string' && s.title_ka.trim() &&
    typeof s.summary_ka === 'string' && s.summary_ka.trim(),
  )
}

// ── full articles ──────────────────────────────────────────────────────────

const PAGE_HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; pokerforum.ge news bot; +https://pokerforum.ge/news)' }

/** An article page: its main text (paragraphs, no menus/scripts) and its preview photo. */
async function fetchArticle(url: string): Promise<{ text: string; image: string | null }> {
  try {
    const res = await fetch(url, { headers: PAGE_HEADERS, cache: 'no-store', signal: AbortSignal.timeout(10000) })
    if (!res.ok) return { text: '', image: null }
    const full = await res.text()
    const image = pageImage(full.slice(0, 200_000), url)
    const html = full.replace(/<(script|style|noscript|nav|header|footer|aside|form|figure)[\s\S]*?<\/\1>/gi, ' ')
    const paragraphs = Array.from(html.matchAll(/<p[\s>][\s\S]*?<\/p>/gi))
      .map(m => stripHtml(m[0]))
      .filter(p => p.length > 40 && !/cookie|subscribe|newsletter|all rights reserved|18\+|gamble responsibly/i.test(p))
    return { text: paragraphs.join('\n').slice(0, 9000), image }
  } catch {
    return { text: '', image: null }
  }
}

const ARTICLE_PROMPT = `You are a news writer for pokerforum.ge, a Georgian poker community.
Using the facts in the source material, write an ORIGINAL news article in fluent, correct Georgian.

Rules:
- Write it in your own words and structure. Do NOT translate the source sentence by sentence and do not copy its wording.
- Use only facts present in the source (names, results, amounts, dates, places). Never invent facts, numbers or quotes.
  If the source text is short, write a shorter article (2 paragraphs) rather than padding it.
- No quotations longer than one short sentence; prefer reported speech.
- 3–6 short paragraphs: start with the key news, then the details, then context (e.g. what it means for the event or the player).
- Keep player names, tournament names and brands in Latin script exactly as given. Keep money amounts and currencies as given.
- Poker terms: buy-in = ბაი-ინი; main event = მთავარი ტურნირი; final table = ფინალური მაგიდა; prize pool = საპრიზო ფონდი;
  guarantee = გარანტია; entries = მონაწილეები; chip leader = ჩიპ-ლიდერი; high roller = ჰაი-როლერი; bracelet = სამაჯური;
  heads-up = ჰედზ-აპი; series/festival = სერია/ფესტივალი; online = ონლაინ.
- Neutral news style, no emojis, no headings, no markdown, no mention of the source website or of AI.

Reply with ONLY the article text, paragraphs separated by a blank line.`

async function writeArticle(item: NewsItem): Promise<{ body: string; image: string | null }> {
  const { text: source, image } = await fetchArticle(item.source_url)
  const input = [
    `Headline: ${item.title_en}`,
    `Short summary: ${item.summary_en}`,
    source ? `Source article text:\n${source}` : 'Source article text: (not available — use only the headline and summary)',
  ].join('\n\n')
  const text = (await chat(ARTICLE_PROMPT, input, 50000)).trim()
  // drop accidental markdown and keep it reasonably sized
  const body = text.replace(/^#+\s.*$/gm, '').replace(/\*\*/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 6000)
  return { body, image }
}

/**
 * Make sure a news item has its full Georgian article; writes and saves it if missing.
 * Returns the article text, or null if it couldn't be written (the page then shows the summary).
 */
export async function ensureArticle(item: NewsItem): Promise<string | null> {
  if (item.body_ka) return item.body_ka
  try {
    const { body, image } = await writeArticle(item)
    if (body.length < 80) return null
    const update: Record<string, string> = { body_ka: body }
    if (!item.image_url && image) update.image_url = image
    let { error } = await createAdminClient().from('news_items').update(update).eq('id', item.id)
    // before supabase/news_images.sql: save the article without the photo
    if (error && update.image_url) ({ error } = await createAdminClient().from('news_items').update({ body_ka: body }).eq('id', item.id))
    if (error) console.warn('[news] could not save article:', error.message)
    return body
  } catch (e) {
    console.warn('[news] article failed:', e)
    return null
  }
}

/**
 * Write missing articles for the newest stories, in parallel, within a time budget.
 * Stories still without an article are picked up by the next run (or written on first visit).
 */
export async function backfillArticles(limit = 12, budgetMs = 25000): Promise<number> {
  const { data, error } = await createAdminClient()
    .from('news_items')
    .select('*')
    .eq('hidden', false).is('body_ka', null)
    .order('published_at', { ascending: false }).limit(limit)
  if (error || !data?.length) return 0
  let done = 0
  const writing = Promise.all((data as NewsItem[]).map(async it => { if (await ensureArticle(it)) done++ }))
  await Promise.race([writing, new Promise(r => setTimeout(r, budgetMs))])
  return done
}

export type PhotoRun = { checked: number; found: number; none: number; blocked: number; statuses: Record<string, number> }

/**
 * Find photos for stories that don't have one yet.
 * 1) the sources' current RSS feeds (most news sites put the photo there, and feeds are rarely
 *    blocked), matched by the story's link; 2) otherwise the article page's og:image.
 * '' is stored only when the page really loaded and has no picture; a blocked or failed page
 * (403, 429, 5xx, timeout) stays NULL and is tried again on the next run.
 */
export async function backfillImages(limit = 30, budgetMs = 12000): Promise<PhotoRun> {
  const run: PhotoRun = { checked: 0, found: 0, none: 0, blocked: 0, statuses: {} }
  const admin = createAdminClient()
  const { data, error } = await admin.from('news_items').select('id, source_url')
    .or('image_url.is.null,image_url.eq.').eq('hidden', false)
    .order('published_at', { ascending: false }).limit(limit)
  if (error || !data?.length) return run // column missing (news_images.sql not run) or nothing to do

  const fromFeeds = new Map<string, string>()
  for (const it of (await Promise.all(NEWS_SOURCES.map(fetchFeed))).flat()) if (it.image) fromFeeds.set(it.link, it.image)

  const work = Promise.all(data.map(async (row: { id: number; source_url: string }) => {
    run.checked++
    let image = fromFeeds.get(row.source_url) ?? null
    if (!image) {
      try {
        const res = await fetch(row.source_url, { headers: BROWSER_HEADERS, cache: 'no-store', redirect: 'follow', signal: AbortSignal.timeout(8000) })
        run.statuses[res.status] = (run.statuses[res.status] ?? 0) + 1
        if (!res.ok) { run.blocked++; return } // try again next run
        image = pageImage((await res.text()).slice(0, 300_000), res.url || row.source_url)
      } catch {
        run.statuses.timeout = (run.statuses.timeout ?? 0) + 1
        run.blocked++
        return
      }
    }
    await admin.from('news_items').update({ image_url: image ?? '' }).eq('id', row.id)
    if (image) run.found++; else run.none++
  }))
  await Promise.race([work, new Promise(r => setTimeout(r, budgetMs))])
  return run
}

// ── one run ────────────────────────────────────────────────────────────────

export type NewsRunResult = { fetched: number; candidates: number; added: number; skipped: number; error?: string; feeds?: Record<string, string> }

export async function updateNews(now = new Date()): Promise<NewsRunResult> {
  const admin = createAdminClient()
  const all = (await Promise.all(NEWS_SOURCES.map(fetchFeed))).flat()
  const cutoff = now.getTime() - MAX_AGE_HOURS * 3600_000
  const fresh = all.filter(it => it.published.getTime() >= cutoff && it.published.getTime() <= now.getTime() + 3600_000)

  // skip stories we already have
  const links = Array.from(new Set(fresh.map(it => it.link)))
  const { data: existing, error: exErr } = await admin.from('news_items').select('source_url').in('source_url', links.length ? links : ['-'])
  if (exErr) return { feeds: { ...feedStatus }, fetched: all.length, candidates: 0, added: 0, skipped: 0, error: exErr.message }
  const known = new Set((existing ?? []).map((r: { source_url: string }) => r.source_url))
  const candidates = fresh
    .filter((it, i, arr) => !known.has(it.link) && arr.findIndex(x => x.link === it.link) === i)
    .sort((a, b) => b.published.getTime() - a.published.getTime())
    .slice(0, MAX_NEW_PER_RUN)
    .reverse() // oldest first, so duplicate_of points to the earlier story

  if (candidates.length === 0) return { feeds: { ...feedStatus }, fetched: all.length, candidates: 0, added: 0, skipped: 0 }

  let summaries: Summary[]
  try {
    summaries = await summarize(candidates)
  } catch (e) {
    return { feeds: { ...feedStatus }, fetched: all.length, candidates: candidates.length, added: 0, skipped: 0, error: String(e) }
  }

  const rows = summaries
    .filter(s => s.relevant !== false && (s.duplicate_of === null || s.duplicate_of === undefined))
    .map(s => {
      const it = candidates[s.i]
      return {
        source: it.source,
        source_url: it.link,
        title_en: it.title.slice(0, 300),
        title_ka: s.title_ka.trim().slice(0, 300),
        summary_ka: s.summary_ka.trim().slice(0, 1200),
        summary_en: (s.summary_en || it.description).trim().slice(0, 800),
        published_at: it.published.toISOString(),
        ...(it.image ? { image_url: it.image } : {}),
      }
    })

  if (rows.length) {
    let { data: inserted, error } = await admin
      .from('news_items')
      .upsert(rows, { onConflict: 'source_url', ignoreDuplicates: true })
      .select('*')
    if (error && rows.some(r => 'image_url' in r)) {
      // before supabase/news_images.sql: store the stories without photos
      const plain = rows.map(({ image_url: _drop, ...r }: Record<string, unknown>) => r)
      ;({ data: inserted, error } = await admin.from('news_items')
        .upsert(plain, { onConflict: 'source_url', ignoreDuplicates: true }).select('*'))
    }
    if (error) return { feeds: { ...feedStatus }, fetched: all.length, candidates: candidates.length, added: 0, skipped: 0, error: error.message }
    // Write the full articles in parallel, but don't hold the run longer than ~30s;
    // any that aren't ready are written when someone first opens them.
    const writing = Promise.all(((inserted ?? []) as NewsItem[]).map(it => ensureArticle(it)))
    await Promise.race([writing, new Promise(r => setTimeout(r, 30000))])
  }
  return { feeds: { ...feedStatus }, fetched: all.length, candidates: candidates.length, added: rows.length, skipped: candidates.length - rows.length }
}
