import type { APIRoute } from 'astro'
import { verifySessionCookie } from '@/lib/totp'
import {
  getXCredentials,
  postTweet,
  publishThreadChain,
  type SocialThread,
} from '@/lib/x-api'
import { getRedis, getThread, saveThread } from '@/lib/social-store'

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

  if (!(await verifySessionCookie(request.headers.get('cookie'), secretBase32))) {
    return json({ error: 'Unauthorized' }, 401)
  }

  const redis = getRedis(runtimeEnv)
  if (!redis) return json({ error: 'Upstash Redis is not configured.' }, 500)

  const creds = getXCredentials(runtimeEnv)

  try {
    const body = await request.json()
    const threadId = typeof body?.threadId === 'string' ? body.threadId.trim() : ''
    if (!threadId) return json({ error: 'Missing threadId.' }, 400)

    const thread = await getThread(redis, threadId)
    if (!thread) return json({ error: 'Thread not found.' }, 404)

    // Mode 1: Append a new follow-up reply directly onto an existing thread
    if (typeof body?.appendText === 'string' && body.appendText.trim()) {
      const replyText = body.appendText.trim()
      const explicitTarget =
        typeof body?.replyToTweetId === 'string' && body.replyToTweetId.trim()
          ? body.replyToTweetId.trim()
          : undefined

      const postedPosts = thread.posts.filter((p) => Boolean(p.tweetId))
      const fallbackTarget = postedPosts[postedPosts.length - 1]?.tweetId
      const replyToTweetId = explicitTarget || fallbackTarget

      if (!replyToTweetId) {
        return json(
          { error: 'Publish the thread first before appending a reply.' },
          400,
        )
      }

      const result = await postTweet(creds, replyText, replyToTweetId)
      if (!result.ok) {
        return json({ error: result.error }, 502)
      }

      const now = new Date().toISOString()
      const updated: SocialThread = {
        ...thread,
        updatedAt: now,
        posts: [
          ...thread.posts,
          {
            id: `p-${Date.now()}-reply`,
            text: replyText,
            imageNote:
              typeof body?.imageNote === 'string' && body.imageNote.trim()
                ? body.imageNote.trim()
                : undefined,
            tweetId: result.tweetId,
            postedAt: now,
          },
        ],
      }

      await saveThread(redis, updated)
      return json({ thread: updated, postedReplyId: result.tweetId })
    }

    // Mode 2: Publish full thread (or resume from first unposted reply)
    const updated = await publishThreadChain(creds, thread)
    await saveThread(redis, updated)

    const statusCode =
      updated.status === 'published'
        ? 200
        : updated.status === 'partial'
          ? 207
          : 502
    return json({ thread: updated }, statusCode)
  } catch (err: any) {
    return json({ error: err?.message || 'Publish failed.' }, 500)
  }
}
