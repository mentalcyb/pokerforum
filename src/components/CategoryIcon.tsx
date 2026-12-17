import { BookOpen, Brain, Coins, Dices, Spade, Trophy, type LucideIcon } from 'lucide-react'

// category.icon in the database → icon (was emoji; stays a key so the admin can pick one)
const ICONS: Record<string, LucideIcon> = {
  spade: Spade, trophy: Trophy, money: Coins, dice: Dices, book: BookOpen, brain: Brain,
}

export default function CategoryIcon({ name, className = 'w-5 h-5' }: { name?: string | null; className?: string }) {
  const Icon = (name && ICONS[name]) || Spade
  return <Icon className={className} strokeWidth={1.75} aria-hidden="true" />
}
