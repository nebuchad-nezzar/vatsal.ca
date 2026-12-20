import type { APIRoute } from 'astro'
import { verifySessionCookie } from '@/lib/totp'
import { getXCredentials, publishThreadChain } from '@/lib/x-api'
import { getRedis, listThreads, saveThread } from '@/lib/social-store'

export const prerender = false

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export const POST: APIRoute = async ({ request, locals }) => {
  const runtimeEnv = ((locals as any).runtime?.env || (locals as any).env || {}) as Record<
    string,
    string | undefined
  >

  const secretBase32 =
    runtimeEnv.ADMIN_2FA_SECRET ||
    import.meta.env.ADMIN_2FA_SECRET ||
    'H7K2MAN4PAREWVYT'
  const cronSecret =
    runtimeEnv.SOCIAL_CRON_SECRET || import.meta.env.SOCIAL_CRON_SECRET || ''

  const authHeader = request.headers.get('authorization') || ''
  const isCronAuthorized = Boolean(
    cronSecret && authHeader === `Bearer ${cronSecret}`,
  )
  const isAdminAuthorized = await verifySessionCookie(
    request.headers.get('cookie'),
    secretBase32,
  )

  if (!isCronAuthorized && !isAdminAuthorized) {
    return json({ error: 'Unauthorized' }, 401)
  }

  const redis = getRedis(runtimeEnv)
  if (!redis) return json({ error: 'Upstash Redis is not configured.' }, 500)

  const creds = getXCredentials(runtimeEnv)
  const nowMs = Date.now()

  try {
    const threads = await listThreads(redis)
    const due = threads.filter((t) => {
      if (t.status !== 'scheduled' || !t.scheduledFor) return false
      const ts = new Date(t.scheduledFor).getTime()
      return !isNaN(ts) && ts <= nowMs
    })

    const results: Array<{ id: string; title: string; status: string; error?: string }> = []

    for (const thread of due) {
      const updated = await publishThreadChain(creds, thread)
      await saveThread(redis, updated)
      results.push({
        id: updated.id,
        title: updated.title,
        status: updated.status,
        error: updated.error,
      })
    }

    return json({
      checkedAt: new Date(nowMs).toISOString(),
      dueCount: due.length,
      results,
    })
  } catch (err: any) {
    return json({ error: err?.message || 'Failed to run due threads.' }, 500)
  }
}
