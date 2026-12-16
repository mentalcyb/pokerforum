import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getProfilePage } from '@/lib/forumData'
import ProfileView from './ProfileView'

export const revalidate = 300

export async function generateMetadata({ params }: { params: { username: string } }): Promise<Metadata> {
  const data = await getProfilePage(decodeURIComponent(params.username))
  if (!data) return { title: 'pokerforum.ge' }
  const name = data.profile.username
  return {
    title: `${name} — პროფილი | pokerforum.ge`,
    description: `${name}-ის პროფილი და თემები ქართულ პოკერის ფორუმზე pokerforum.ge`,
    alternates: { canonical: `/user/${encodeURIComponent(name)}` },
    // member pages are thin content: let Google follow their links but not list them
    robots: { index: false, follow: true },
  }
}

export default async function UserPage({ params }: { params: { username: string } }) {
  const data = await getProfilePage(decodeURIComponent(params.username))
  if (data === null) notFound()
  return <ProfileView initial={data} />
}
