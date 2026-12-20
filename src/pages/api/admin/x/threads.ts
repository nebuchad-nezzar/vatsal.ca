import type { APIRoute } from 'astro'
import { verifySessionCookie } from '@/lib/totp'
import {
  getXCredentials,
  isXConfigured,
  getMissingXKeys,
  type SocialThread,
  type ThreadPost,
} from '@/lib/x-api'
import {
  getRedis,
  listThreads,
  getThread,
  saveThread,
  deleteThread,
} from '@/lib/social-store'

export const prerender = false

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function getRuntimeEnv(locals: App.Locals): Record<string, string | undefined> {
  return ((locals as any).runtime?.env || (locals as any).env || {}) as Record<
    string,
    string | undefined
  >
}

async function isAdmin(request: Request, runtimeEnv: Record<string, string | undefined>) {
  const secretBase32 =
    runtimeEnv.ADMIN_2FA_SECRET ||
    import.meta.env.ADMIN_2FA_SECRET ||
    'H7K2MAN4PAREWVYT'
  return verifySessionCookie(request.headers.get('cookie'), secretBase32)
}

function normalizePosts(input: any): ThreadPost[] {
  if (!Array.isArray(input)) return []
  return input
    .map((p, i) => ({
      id: typeof p?.id === 'string' && p.id.trim() ? p.id.trim() : `p-${Date.now()}-${i}`,
      text: typeof p?.text === 'string' ? p.text : '',
      imageNote:
        typeof p?.imageNote === 'string' && p.imageNote.trim()
          ? p.imageNote.trim()
          : undefined,
      tweetId:
        typeof p?.tweetId === 'string' && p.tweetId.trim()
          ? p.tweetId.trim()
          : undefined,
      postedAt: typeof p?.postedAt === 'string' ? p.postedAt : undefined,
      error: typeof p?.error === 'string' ? p.error : undefined,
    }))
    .slice(0, 25)
}

export const GET: APIRoute = async ({ request, locals }) => {
  const runtimeEnv = getRuntimeEnv(locals)
  if (!(await isAdmin(request, runtimeEnv))) {
    return json({ error: 'Unauthorized' }, 401)
  }

  const creds = getXCredentials(runtimeEnv)
  const redis = getRedis(runtimeEnv)
  if (!redis) {
    return json(
      {
        error: 'Upstash Redis is not configured.',
        xConfigured: isXConfigured(creds),
        missingXKeys: getMissingXKeys(creds),
        threads: [],
      },
      500,
    )
  }

  try {
    const threads = await listThreads(redis)
    return json({
      threads,
      xConfigured: isXConfigured(creds),
      missingXKeys: getMissingXKeys(creds),
    })
  } catch (err: any) {
    return json({ error: err?.message || 'Failed to load threads.' }, 500)
  }
}

export const POST: APIRoute = async ({ request, locals }) => {
  const runtimeEnv = getRuntimeEnv(locals)
  if (!(await isAdmin(request, runtimeEnv))) {
    return json({ error: 'Unauthorized' }, 401)
  }

  const redis = getRedis(runtimeEnv)
  if (!redis) return json({ error: 'Upstash Redis is not configured.' }, 500)

  try {
    const body = await request.json()
    const title =
      typeof body?.title === 'string' && body.title.trim()
        ? body.title.trim()
        : 'Untitled Thread'
    const posts = normalizePosts(body?.posts)
    if (posts.length === 0) {
      return json({ error: 'Thread must contain at least one post.' }, 400)
    }

    const scheduledFor =
      typeof body?.scheduledFor === 'string' && body.scheduledFor.trim()
        ? new Date(body.scheduledFor).toISOString()
        : null
    if (scheduledFor && isNaN(new Date(scheduledFor).getTime())) {
      return json({ error: 'Invalid scheduledFor timestamp.' }, 400)
    }

    const now = new Date().toISOString()
    const requestedStatus = body?.status === 'scheduled' && scheduledFor ? 'scheduled' : 'draft'

    const thread: SocialThread = {
      id: `thr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title,
      status: requestedStatus,
      scheduledFor,
      createdAt: now,
      updatedAt: now,
      posts,
    }

    await saveThread(redis, thread)
    return json({ thread }, 201)
  } catch (err: any) {
    return json({ error: err?.message || 'Failed to create thread.' }, 500)
  }
}

export const PUT: APIRoute = async ({ request, locals }) => {
  const runtimeEnv = getRuntimeEnv(locals)
  if (!(await isAdmin(request, runtimeEnv))) {
    return json({ error: 'Unauthorized' }, 401)
  }

  const redis = getRedis(runtimeEnv)
  if (!redis) return json({ error: 'Upstash Redis is not configured.' }, 500)

  try {
    const body = await request.json()
    const id = typeof body?.id === 'string' ? body.id.trim() : ''
    if (!id) return json({ error: 'Missing thread id.' }, 400)

    const existing = await getThread(redis, id)
    if (!existing) return json({ error: 'Thread not found.' }, 404)

    const posts = body?.posts ? normalizePosts(body.posts) : existing.posts
    if (posts.length === 0) {
      return json({ error: 'Thread must contain at least one post.' }, 400)
    }

    // Preserve tweetId / postedAt for already-published replies by matching id
    const existingById = new Map(existing.posts.map((p) => [p.id, p]))
    const mergedPosts = posts.map((p) => {
      const prev = existingById.get(p.id)
      if (prev?.tweetId) {
        return {
          ...p,
          tweetId: prev.tweetId,
          postedAt: prev.postedAt,
          error: undefined,
        }
      }
      return p
    })

    let scheduledFor = existing.scheduledFor
    if (body?.scheduledFor !== undefined) {
      if (!body.scheduledFor) {
        scheduledFor = null
      } else {
        const parsed = new Date(body.scheduledFor)
        if (isNaN(parsed.getTime())) {
          return json({ error: 'Invalid scheduledFor timestamp.' }, 400)
        }
        scheduledFor = parsed.toISOString()
      }
    }

    let status = existing.status
    if (existing.status !== 'published') {
      if (body?.status === 'scheduled' && scheduledFor) {
        status = 'scheduled'
      } else if (body?.status === 'draft') {
        status = 'draft'
      }
    }

    const updated: SocialThread = {
      ...existing,
      title:
        typeof body?.title === 'string' && body.title.trim()
          ? body.title.trim()
          : existing.title,
      scheduledFor,
      status,
      posts: mergedPosts,
      updatedAt: new Date().toISOString(),
    }

    await saveThread(redis, updated)
    return json({ thread: updated })
  } catch (err: any) {
    return json({ error: err?.message || 'Failed to update thread.' }, 500)
  }
}

export const DELETE: APIRoute = async ({ request, locals }) => {
  const runtimeEnv = getRuntimeEnv(locals)
  if (!(await isAdmin(request, runtimeEnv))) {
    return json({ error: 'Unauthorized' }, 401)
  }

  const redis = getRedis(runtimeEnv)
  if (!redis) return json({ error: 'Upstash Redis is not configured.' }, 500)

  try {
    const url = new URL(request.url)
    const id = url.searchParams.get('id')?.trim() || ''
    if (!id) return json({ error: 'Missing thread id.' }, 400)

    await deleteThread(redis, id)
    return json({ deleted: true, id })
  } catch (err: any) {
    return json({ error: err?.message || 'Failed to delete thread.' }, 500)
  }
}
