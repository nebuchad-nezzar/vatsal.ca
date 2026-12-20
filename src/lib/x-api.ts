// Pure Web Crypto OAuth 1.0a client for X API v2 (Cloudflare Workers compatible)

export interface XCredentials {
  apiKey: string
  apiSecret: string
  accessToken: string
  accessTokenSecret: string
}

export interface ThreadPost {
  id: string
  text: string
  imageNote?: string
  tweetId?: string
  postedAt?: string
  error?: string
}

export type ThreadStatus =
  | 'draft'
  | 'scheduled'
  | 'partial'
  | 'published'
  | 'failed'

export interface SocialThread {
  id: string
  title: string
  status: ThreadStatus
  scheduledFor: string | null
  createdAt: string
  updatedAt: string
  publishedAt?: string
  error?: string
  posts: ThreadPost[]
}

export function getXCredentials(
  runtimeEnv: Record<string, string | undefined> = {},
): XCredentials {
  return {
    apiKey: runtimeEnv.X_API_KEY || import.meta.env.X_API_KEY || '',
    apiSecret: runtimeEnv.X_API_SECRET || import.meta.env.X_API_SECRET || '',
    accessToken:
      runtimeEnv.X_ACCESS_TOKEN || import.meta.env.X_ACCESS_TOKEN || '',
    accessTokenSecret:
      runtimeEnv.X_ACCESS_TOKEN_SECRET ||
      import.meta.env.X_ACCESS_TOKEN_SECRET ||
      '',
  }
}

export function isXConfigured(creds: XCredentials): boolean {
  return Boolean(
    creds.apiKey &&
      creds.apiSecret &&
      creds.accessToken &&
      creds.accessTokenSecret,
  )
}

export function getMissingXKeys(creds: XCredentials): string[] {
  const missing: string[] = []
  if (!creds.apiKey) missing.push('X_API_KEY')
  if (!creds.apiSecret) missing.push('X_API_SECRET')
  if (!creds.accessToken) missing.push('X_ACCESS_TOKEN')
  if (!creds.accessTokenSecret) missing.push('X_ACCESS_TOKEN_SECRET')
  return missing
}

// RFC 3986 percent-encoding required by OAuth 1.0a
function rfc3986Encode(str: string): string {
  return encodeURIComponent(str).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  )
}

function generateNonce(length = 32): string {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  const alphabet =
    'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  let out = ''
  for (let i = 0; i < bytes.length; i++) {
    out += alphabet[bytes[i] % alphabet.length]
  }
  return out
}

async function hmacSha1Base64(key: string, data: string): Promise<string> {
  const enc = new TextEncoder()
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(key),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(data))
  const bytes = new Uint8Array(sig)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

export async function createOAuth1Header(
  method: string,
  url: string,
  creds: XCredentials,
  extraParams: Record<string, string> = {},
): Promise<string> {
  const parsedUrl = new URL(url)
  const baseUrl = `${parsedUrl.origin}${parsedUrl.pathname}`

  const oauthParams: Record<string, string> = {
    oauth_consumer_key: creds.apiKey,
    oauth_nonce: generateNonce(),
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: creds.accessToken,
    oauth_version: '1.0',
  }

  const allParams: Record<string, string> = { ...oauthParams, ...extraParams }
  parsedUrl.searchParams.forEach((value, key) => {
    allParams[key] = value
  })

  const paramString = Object.keys(allParams)
    .sort((a, b) => rfc3986Encode(a).localeCompare(rfc3986Encode(b)))
    .map((key) => `${rfc3986Encode(key)}=${rfc3986Encode(allParams[key])}`)
    .join('&')

  const signatureBase = [
    method.toUpperCase(),
    rfc3986Encode(baseUrl),
    rfc3986Encode(paramString),
  ].join('&')

  const signingKey = `${rfc3986Encode(creds.apiSecret)}&${rfc3986Encode(creds.accessTokenSecret)}`
  const signature = await hmacSha1Base64(signingKey, signatureBase)

  const headerParams: Record<string, string> = {
    ...oauthParams,
    oauth_signature: signature,
  }

  const headerBody = Object.keys(headerParams)
    .sort()
    .map((k) => `${rfc3986Encode(k)}="${rfc3986Encode(headerParams[k])}"`)
    .join(', ')

  return `OAuth ${headerBody}`
}

export async function postTweet(
  creds: XCredentials,
  text: string,
  replyToTweetId?: string,
): Promise<{ ok: true; tweetId: string } | { ok: false; error: string }> {
  if (!isXConfigured(creds)) {
    return {
      ok: false,
      error: `Missing X API credentials: ${getMissingXKeys(creds).join(', ')}`,
    }
  }

  const endpoint = 'https://api.x.com/2/tweets'
  const payload: {
    text: string
    reply?: { in_reply_to_tweet_id: string }
  } = { text }

  if (replyToTweetId) {
    payload.reply = { in_reply_to_tweet_id: replyToTweetId }
  }

  try {
    const authHeader = await createOAuth1Header('POST', endpoint, creds)
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })

    const raw = await res.text()
    let data: any = null
    try {
      data = JSON.parse(raw)
    } catch {
      // non-JSON response
    }

    if (!res.ok) {
      const detail =
        data?.detail ||
        data?.errors?.[0]?.message ||
        data?.title ||
        raw.slice(0, 240) ||
        `HTTP ${res.status}`
      return { ok: false, error: `X API ${res.status}: ${detail}` }
    }

    const tweetId = data?.data?.id
    if (!tweetId) {
      return { ok: false, error: 'X API did not return a tweet ID.' }
    }

    return { ok: true, tweetId }
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Network error calling X API.' }
  }
}

/**
 * Publishes any unposted tweets in a thread sequentially, chaining replies
 * via reply.in_reply_to_tweet_id. Never re-posts tweets that already have a tweetId.
 */
export async function publishThreadChain(
  creds: XCredentials,
  thread: SocialThread,
): Promise<SocialThread> {
  const updated: SocialThread = {
    ...thread,
    posts: thread.posts.map((p) => ({ ...p })),
    updatedAt: new Date().toISOString(),
    error: undefined,
  }

  let previousTweetId: string | undefined
  let postedAny = false
  let failed = false

  for (let i = 0; i < updated.posts.length; i++) {
    const post = updated.posts[i]

    if (post.tweetId) {
      previousTweetId = post.tweetId
      postedAny = true
      continue
    }

    const text = post.text.trim()
    if (!text) {
      post.error = 'Post text is empty.'
      updated.error = `Reply #${i + 1} is empty.`
      failed = true
      break
    }

    const result = await postTweet(creds, text, previousTweetId)
    if (!result.ok) {
      post.error = result.error
      updated.error = `Stopped at post #${i + 1}: ${result.error}`
      failed = true
      break
    }

    post.tweetId = result.tweetId
    post.postedAt = new Date().toISOString()
    post.error = undefined
    previousTweetId = result.tweetId
    postedAny = true
  }

  if (!failed) {
    updated.status = 'published'
    updated.publishedAt = updated.publishedAt || new Date().toISOString()
  } else if (postedAny) {
    updated.status = 'partial'
  } else {
    updated.status = 'failed'
  }

  return updated
}
