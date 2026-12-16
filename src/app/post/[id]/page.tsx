import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPostPage, plainExcerpt } from '@/lib/forumData'
import PostView from './PostView'

// a topic is rendered on the server and cached for a minute; new replies appear live in the browser
export const revalidate = 60

const SITE = 'https://pokerforum.ge'

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const data = await getPostPage(params.id)
  if (!data) return { title: 'pokerforum.ge' }
  const { post } = data
  const description = plainExcerpt(post.content) || post.title
  return {
    title: `${post.title} | pokerforum.ge`,
    description,
    alternates: { canonical: `/post/${post.id}` },
    openGraph: {
      title: post.title,
      description,
      url: `${SITE}/post/${post.id}`,
      type: 'article',
      locale: 'ka_GE',
      siteName: 'pokerforum.ge',
      publishedTime: post.created_at,
      authors: [post.profiles?.username].filter(Boolean) as string[],
    },
    twitter: { card: 'summary', title: post.title, description },
  }
}

export default async function PostPage({ params }: { params: { id: string } }) {
  const data = await getPostPage(params.id)
  if (data === null) notFound()

  // structured data: tells Google this is a forum discussion (author, date, replies)
  const jsonLd = data && {
    '@context': 'https://schema.org',
    '@type': 'DiscussionForumPosting',
    headline: data.post.title,
    text: plainExcerpt(data.post.content, 500),
    url: `${SITE}/post/${data.post.id}`,
    datePublished: data.post.created_at,
    author: { '@type': 'Person', name: data.post.profiles?.username, url: `${SITE}/user/${encodeURIComponent(data.post.profiles?.username ?? '')}` },
    interactionStatistic: [
      { '@type': 'InteractionCounter', interactionType: 'https://schema.org/CommentAction', userInteractionCount: data.post.reply_count },
      { '@type': 'InteractionCounter', interactionType: 'https://schema.org/ViewAction', userInteractionCount: data.post.view_count },
    ],
    comment: data.replies.slice(0, 10).map(r => ({
      '@type': 'Comment',
      text: plainExcerpt(r.content, 300),
      datePublished: r.created_at,
      author: { '@type': 'Person', name: r.profiles?.username },
    })),
  }

  return (
    <>
      {jsonLd && (
        <script type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      )}
      <PostView initial={data} />
    </>
  )
}
