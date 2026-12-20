import { Redis } from '@upstash/redis'
import type { SocialThread } from './x-api'
import type { LinkedInPost } from './linkedin-api'

const INDEX_KEY = 'social:x:thread_ids'
const THREAD_KEY_PREFIX = 'social:x:thread:'
const LI_INDEX_KEY = 'social:linkedin:post_ids'
const LI_POST_KEY_PREFIX = 'social:linkedin:post:'

export function getRedis(
  runtimeEnv: Record<string, string | undefined> = {},
): Redis | null {
  const url =
    runtimeEnv.UPSTASH_REDIS_REST_URL || import.meta.env.UPSTASH_REDIS_REST_URL
  const token =
    runtimeEnv.UPSTASH_REDIS_REST_TOKEN ||
    import.meta.env.UPSTASH_REDIS_REST_TOKEN

  if (!url || !token) return null
  return new Redis({ url, token })
}

export async function listThreads(redis: Redis): Promise<SocialThread[]> {
  const ids = (await redis.smembers(INDEX_KEY)) as string[]
  if (!ids || ids.length === 0) return []

  const keys = ids.map((id) => `${THREAD_KEY_PREFIX}${id}`)
  const values = await redis.mget<(SocialThread | string | null)[]>(...keys)

  const threads: SocialThread[] = []
  for (const val of values) {
    if (!val) continue
    if (typeof val === 'string') {
      try {
        threads.push(JSON.parse(val))
      } catch {
        // skip corrupted entry
      }
    } else {
      threads.push(val)
    }
  }

  return threads.sort((a, b) => {
    const aTime = a.scheduledFor || a.updatedAt || a.createdAt
    const bTime = b.scheduledFor || b.updatedAt || b.createdAt
    return new Date(bTime).getTime() - new Date(aTime).getTime()
  })
}

export async function getThread(
  redis: Redis,
  id: string,
): Promise<SocialThread | null> {
  const val = await redis.get<SocialThread | string>(
    `${THREAD_KEY_PREFIX}${id}`,
  )
  if (!val) return null
  if (typeof val === 'string') {
    try {
      return JSON.parse(val)
    } catch {
      return null
    }
  }
  return val
}

export async function saveThread(
  redis: Redis,
  thread: SocialThread,
): Promise<void> {
  await Promise.all([
    redis.set(`${THREAD_KEY_PREFIX}${thread.id}`, JSON.stringify(thread)),
    redis.sadd(INDEX_KEY, thread.id),
  ])
}

export async function deleteThread(redis: Redis, id: string): Promise<void> {
  await Promise.all([
    redis.del(`${THREAD_KEY_PREFIX}${id}`),
    redis.srem(INDEX_KEY, id),
  ])
}

// LinkedIn Post Queue Store
export async function listLinkedInPosts(redis: Redis): Promise<LinkedInPost[]> {
  const ids = (await redis.smembers(LI_INDEX_KEY)) as string[]
  if (!ids || ids.length === 0) return []

  const keys = ids.map((id) => `${LI_POST_KEY_PREFIX}${id}`)
  const values = await redis.mget<(LinkedInPost | string | null)[]>(...keys)

  const posts: LinkedInPost[] = []
  for (const val of values) {
    if (!val) continue
    if (typeof val === 'string') {
      try {
        posts.push(JSON.parse(val))
      } catch {
        // skip corrupted entry
      }
    } else {
      posts.push(val)
    }
  }

  return posts.sort((a, b) => {
    const aTime = a.scheduledFor || a.updatedAt || a.createdAt
    const bTime = b.scheduledFor || b.updatedAt || b.createdAt
    return new Date(bTime).getTime() - new Date(aTime).getTime()
  })
}

export async function getLinkedInPost(
  redis: Redis,
  id: string,
): Promise<LinkedInPost | null> {
  const val = await redis.get<LinkedInPost | string>(
    `${LI_POST_KEY_PREFIX}${id}`,
  )
  if (!val) return null
  if (typeof val === 'string') {
    try {
      return JSON.parse(val)
    } catch {
      return null
    }
  }
  return val
}

export async function saveLinkedInPost(
  redis: Redis,
  post: LinkedInPost,
): Promise<void> {
  await Promise.all([
    redis.set(`${LI_POST_KEY_PREFIX}${post.id}`, JSON.stringify(post)),
    redis.sadd(LI_INDEX_KEY, post.id),
  ])
}

export async function deleteLinkedInPost(
  redis: Redis,
  id: string,
): Promise<void> {
  await Promise.all([
    redis.del(`${LI_POST_KEY_PREFIX}${id}`),
    redis.srem(LI_INDEX_KEY, id),
  ])
}
