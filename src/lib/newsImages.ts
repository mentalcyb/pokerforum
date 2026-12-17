// Finding a news story's photo: in an RSS item or in the article page's meta tags.
// Pure functions (no network), unit-tested in src/lib/__tests__/newsImages.test.ts.

function decode(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
}

/** A usable absolute https image address, or null. */
export function cleanImage(raw: string | undefined | null, base?: string): string | null {
  if (!raw) return null
  try {
    const u = new URL(decode(raw).trim(), base)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
    u.protocol = 'https:'
    // tracking pixels, logos and placeholders make poor news photos
    if (/(pixel|logo|favicon|placeholder|gravatar|1x1)/i.test(u.pathname)) return null
    return u.toString().slice(0, 1000)
  } catch {
    return null
  }
}

/** Picture of an RSS item: media:content / media:thumbnail / image enclosure / first <img>. */
export function rssImage(raw: string): string | null {
  const attr = (re: RegExp) => raw.match(re)?.[1]
  return cleanImage(
    attr(/<media:content[^>]*\surl=["']([^"']+)["'][^>]*(?:medium=["']image["']|type=["']image)/i) ||
    attr(/<media:content[^>]*\surl=["']([^"']+\.(?:jpe?g|png|webp)(?:\?[^"']*)?)["']/i) ||
    attr(/<media:thumbnail[^>]*\surl=["']([^"']+)["']/i) ||
    attr(/<enclosure[^>]*\surl=["']([^"']+)["'][^>]*type=["']image\//i) ||
    attr(/<img[^>]*\ssrc=["']([^"']+)["']/i) ||
    decode(raw).match(/<img[^>]*\ssrc=["']([^"']+)["']/i)?.[1],
  )
}

/** og:image / twitter:image of an article page. */
export function pageImage(html: string, url: string): string | null {
  const meta = (key: string) =>
    html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`, 'i'))?.[1] ||
    html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`, 'i'))?.[1]
  return cleanImage(meta('og:image:secure_url') || meta('og:image') || meta('twitter:image') || meta('twitter:image:src'), url)
}

