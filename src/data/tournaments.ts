// Upcoming live series within a few hours' flight of Georgia.
//
// Every entry is checked against an announcement (see `source`). Dates are real
// ISO dates: tournaments disappear from the site automatically once they end,
// so the list never shows past events. To add one, copy an entry and fill in
// the fields; leave `guarantee` out unless it was officially announced.

export type Tournament = {
  id: number
  name: string
  series: string
  location: string
  location_ka: string
  /** ISO 3166 country code, used for the flag image */
  country: string
  /** first and last day, YYYY-MM-DD */
  start: string
  end: string
  /** main event buy-in */
  buyin: string
  guarantee?: string
  website: string
  /** where the dates/buy-in were confirmed */
  source: string
  notes: string
  notes_ka: string
}

const tournaments: Tournament[] = [
  {
    id: 101,
    name: 'WPT Prime Cyprus',
    series: 'WPT',
    location: 'Chamada Prestige Hotel, North Cyprus',
    location_ka: 'Chamada Prestige Hotel, ჩრდილოეთ კვიპროსი',
    country: 'cy',
    start: '2026-10-15',
    end: '2026-10-19',
    buyin: '$1,100',
    website: 'https://www.wpt.com/',
    source: 'https://pokerfuse.com/latest-news/2026/8/major-wpt-events-coming-online-satellites/',
    notes: 'WPT Prime Championship',
    notes_ka: 'WPT Prime ჩემპიონატი',
  },
  {
    id: 102,
    name: 'PokerStars Open Aix-en-Provence',
    series: 'PokerStars',
    location: 'Aix-en-Provence, France',
    location_ka: 'ექს-ან-პროვანსი, საფრანგეთი',
    country: 'fr',
    start: '2026-11-02',
    end: '2026-11-08',
    buyin: '€1,100',
    guarantee: '€1,000,000',
    website: 'https://www.pokerstars.com/poker/live/',
    source: 'https://www.pokertube.com/?p=145317',
    notes: 'New PokerStars Open stop',
    notes_ka: 'PokerStars Open-ის ახალი ეტაპი',
  },
  {
    id: 103,
    name: 'Triton ONE Northern Cyprus',
    series: 'Triton',
    location: 'Merit Royal Diamond, Kyrenia, North Cyprus',
    location_ka: 'Merit Royal Diamond, კირენია, ჩრდილოეთ კვიპროსი',
    country: 'cy',
    start: '2026-11-05',
    end: '2026-11-15',
    buyin: '$8,000',
    website: 'https://triton-series.com/',
    source: 'https://www.pokertube.com/?p=145689',
    notes: 'Mid-stakes Triton festival, $3,000 events from day one',
    notes_ka: 'Triton-ის საშუალო ფსონების ფესტივალი, $3,000-იანი ტურნირებით',
  },
  {
    id: 104,
    name: 'Triton Super High Roller Series',
    series: 'Triton',
    location: 'Merit Royal Diamond, Kyrenia, North Cyprus',
    location_ka: 'Merit Royal Diamond, კირენია, ჩრდილოეთ კვიპროსი',
    country: 'cy',
    start: '2026-11-15',
    end: '2026-11-30',
    buyin: 'High roller',
    website: 'https://triton-series.com/',
    source: 'https://www.pokertube.com/?p=145689',
    notes: 'The biggest buy-ins in poker — great to follow live',
    notes_ka: 'პოკერის ყველაზე დიდი ბაი-ინები — საინტერესოა ლაივში საყურებლად',
  },
  {
    id: 105,
    name: 'EPT Prague',
    series: 'EPT',
    location: 'Prague, Czech Republic',
    location_ka: 'პრაღა, ჩეხეთი',
    country: 'cz',
    start: '2026-12-02',
    end: '2026-12-13',
    buyin: '€5,300',
    website: 'https://www.pokerstars.com/poker/live/european-poker-tour/',
    source: 'https://www.pokerlistings.com/news/ept-prague-returns-to-the-2026-pokerstars-calendar',
    notes: 'Main Event from Dec 7; also PokerStars Open Main Event €1,100',
    notes_ka: 'მთავარი ტურნირი 7 დეკემბრიდან; ასევე PokerStars Open Main Event €1,100',
  },
  {
    id: 107,
    name: "Merit Poker Western Series",
    series: "Merit",
    location: "Merit Crystal Cove Hotel Casino, Kyrenia, North Cyprus",
    location_ka: "Merit Crystal Cove, კირენია, ჩრდილოეთ კვიპროსი",
    country: "cy",
    start: "2027-01-11",
    end: "2027-01-22",
    buyin: "$5,500",
    guarantee: "$3,000,000",
    website: "https://meritpoker.com/event/western-series-11-22-january/",
    source: "https://meritpoker.com/event/western-series-11-22-january/",
    notes: "Main Event from Jan 17; $3,500 Merit Poker Cup ($1M GTD) and $7,500 High Roller",
    notes_ka: "მთავარი ტურნირი 17 იანვრიდან; $3,500 Merit Poker Cup ($1M GTD) და $7,500 High Roller",
  },
  {
    id: 108,
    name: "Onyx High Roller Series",
    series: "Merit",
    location: "Merit Royal Diamond, Kyrenia, North Cyprus",
    location_ka: "Merit Royal Diamond, კირენია, ჩრდილოეთ კვიპროსი",
    country: "cy",
    start: "2027-01-23",
    end: "2027-01-31",
    buyin: "$30,500",
    website: "https://www.pokertube.com/?p=148594",
    source: "https://www.pokertube.com/?p=148594",
    notes: "High rollers only: six hold'em events, $12M in guarantees",
    notes_ka: "მხოლოდ ჰაი-როლერები: ექვსი ჰოლდემის ტურნირი, $12M გარანტია",
  },
  {
    id: 109,
    name: "PLO Grand Slam Batumi — Diamond Poker Series",
    series: "Local",
    location: "Eclipse Casino, Batumi, Georgia",
    location_ka: "Eclipse Casino, ბათუმი",
    country: "ge",
    start: "2027-01-28",
    end: "2027-02-07",
    buyin: "$1,100",
    guarantee: "$200,000",
    website: "https://diamondpokerseries.com/",
    source: "https://www.pokernews.com/news/2026/12/diamond-poker-series-plo-grand-slam-batumi-2027-52979.htm",
    notes: "Pot-Limit Omaha festival, $1.5M+ guaranteed across the series; Diamond 200K opener",
    notes_ka: "ომაჰას (PLO) ფესტივალი, სერიაში $1.5M+ გარანტია; გახსნა — Diamond 200K",
  },
  {
    id: 110,
    name: "EPT Paris",
    series: "EPT",
    location: "Le Palais des Congrès, Paris, France",
    location_ka: "Le Palais des Congrès, პარიზი, საფრანგეთი",
    country: "fr",
    start: "2027-02-09",
    end: "2027-02-20",
    buyin: "€5,000",
    website: "https://www.pokerstarslive.com/ept/",
    source: "https://www.pokernews.com/news/2026/11/pokerstars-reveals-2027-ept-schedule-buy-in-changes-52777.htm",
    notes: "First EPT of 2027; PokerStars Open main event €1,250",
    notes_ka: "2027 წლის პირველი EPT; PokerStars Open-ის მთავარი — €1,250",
  },
].sort((a, b) => a.start.localeCompare(b.start))

export default tournaments

/** Today's date in Tbilisi as YYYY-MM-DD. */
function todayInTbilisi(now: Date): string {
  const tbilisi = new Date(now.getTime() + now.getTimezoneOffset() * 60000 + 4 * 3600000)
  const m = String(tbilisi.getMonth() + 1).padStart(2, '0')
  const d = String(tbilisi.getDate()).padStart(2, '0')
  return `${tbilisi.getFullYear()}-${m}-${d}`
}

/** Tournaments that haven't finished yet, soonest first. */
export function upcomingTournaments(now: Date = new Date()): Tournament[] {
  const today = todayInTbilisi(now)
  return tournaments.filter(t => t.end >= today)
}

const MONTHS: Record<'ka' | 'en', string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ka: ['იან', 'თებ', 'მარ', 'აპრ', 'მაი', 'ივნ', 'ივლ', 'აგვ', 'სექ', 'ოქტ', 'ნოე', 'დეკ'],
}

/** "15–19 Oct 2026", "28 Oct – 3 Nov 2026", "28 დეკ 2026 – 3 იან 2027" */
export function formatDates(t: Tournament, lang: 'ka' | 'en'): string {
  const [sy, sm, sd] = t.start.split('-').map(Number)
  const [ey, em, ed] = t.end.split('-').map(Number)
  const mon = MONTHS[lang]
  if (sy !== ey) return `${sd} ${mon[sm - 1]} ${sy} – ${ed} ${mon[em - 1]} ${ey}`
  if (sm !== em) return `${sd} ${mon[sm - 1]} – ${ed} ${mon[em - 1]} ${ey}`
  return sd === ed ? `${sd} ${mon[sm - 1]} ${sy}` : `${sd}–${ed} ${mon[sm - 1]} ${sy}`
}

/** Localized free-text field. */
export function trField(t: Tournament, field: 'location' | 'dates' | 'notes', lang: 'ka' | 'en'): string {
  if (field === 'dates') return formatDates(t, lang)
  if (lang === 'ka') return field === 'location' ? t.location_ka : t.notes_ka
  return t[field]
}

export function flagUrl(t: Tournament): string {
  return `https://flagcdn.com/w20/${t.country}.png`
}

/** Badge colours per series (tournament lists on home, category and tournaments pages). */
export function seriesColor(series: string) {
  const map: Record<string, string> = {
    EPT: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400',
    WPT: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400',
    'WSOP Europe': 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400',
    'WSOP Circuit': 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400',
    RPT: 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400',
    Merit: 'bg-cyan-100 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-400',
    APT: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400',
    Local: 'bg-brand-100 dark:bg-brand-900/30 text-brand-700 dark:text-brand-400',
    PokerStars: 'bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-400',
    Triton: 'bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-400',
  }
  return map[series] ?? 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
}
