import type { APIRoute } from 'astro'
import { generateReadinessEmail, generateLeadNotificationEmail } from '../../lib/readiness-email-template'
import { Redis } from '@upstash/redis'

export const prerender = false

export const GET: APIRoute = async (context) => {
  const url = new URL(context.request.url)
  if (url.searchParams.get('preview') === 'true') {
    const score = Number(url.searchParams.get('score') ?? 82)
    const siteUrl = import.meta.env.SITE || 'https://vatsal.ca'
    const html = generateReadinessEmail({
      firstName: 'Vatsal',
      fullName: 'Vatsal Sharma',
      email: 'vatswork10@gmail.com',
      company: 'Alpha Capital',
      role: 'CTO / Quant Lead',
      roleTrack: 'tech',
      scorePercent: score,
      answers: score >= 60 ? [10, 6, 10, 8, 7] : [0, 2, 5, 0, 2],
      siteUrl,
    })
    return new Response(html, {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    })
  }

  return new Response(JSON.stringify({ error: 'Method Not Allowed' }), {
    status: 405,
    headers: { 'Content-Type': 'application/json' },
  })
}

export const POST: APIRoute = async (context) => {
  const { request, locals } = context
  const runtimeEnv = (locals as any).runtime?.env || (locals as any).env || {}

  let redis: Redis | null = null
  try {
    const upstashUrl = runtimeEnv.UPSTASH_REDIS_REST_URL || import.meta.env.UPSTASH_REDIS_REST_URL
    const upstashToken = runtimeEnv.UPSTASH_REDIS_REST_TOKEN || import.meta.env.UPSTASH_REDIS_REST_TOKEN
    if (upstashUrl && upstashToken) {
      redis = new Redis({ url: upstashUrl, token: upstashToken })
    }
  } catch (e) {}

  const BREVO_API_KEY = runtimeEnv.BREVO_API_KEY || import.meta.env.BREVO_API_KEY
  const NEWSLETTER_LIST_ID = Number(runtimeEnv.BREVO_LIST_ID || import.meta.env.BREVO_LIST_ID) || 2
  const READINESS_LIST_ID = Number(runtimeEnv.BREVO_READINESS_LIST_ID || import.meta.env.BREVO_READINESS_LIST_ID) || 0
  const SITE_URL = import.meta.env.SITE || 'https://vatsal.ca'

  if (!BREVO_API_KEY) {
    return new Response(JSON.stringify({ error: 'Server configuration error' }), {
      status: 500,
    })
  }

  try {
    const body = await request.json()
    const {
      email,
      fullName = '',
      company = 'Your Firm',
      role = '',
      roleTrack = 'business',
      scorePercent = 0,
      answers = [],
      source = 'Direct',
      path = '/',
    } = body

    if (!email) {
      return new Response(JSON.stringify({ error: 'Email is required' }), {
        status: 400,
      })
    }

    // Strict guard: Only trigger when all 5 readiness quiz questions have been completed
    if (!Array.isArray(answers) || answers.length < 5 || scorePercent === undefined || scorePercent === null) {
      return new Response(
        JSON.stringify({ error: 'Readiness assessment must be completed before generating a diagnostic report.' }),
        { status: 400 }
      )
    }

    // Disposable email guard
    const DISPOSABLE_DOMAINS = ['mailinator.com', 'temp-mail.org', '10minutemail.com']
    const domain = email.split('@')[1]
    if (domain && DISPOSABLE_DOMAINS.includes(domain.toLowerCase())) {
      return new Response(JSON.stringify({ error: 'Please use a permanent work email address' }), {
        status: 400,
      })
    }

    // Track readiness assessment completion & newsletter attribution separately in Redis
    if (redis) {
      try {
        await Promise.all([
          redis.incr('subs:total'),
          redis.incr('readiness:total'),
          redis.incr(`subs:source:ReadinessQuiz-${source.substring(0, 35)}`),
          redis.incr(`subs:page:${path.substring(0, 100)}`),
        ])
      } catch (e) {}
    }

    const nameParts = fullName.trim().split(/\s+/)
    const firstName = nameParts[0] || ''
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : ''

    // 1. Automatically subscribe lead to Brevo contacts list (and optional separate Readiness list if configured)
    const targetListIds = READINESS_LIST_ID > 0 && READINESS_LIST_ID !== NEWSLETTER_LIST_ID
      ? [NEWSLETTER_LIST_ID, READINESS_LIST_ID]
      : [NEWSLETTER_LIST_ID]

    await fetch('https://api.brevo.com/v3/contacts', {
      method: 'POST',
      headers: {
        'api-key': BREVO_API_KEY,
        'Content-Type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        email,
        attributes: {
          FIRSTNAME: firstName,
          LASTNAME: lastName,
        },
        listIds: targetListIds,
        updateEnabled: true,
      }),
    }).catch((err) => {
      console.error('Brevo contact sync error:', err)
    })

    // 2. Send dedicated Readiness Diagnostic Report + Readership Onboarding email (separate from standard welcome email)
    const numericScore = typeof scorePercent === 'number'
      ? scorePercent
      : parseInt(String(scorePercent).replace(/[^0-9]/g, ''), 10) || 0

    const emailParams = {
      firstName,
      fullName: fullName || email,
      email,
      company: company || 'Your Firm',
      role,
      roleTrack: (roleTrack === 'tech' ? 'tech' : 'business') as 'business' | 'tech',
      scorePercent: numericScore,
      answers: Array.isArray(answers) ? answers : [],
      siteUrl: SITE_URL,
    }

    const diagnosticHtml = generateReadinessEmail(emailParams)
    const subjectLine = numericScore >= 60
      ? `Diagnostic Report: ${emailParams.company}'s Readiness Score (${numericScore}%) & Next Steps`
      : `Diagnostic Report: ${emailParams.company}'s Engineering Readiness Score (${numericScore}%)`

    await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': BREVO_API_KEY,
        'Content-Type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        sender: {
          name: 'Vatsal Sharma',
          email: 'newsletter@vatsal.ca',
        },
        to: [{ email, name: fullName || email }],
        replyTo: {
          email: 'vatswork10@gmail.com',
          name: 'Vatsal Sharma',
        },
        tags: ['readiness-assessment'],
        subject: subjectLine,
        htmlContent: diagnosticHtml,
      }),
    }).catch((smtpErr) => {
      console.error('Failed to send readiness diagnostic email:', smtpErr)
    })

    // 3. Send internal lead alert notification to Vatsal
    const adminAlertHtml = generateLeadNotificationEmail({
      ...emailParams,
      source,
      path,
    })

    await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': BREVO_API_KEY,
        'Content-Type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        sender: {
          name: 'Vatsal.ca Readiness Quiz',
          email: 'newsletter@vatsal.ca',
        },
        to: [{ email: 'vatswork10@gmail.com', name: 'Vatsal Sharma' }],
        replyTo: {
          email,
          name: fullName || email,
        },
        tags: ['readiness-lead-alert'],
        subject: `[Readiness Lead] ${emailParams.company} — ${numericScore}% (${fullName || email})`,
        htmlContent: adminAlertHtml,
      }),
    }).catch(() => {})

    return new Response(
      JSON.stringify({
        message: 'Diagnostic report sent and subscribed successfully!',
        scorePercent: numericScore,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Readiness Assessment API Error:', error)
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
    })
  }
}
