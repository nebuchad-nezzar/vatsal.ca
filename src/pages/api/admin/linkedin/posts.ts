import type { APIRoute } from 'astro'
import { verifySessionCookie } from '@/lib/totp'
import {
  getLinkedInCredentials,
  isLinkedInConfigured,
  getMissingLinkedInKeys,
  type LinkedInPost,
  type LinkedInSlide,
} from '@/lib/linkedin-api'
import {
  getRedis,
  listLinkedInPosts,
  getLinkedInPost,
  saveLinkedInPost,
  deleteLinkedInPost,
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

function normalizeSlides(input: any): LinkedInSlide[] {
  if (!Array.isArray(input)) return []
  return input
    .map((s, i) => ({
      id: typeof s?.id === 'string' && s.id.trim() ? s.id.trim() : `s-${Date.now()}-${i}`,
      headline: typeof s?.headline === 'string' ? s.headline : '',
      body: typeof s?.body === 'string' ? s.body : '',
    }))
    .slice(0, 15)
}

const VALID_FORMATS = new Set(['text', 'article_link', 'carousel_outline', 'poll'])
const VALID_PILLARS = new Set([
  'quant-research',
  'derivatives-risk',
  'macro-microstructure',
  'systems-ai',
  'career-insight',
])

export const GET: APIRoute = async ({ request, locals }) => {
  const runtimeEnv = getRuntimeEnv(locals)
  if (!(await isAdmin(request, runtimeEnv))) return json({ error: 'Unauthorized' }, 401)

  const creds = getLinkedInCredentials(runtimeEnv)
  const redis = getRedis(runtimeEnv)
  if (!redis) {
    return json(
      {
        error: 'Upstash Redis is not configured.',
        linkedInConfigured: isLinkedInConfigured(creds),
        missingKeys: getMissingLinkedInKeys(creds),
        posts: [],
      },
      500,
    )
  }

  try {
    const posts = await listLinkedInPosts(redis)
    return json({
      posts,
      linkedInConfigured: isLinkedInConfigured(creds),
      missingKeys: getMissingLinkedInKeys(creds),
    })
  } catch (err: any) {
    return json({ error: err?.message || 'Failed to load LinkedIn posts.' }, 500)
  }
}

export const POST: APIRoute = async ({ request, locals }) => {
  const runtimeEnv = getRuntimeEnv(locals)
  if (!(await isAdmin(request, runtimeEnv))) return json({ error: 'Unauthorized' }, 401)

  const redis = getRedis(runtimeEnv)
  if (!redis) return json({ error: 'Upstash Redis is not configured.' }, 500)

  try {
    const body = await request.json()
    const postBody = typeof body?.body === 'string' ? body.body : ''
    if (!postBody.trim()) return json({ error: 'Post body cannot be empty.' }, 400)

    const scheduledFor =
      typeof body?.scheduledFor === 'string' && body.scheduledFor.trim()
        ? new Date(body.scheduledFor).toISOString()
        : null
    if (scheduledFor && isNaN(new Date(scheduledFor).getTime())) {
      return json({ error: 'Invalid scheduledFor timestamp.' }, 400)
    }

    const now = new Date().toISOString()
    const format = VALID_FORMATS.has(body?.format) ? body.format : 'text'
    const pillar = VALID_PILLARS.has(body?.pillar) ? body.pillar : 'quant-research'
    const status = body?.status === 'scheduled' && scheduledFor ? 'scheduled' : 'draft'

    const post: LinkedInPost = {
      id: `li_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title:
        typeof body?.title === 'string' && body.title.trim()
          ? body.title.trim()
          : 'Untitled LinkedIn Brief',
      format,
      pillar,
      body: postBody,
      ctaLink:
        typeof body?.ctaLink === 'string' && body.ctaLink.trim()
          ? body.ctaLink.trim()
          : undefined,
      firstComment:
        typeof body?.firstComment === 'string' && body.firstComment.trim()
          ? body.firstComment.trim()
          : undefined,
      imageNote:
        typeof body?.imageNote === 'string' && body.imageNote.trim()
          ? body.imageNote.trim()
          : undefined,
      slides: normalizeSlides(body?.slides),
      status,
      scheduledFor,
      createdAt: now,
      updatedAt: now,
    }

    await saveLinkedInPost(redis, post)
    return json({ post }, 201)
  } catch (err: any) {
    return json({ error: err?.message || 'Failed to create LinkedIn post.' }, 500)
  }
}

export const PUT: APIRoute = async ({ request, locals }) => {
  const runtimeEnv = getRuntimeEnv(locals)
  if (!(await isAdmin(request, runtimeEnv))) return json({ error: 'Unauthorized' }, 401)

  const redis = getRedis(runtimeEnv)
  if (!redis) return json({ error: 'Upstash Redis is not configured.' }, 500)

  try {
    const body = await request.json()
    const id = typeof body?.id === 'string' ? body.id.trim() : ''
    if (!id) return json({ error: 'Missing post id.' }, 400)

    const existing = await getLinkedInPost(redis, id)
    if (!existing) return json({ error: 'Post not found.' }, 404)

    let scheduledFor = existing.scheduledFor
    if (body?.scheduledFor !== undefined) {
      if (!body.scheduledFor) {
        scheduledFor = null
      } else {
        const parsed = new Date(body.scheduledFor)
        if (isNaN(parsed.getTime())) return json({ error: 'Invalid scheduledFor.' }, 400)
        scheduledFor = parsed.toISOString()
      }
    }

    let status = existing.status
    if (existing.status !== 'published') {
      if (body?.status === 'scheduled' && scheduledFor) status = 'scheduled'
      else if (body?.status === 'draft') status = 'draft'
    }

    const updated: LinkedInPost = {
      ...existing,
      title:
        typeof body?.title === 'string' && body.title.trim()
          ? body.title.trim()
          : existing.title,
      format: VALID_FORMATS.has(body?.format) ? body.format : existing.format,
      pillar: VALID_PILLARS.has(body?.pillar) ? body.pillar : existing.pillar,
      body: typeof body?.body === 'string' ? body.body : existing.body,
      ctaLink:
        body?.ctaLink !== undefined
          ? typeof body.ctaLink === 'string' && body.ctaLink.trim()
            ? body.ctaLink.trim()
            : undefined
          : existing.ctaLink,
      firstComment:
        body?.firstComment !== undefined
          ? typeof body.firstComment === 'string' && body.firstComment.trim()
            ? body.firstComment.trim()
            : undefined
          : existing.firstComment,
      imageNote:
        body?.imageNote !== undefined
          ? typeof body.imageNote === 'string' && body.imageNote.trim()
            ? body.imageNote.trim()
            : undefined
          : existing.imageNote,
      slides: body?.slides ? normalizeSlides(body.slides) : existing.slides,
      scheduledFor,
      status,
      updatedAt: new Date().toISOString(),
    }

    await saveLinkedInPost(redis, updated)
    return json({ post: updated })
  } catch (err: any) {
    return json({ error: err?.message || 'Failed to update LinkedIn post.' }, 500)
  }
}

export const DELETE: APIRoute = async ({ request, locals }) => {
  const runtimeEnv = getRuntimeEnv(locals)
  if (!(await isAdmin(request, runtimeEnv))) return json({ error: 'Unauthorized' }, 401)

  const redis = getRedis(runtimeEnv)
  if (!redis) return json({ error: 'Upstash Redis is not configured.' }, 500)

  const url = new URL(request.url)
  const id = url.searchParams.get('id')?.trim() || ''
  if (!id) return json({ error: 'Missing post id.' }, 400)

  await deleteLinkedInPost(redis, id)
  return json({ deleted: true, id })
}
