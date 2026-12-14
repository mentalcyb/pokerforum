import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { clientIp } from '@/lib/clientIp'
import { rateLimit } from '@/lib/rateLimit'

/**
 * Records a login / registration / new post with the visitor's IP (owner-only Security tab).
 * The member is taken from their session token, never from the request body, so nobody can
 * write a fake IP onto someone else's account. Right after sign-up (before the e-mail is
 * confirmed) there is no session yet: then a brand-new account may log its registration once.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const action = body?.action
    if (!['login', 'register', 'post'].includes(action)) {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }

    const ip = clientIp(req)
    const admin = createAdminClient()
    let userId: string | null = null

    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
    if (token) {
      const { data: { user } } = await admin.auth.getUser(token)
      userId = user?.id ?? null
    } else if (action === 'register' && typeof body.user_id === 'string') {
      if (!(await rateLimit(`register:${ip}`, 5, 3600))) {
        return NextResponse.json({ error: 'slow down' }, { status: 429 })
      }
      const { data } = await admin.auth.admin.getUserById(body.user_id)
      const created = data?.user ? Date.parse(data.user.created_at) : 0
      if (created && Date.now() - created < 15 * 60 * 1000) {
        const { count } = await admin.from('user_sessions').select('id', { count: 'exact', head: true })
          .eq('user_id', body.user_id).eq('action', 'register')
        if (!count) userId = body.user_id
      }
    }
    if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

    if (action === 'login' || action === 'register') {
      const { error } = await admin.from('profile_private')
        .upsert({ id: userId, last_ip: ip, updated_at: new Date().toISOString() })
      if (error) console.error('[log-session] profile_private:', error.message)
    }

    const { error } = await admin.from('user_sessions').insert({
      user_id: userId,
      ip_address: ip,
      user_agent: (req.headers.get('user-agent') || '').slice(0, 300),
      action,
    })
    if (error) console.warn('[log-session] user_sessions insert (non-fatal):', error.message)

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[log-session]', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
