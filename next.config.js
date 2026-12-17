/** @type {import('next').NextConfig} */

// Content-Security-Policy: what the browser may load on pokerforum.ge.
// 'unsafe-inline' for scripts is required by Next's inline bootstrap scripts (no nonce setup);
// everything else is restricted to what the site actually uses.
// exactly our Supabase project (https + its realtime websocket), not every Supabase site
function supabaseOrigins() {
  try {
    const u = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || '')
    return `${u.origin} ${u.protocol === 'https:' ? 'wss' : 'ws'}://${u.host}`
  } catch {
    return 'https://*.supabase.co wss://*.supabase.co'
  }
}

const csp = [
  "default-src 'self'",
  // Cloudflare Web Analytics beacon, if it is switched on in Cloudflare
  "script-src 'self' 'unsafe-inline' https://vercel.live https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline'",
  // forum posts may embed images from any https site; stream thumbnails, flags, uploads
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  // Supabase API + realtime; Vercel preview toolbar
  `connect-src 'self' ${supabaseOrigins()} https://vercel.live wss://ws-us3.pusher.com https://cloudflareinsights.com`,
  // YouTube and Twitch players inside posts and on /streams
  "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://player.twitch.tv https://vercel.live",
  "media-src 'self' https:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  'upgrade-insecure-requests',
].join('; ')

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
]

const nextConfig = {
  reactStrictMode: true,
  // don't advertise the framework in every response
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
}

module.exports = nextConfig
