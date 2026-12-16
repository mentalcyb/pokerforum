type TimeWords = { min: string; hr: string; day: string; ago: string }

/** "5 წთ წინ" / "3 hr ago" — relative time used across the forum lists. */
export function timeAgo(dateStr: string, t: TimeWords, now: number = Date.now()): string {
  // a device clock a little behind the server would otherwise show "-1 min ago"
  const mins = Math.max(0, Math.floor((now - new Date(dateStr).getTime()) / 60000))
  if (mins < 60) return `${mins} ${t.min} ${t.ago}`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs} ${t.hr} ${t.ago}`
  return `${Math.floor(hrs / 24)} ${t.day} ${t.ago}`
}
