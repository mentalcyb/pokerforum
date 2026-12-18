import { NextResponse } from 'next/server'
import { getPublicTables } from '@/lib/poker/publicTables'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

/** The open tables anyone can join, with how many people sit there right now. */
export async function GET() {
  try {
    const tables = await getPublicTables()
    return NextResponse.json({ tables }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (e) {
    console.error('[home-games] public tables failed:', e)
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
}
