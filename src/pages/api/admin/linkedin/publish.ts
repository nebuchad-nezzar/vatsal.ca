import type { APIRoute } from 'astro'
import { verifySessionCookie } from '@/lib/totp'
import { getLinkedInCredentials, publishLinkedInPost } from '@/lib/linkedin-api'
import { getRedis, getLinkedInPost, saveLinkedInPost } from '@/lib/social-store'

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

  const creds = getLinkedInCredentials(runtimeEnv)

  try {
    const body = await request.json()
    const postId = typeof body?.postId === 'string' ? body.postId.trim() : ''
    if (!postId) return json({ error: 'Missing postId.' }, 400)

    const post = await getLinkedInPost(redis, postId)
    if (!post) return json({ error: 'Post not found.' }, 404)

    const result = await publishLinkedInPost(creds, post)
    const now = new Date().toISOString()

    if (!result.ok) {
      const failed = { ...post, status: 'failed' as const, error: result.error, updatedAt: now }
      await saveLinkedInPost(redis, failed)
      return json({ post: failed, error: result.error }, 502)
    }

    const published = {
      ...post,
      status: 'published' as const,
      linkedinPostId: result.postId,
      publishedAt: now,
      updatedAt: now,
      error: undefined,
    }
    await saveLinkedInPost(redis, published)
    return json({ post: published })
  } catch (err: any) {
    return json({ error: err?.message || 'LinkedIn publish failed.' }, 500)
  }
}
