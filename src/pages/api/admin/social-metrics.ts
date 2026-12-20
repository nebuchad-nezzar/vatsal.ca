import type { APIRoute } from 'astro'
import { verifySessionCookie } from '@/lib/totp'
import { getRedis, listThreads, listLinkedInPosts } from '@/lib/social-store'

export const prerender = false

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export const GET: APIRoute = async ({ request, locals }) => {
  const runtimeEnv = ((locals as any).runtime?.env || (locals as any).env || {}) as Record<
    string,
    string | undefined
  >
  const secretBase32 =
    runtimeEnv.ADMIN_2FA_SECRET ||
    import.meta.env.ADMIN_2FA_SECRET ||
    'H7K2MAN4PAREWVYT'

  if (!(await verifySessionCookie(request.headers.get('cookie'), secretBase32))) {
    return json({ error: 'Unauthorized' }, 401)
  }

  const redis = getRedis(runtimeEnv)
  if (!redis) return json({ error: 'Upstash Redis is not configured.' }, 500)

  try {
    const [xThreads, liPosts, refKeys, utmKeys, subSourceKeys, totalVisitsVal, totalSubsVal] =
      await Promise.all([
        listThreads(redis),
        listLinkedInPosts(redis),
        redis.keys('referrers:*'),
        redis.keys('utms:*'),
        redis.keys('subs:source:*'),
        redis.get<number>('visits:total'),
        redis.get<number>('subs:total'),
      ])

    // Aggregate referral traffic into X vs LinkedIn vs Other
    let xVisits = 0
    let liVisits = 0
    let otherVisits = 0
    const dailyMap = new Map<string, { date: string; x: number; linkedin: number; other: number }>()

    const classify = (source: string): 'x' | 'linkedin' | 'other' => {
      const s = source.toLowerCase()
      if (s.includes('t.co') || s.includes('x.com') || s.includes('twitter')) return 'x'
      if (s.includes('linkedin') || s.includes('lnkd.in')) return 'linkedin'
      return 'other'
    }

    const addPoints = async (keys: string[]) => {
      if (keys.length === 0) return
      const vals = await redis.mget<number[]>(...keys)
      keys.forEach((k, i) => {
        const count = Number(vals[i] || 0)
        const parts = k.split(':')
        const date = parts[1] || ''
        const source = parts.slice(2).join(':')
        const bucket = classify(source)
        if (bucket === 'x') xVisits += count
        else if (bucket === 'linkedin') liVisits += count
        else otherVisits += count

        if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
          const entry = dailyMap.get(date) || { date: date.slice(5), x: 0, linkedin: 0, other: 0 }
          entry[bucket] += count
          dailyMap.set(date, entry)
        }
      })
    }

    await Promise.all([addPoints(refKeys), addPoints(utmKeys)])

    // Subscriber attribution by channel
    let xSubs = 0
    let liSubs = 0
    let otherSubs = 0
    if (subSourceKeys.length > 0) {
      const subVals = await redis.mget<number[]>(...subSourceKeys)
      subSourceKeys.forEach((k, i) => {
        const count = Number(subVals[i] || 0)
        const src = k.replace('subs:source:', '')
        const bucket = classify(src)
        if (bucket === 'x') xSubs += count
        else if (bucket === 'linkedin') liSubs += count
        else otherSubs += count
      })
    }

    const dailyReferrals = Array.from(dailyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-14)
      .map(([, v]) => v)

    return json({
      siteTotals: {
        visits: Number(totalVisitsVal || 0),
        subscribers: Number(totalSubsVal || 0),
      },
      referrals: {
        x: xVisits,
        linkedin: liVisits,
        other: otherVisits,
        daily: dailyReferrals,
      },
      subscribers: {
        x: xSubs,
        linkedin: liSubs,
        other: otherSubs,
      },
      xQueue: {
        totalThreads: xThreads.length,
        published: xThreads.filter((t) => t.status === 'published').length,
        scheduled: xThreads.filter((t) => t.status === 'scheduled').length,
        draft: xThreads.filter((t) => t.status === 'draft').length,
        partial: xThreads.filter((t) => t.status === 'partial').length,
        failed: xThreads.filter((t) => t.status === 'failed').length,
        totalReplies: xThreads.reduce((acc, t) => acc + t.posts.length, 0),
        postedReplies: xThreads.reduce(
          (acc, t) => acc + t.posts.filter((p) => Boolean(p.tweetId)).length,
          0,
        ),
        avgHookChars: xThreads.length
          ? Math.round(
              xThreads.reduce((acc, t) => acc + (t.posts[0]?.text.length || 0), 0) /
                xThreads.length,
            )
          : 0,
      },
      linkedInQueue: {
        totalPosts: liPosts.length,
        published: liPosts.filter((p) => p.status === 'published').length,
        scheduled: liPosts.filter((p) => p.status === 'scheduled').length,
        draft: liPosts.filter((p) => p.status === 'draft').length,
        failed: liPosts.filter((p) => p.status === 'failed').length,
        avgChars: liPosts.length
          ? Math.round(liPosts.reduce((acc, p) => acc + p.body.length, 0) / liPosts.length)
          : 0,
      },
    })
  } catch (err: any) {
    return json({ error: err?.message || 'Failed to compute social metrics.' }, 500)
  }
}
