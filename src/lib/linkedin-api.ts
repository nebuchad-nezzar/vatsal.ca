// LinkedIn REST Posts API helper (Cloudflare Workers compatible)

export interface LinkedInCredentials {
  accessToken: string
  personUrn: string
}

export type LinkedInPostFormat = 'text' | 'article_link' | 'carousel_outline' | 'poll'
export type LinkedInPostStatus = 'draft' | 'scheduled' | 'published' | 'failed'

export interface LinkedInSlide {
  id: string
  headline: string
  body: string
}

export interface LinkedInPost {
  id: string
  title: string
  format: LinkedInPostFormat
  pillar: 'quant-research' | 'derivatives-risk' | 'macro-microstructure' | 'systems-ai' | 'career-insight'
  body: string
  ctaLink?: string
  firstComment?: string
  imageNote?: string
  slides?: LinkedInSlide[]
  status: LinkedInPostStatus
  scheduledFor: string | null
  createdAt: string
  updatedAt: string
  publishedAt?: string
  linkedinPostId?: string
  error?: string
}

export function getLinkedInCredentials(
  runtimeEnv: Record<string, string | undefined> = {},
): LinkedInCredentials {
  return {
    accessToken:
      runtimeEnv.LINKEDIN_ACCESS_TOKEN ||
      import.meta.env.LINKEDIN_ACCESS_TOKEN ||
      '',
    personUrn:
      runtimeEnv.LINKEDIN_PERSON_URN ||
      import.meta.env.LINKEDIN_PERSON_URN ||
      '',
  }
}

export function isLinkedInConfigured(creds: LinkedInCredentials): boolean {
  return Boolean(creds.accessToken && creds.personUrn)
}

export function getMissingLinkedInKeys(creds: LinkedInCredentials): string[] {
  const missing: string[] = []
  if (!creds.accessToken) missing.push('LINKEDIN_ACCESS_TOKEN')
  if (!creds.personUrn) missing.push('LINKEDIN_PERSON_URN')
  return missing
}

export async function publishLinkedInPost(
  creds: LinkedInCredentials,
  post: LinkedInPost,
): Promise<{ ok: true; postId: string } | { ok: false; error: string }> {
  if (!isLinkedInConfigured(creds)) {
    return {
      ok: false,
      error: `Missing LinkedIn API credentials: ${getMissingLinkedInKeys(creds).join(', ')}`,
    }
  }

  const author = creds.personUrn.startsWith('urn:li:')
    ? creds.personUrn
    : `urn:li:person:${creds.personUrn}`

  const commentary = post.body.trim()
  if (!commentary) {
    return { ok: false, error: 'LinkedIn post body is empty.' }
  }

  const payload: Record<string, any> = {
    author,
    commentary,
    visibility: 'PUBLIC',
    distribution: {
      feedDistribution: 'MAIN_FEED',
      targetEntities: [],
      thirdPartyDistributionChannels: [],
    },
    lifecycleState: 'PUBLISHED',
    isReshareDisabledByAuthor: false,
  }

  if (post.format === 'article_link' && post.ctaLink?.trim()) {
    payload.content = {
      article: {
        source: post.ctaLink.trim(),
        title: post.title.trim() || 'vatsal.ca Research Memo',
      },
    }
  }

  try {
    const res = await fetch('https://api.linkedin.com/rest/posts', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${creds.accessToken}`,
        'Content-Type': 'application/json',
        'X-Restli-Protocol-Version': '2.0.0',
        'LinkedIn-Version': '202501',
      },
      body: JSON.stringify(payload),
    })

    if (!res.ok) {
      const raw = await res.text()
      let msg = raw.slice(0, 240)
      try {
        const parsed = JSON.parse(raw)
        msg = parsed?.message || msg
      } catch {
        // non-json error
      }
      return { ok: false, error: `LinkedIn API ${res.status}: ${msg}` }
    }

    const postId = res.headers.get('x-restli-id') || `li-${Date.now()}`
    return { ok: true, postId }
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Network error calling LinkedIn API.' }
  }
}
