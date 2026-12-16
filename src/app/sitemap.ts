import { MetadataRoute } from 'next'
import { createAdminClient } from '@/lib/supabase-admin'
import { getSitemapCategories, getSitemapPosts } from '@/lib/forumData'

// refresh the list of news and forum pages hourly
export const revalidate = 3600

async function newsEntries(base: string): Promise<MetadataRoute.Sitemap> {
  try {
    const { data } = await createAdminClient()
      .from('news_items').select('id, published_at').eq('hidden', false)
      .order('published_at', { ascending: false }).limit(500)
    return (data ?? []).map((n: { id: number; published_at: string }) => ({
      url: `${base}/news/${n.id}`,
      lastModified: new Date(n.published_at),
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    }))
  } catch {
    return []
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = 'https://pokerforum.ge'
  const now = new Date()

  return [
    {
      url: base,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${base}/en`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${base}/en/play-poker-with-friends`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${base}/news`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${base}/streams`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.8,
    },
    {
      url: `${base}/rankings`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${base}/tournaments`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${base}/hand-analyzer`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${base}/odds-calculator`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${base}/home-games`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${base}/auth`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    // forum: every category and topic (newest activity first)
    ...(await getSitemapCategories()).map(c => ({
      url: `${base}/category/${c.id}`, lastModified: now, changeFrequency: 'daily' as const, priority: 0.8,
    })),
    ...(await getSitemapPosts()).map(p => ({
      url: `${base}/post/${p.id}`, lastModified: new Date(p.at), changeFrequency: 'weekly' as const, priority: 0.7,
    })),
    ...(await newsEntries(base)),
  ]
}
