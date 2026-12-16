import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getCategoryPage } from '@/lib/forumData'
import CategoryView from './CategoryView'

export const revalidate = 60

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const data = await getCategoryPage(params.id)
  if (!data) return { title: 'pokerforum.ge' }
  const { category } = data
  const description = (category.description || `${category.name} — pokerforum.ge`).slice(0, 160)
  return {
    title: `${category.name} — პოკერის ფორუმი | pokerforum.ge`,
    description,
    alternates: { canonical: `/category/${category.id}` },
    openGraph: {
      title: `${category.name} | pokerforum.ge`,
      description,
      url: `https://pokerforum.ge/category/${category.id}`,
      type: 'website',
      locale: 'ka_GE',
      siteName: 'pokerforum.ge',
    },
  }
}

export default async function CategoryPage({ params }: { params: { id: string } }) {
  const data = await getCategoryPage(params.id)
  if (data === null) notFound()
  return <CategoryView initial={data} />
}
