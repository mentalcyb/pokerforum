'use client'
import Link from 'next/link'
import { useApp } from '@/contexts/AppContext'

export default function NotFound() {
  const { lang } = useApp()
  const ka = lang !== 'en'
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center">
      <div className="text-6xl font-bold tracking-tight text-gray-300 dark:text-gray-700">4♠4</div>
      <h1 className="mt-4 text-xl font-semibold text-gray-900 dark:text-white">
        {ka ? 'ეს გვერდი ვერ მოიძებნა' : 'Page not found'}
      </h1>
      <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
        {ka ? 'შესაძლოა თემა წაიშალა ან ბმული არასწორია.' : 'The topic may have been deleted, or the link is wrong.'}
      </p>
      <Link href="/" className="inline-block mt-6 px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700">
        {ka ? 'მთავარ გვერდზე დაბრუნება' : 'Back to the home page'}
      </Link>
    </div>
  )
}
