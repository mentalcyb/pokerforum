import type { Metadata } from 'next'
import localFont from 'next/font/local'
import './globals.css'
import { AppProvider } from '@/contexts/AppContext'
import { PresenceProvider } from '@/contexts/PresenceContext'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import InstallApp from '@/components/InstallApp'
import OwnerReturnBar from '@/components/OwnerReturnBar'
import ConciergeWidget from '@/components/ConciergeWidget'
import { Snowfall } from '@/components/Holiday'

// Noto Sans Georgian, variable weight, shipped from npm (@fontsource-variable) and served by
// Next from our own domain: no request to Google, no build-time download, no layout shift.
// Latin and Georgian are separate files, so a page only downloads the script it shows.
const fontLatin = localFont({
  src: '../../node_modules/@fontsource-variable/noto-sans-georgian/files/noto-sans-georgian-latin-wght-normal.woff2',
  weight: '100 900',
  display: 'swap',
  variable: '--font-latin',
})
const fontGeorgian = localFont({
  src: '../../node_modules/@fontsource-variable/noto-sans-georgian/files/noto-sans-georgian-georgian-wght-normal.woff2',
  weight: '100 900',
  display: 'swap',
  variable: '--font-georgian',
})

// Runs before the first paint: picks the saved theme, else the device's setting, so the
// page never flashes light before turning dark.
const THEME_SCRIPT = `try{var d=localStorage.getItem('dark');if(d==='true'||(d===null&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`

export const metadata: Metadata = {
  // makes relative canonical/OG URLs absolute
  metadataBase: new URL('https://pokerforum.ge'),
  title: 'პოკერის ფორუმი - ქართული პოკერის საზოგადოება | pokerforum.ge',
  description: 'ქართული პოკერის ფორუმი - განიხილე სტრატეგია, ტურნირები და სიახლეები. საქართველოს უმსხვილესი პოკერის საზოგადოება.',
  keywords: 'პოკერის ფორუმი, ქართული პოკერი, poker forum georgia, პოკერი საქართველო',
  icons: {
    icon: '/favicon.svg',
    shortcut: '/favicon.svg',
    apple: '/icons/apple-touch-icon.png',
  },
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'PokerForum', statusBarStyle: 'black-translucent' },
  verification: {
    google: 'f8HPZ7bi689zW3MS7Oqc3Y3LLp0bFlsCHBFCLrh39EI',
  },
  openGraph: {
    title: 'პოკერის ფორუმი | pokerforum.ge',
    description: 'ქართული პოკერის მთავარი ფორუმი',
    url: 'https://pokerforum.ge',
    locale: 'ka_GE',
    type: 'website',
  },
  // The site has its own dark mode: ask Dark Reader-style extensions not to recolor it
  // (they turned the poker table black and the cards dark).
  other: {
    'darkreader-lock': '',
  },
}

// Tells browsers (e.g. Chrome's "auto dark mode for web contents") that the site
// supports both light and dark itself, so they don't force-invert its colors.
export const viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0b0f14' },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ka" className={`${fontLatin.variable} ${fontGeorgian.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex flex-col min-h-screen font-sans">
        <AppProvider>
        <PresenceProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <InstallApp />
          <OwnerReturnBar />
          <ConciergeWidget />
          <Snowfall />
        </PresenceProvider>
        </AppProvider>
      </body>
    </html>
  )
}
