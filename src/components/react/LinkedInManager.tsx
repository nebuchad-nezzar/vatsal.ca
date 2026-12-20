import React, { useEffect, useState, useCallback } from 'react'
import {
  Save,
  Clock,
  Send,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Calendar,
  Eye,
  Image as ImageIcon,
  MessageSquare,
} from 'lucide-react'
import type {
  LinkedInPost,
  LinkedInPostFormat,
  LinkedInPostStatus,
  LinkedInSlide,
} from '@/lib/linkedin-api'
import SocialAnalyticsPanel from './SocialAnalyticsPanel'

const STATUS_BADGE: Record<LinkedInPostStatus, string> = {
  draft: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
  scheduled: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  published: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  failed: 'bg-red-500/15 text-red-300 border-red-500/30',
}

const PILLAR_LABEL: Record<LinkedInPost['pillar'], string> = {
  'quant-research': 'Quant Research',
  'derivatives-risk': 'Derivatives & Risk',
  'macro-microstructure': 'Macro / Microstructure',
  'systems-ai': 'Systems & AI',
  'career-insight': 'Career / Aviation Edge',
}

function isoToLocalInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function LinkedInManager() {
  const [posts, setPosts] = useState<LinkedInPost[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [configured, setConfigured] = useState(false)
  const [missingKeys, setMissingKeys] = useState<string[]>([])
  const [filter, setFilter] = useState<'all' | LinkedInPostStatus>('all')
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null)
  const [metricsRefreshKey, setMetricsRefreshKey] = useState(0)

  // Composer state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [format, setFormat] = useState<LinkedInPostFormat>('text')
  const [pillar, setPillar] = useState<LinkedInPost['pillar']>('quant-research')
  const [body, setBody] = useState('')
  const [ctaLink, setCtaLink] = useState('')
  const [firstComment, setFirstComment] = useState('')
  const [imageNote, setImageNote] = useState('')
  const [scheduledLocal, setScheduledLocal] = useState('')
  const [slides, setSlides] = useState<LinkedInSlide[]>([])

  const loadPosts = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/linkedin/posts')
      const data = await res.json()
      if (!res.ok) {
        setBanner({ type: 'err', msg: data.error || 'Failed to load LinkedIn queue.' })
      } else {
        setPosts(data.posts || [])
      }
      setConfigured(Boolean(data.linkedInConfigured))
      setMissingKeys(data.missingKeys || [])
    } catch (err: any) {
      setBanner({ type: 'err', msg: err?.message || 'Network error loading LinkedIn queue.' })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadPosts()
  }, [loadPosts])

  const resetComposer = () => {
    setEditingId(null)
    setTitle('')
    setFormat('text')
    setPillar('quant-research')
    setBody('')
    setCtaLink('')
    setFirstComment('')
    setImageNote('')
    setScheduledLocal('')
    setSlides([])
  }

  const startEditing = (p: LinkedInPost) => {
    setEditingId(p.id)
    setTitle(p.title)
    setFormat(p.format)
    setPillar(p.pillar)
    setBody(p.body)
    setCtaLink(p.ctaLink || '')
    setFirstComment(p.firstComment || '')
    setImageNote(p.imageNote || '')
    setScheduledLocal(isoToLocalInput(p.scheduledFor))
    setSlides(p.slides || [])
    setBanner(null)
  }

  const savePost = async (targetStatus: 'draft' | 'scheduled'): Promise<LinkedInPost | null> => {
    if (!body.trim()) {
      setBanner({ type: 'err', msg: 'Write the LinkedIn post body before saving.' })
      return null
    }
    if (targetStatus === 'scheduled' && !scheduledLocal) {
      setBanner({ type: 'err', msg: 'Pick a date & time to schedule this brief.' })
      return null
    }

    const scheduledFor = scheduledLocal ? new Date(scheduledLocal).toISOString() : null
    setBusy(true)
    setBanner(null)
    try {
      const res = await fetch('/api/admin/linkedin/posts', {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          title: title.trim() || 'Untitled LinkedIn Brief',
          format,
          pillar,
          body,
          ctaLink: ctaLink.trim() || undefined,
          firstComment: firstComment.trim() || undefined,
          imageNote: imageNote.trim() || undefined,
          slides,
          status: targetStatus,
          scheduledFor,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setBanner({ type: 'err', msg: data.error || 'Could not save LinkedIn post.' })
        return null
      }
      const saved: LinkedInPost = data.post
      setPosts((prev) => {
        const exists = prev.some((x) => x.id === saved.id)
        if (exists) return prev.map((x) => (x.id === saved.id ? saved : x))
        return [saved, ...prev]
      })
      setEditingId(saved.id)
      setMetricsRefreshKey((k) => k + 1)
      setBanner({
        type: 'ok',
        msg:
          targetStatus === 'scheduled'
            ? `Scheduled "${saved.title}" for ${new Date(saved.scheduledFor!).toLocaleString()}.`
            : `Saved LinkedIn draft "${saved.title}".`,
      })
      return saved
    } catch (err: any) {
      setBanner({ type: 'err', msg: err?.message || 'Network error saving post.' })
      return null
    } finally {
      setBusy(false)
    }
  }

  const publishNow = async (postId: string) => {
    setBusy(true)
    setBanner(null)
    try {
      const res = await fetch('/api/admin/linkedin/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId }),
      })
      const data = await res.json()
      if (data.post) {
        setPosts((prev) => prev.map((x) => (x.id === data.post.id ? data.post : x)))
      }
      if (res.ok) {
        setBanner({ type: 'ok', msg: 'Published live to LinkedIn.' })
      } else {
        setBanner({ type: 'err', msg: data.error || 'LinkedIn publish failed.' })
      }
      setMetricsRefreshKey((k) => k + 1)
    } catch (err: any) {
      setBanner({ type: 'err', msg: err?.message || 'Network error publishing.' })
    } finally {
      setBusy(false)
    }
  }

  const handleSaveAndPublish = async () => {
    const saved = await savePost('draft')
    if (saved) await publishNow(saved.id)
  }

  const deletePost = async (id: string) => {
    if (!confirm('Delete this LinkedIn brief from the queue?')) return
    setBusy(true)
    try {
      const res = await fetch(`/api/admin/linkedin/posts?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        setPosts((prev) => prev.filter((p) => p.id !== id))
        if (editingId === id) resetComposer()
        setMetricsRefreshKey((k) => k + 1)
        setBanner({ type: 'ok', msg: 'Removed from LinkedIn queue.' })
      }
    } finally {
      setBusy(false)
    }
  }

  const addSlide = () => {
    if (slides.length >= 15) return
    setSlides((prev) => [
      ...prev,
      { id: `s-${Date.now()}-${prev.length}`, headline: '', body: '' },
    ])
  }

  // LinkedIn "see more" fold sits around ~210 characters on mobile/desktop
  const hookPreview = body.slice(0, 210)
  const hasFold = body.length > 210
  const filteredPosts = filter === 'all' ? posts : posts.filter((p) => p.status === filter)

  return (
    <div className="space-y-8">
      <SocialAnalyticsPanel channel="linkedin" refreshKey={metricsRefreshKey} />

      {/* Status Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0a0a0a] p-4">
        <div className="flex flex-wrap items-center gap-3">
          {configured ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-mono text-emerald-300">
              <CheckCircle2 className="size-3.5" /> LinkedIn API Connected
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/15 px-3 py-1 text-xs font-mono text-amber-300">
              <AlertTriangle className="size-3.5" /> Missing Secrets: {missingKeys.join(', ')}
            </span>
          )}
          <span className="text-xs font-mono text-muted-foreground">
            {posts.length} brief(s) in queue
          </span>
        </div>

        <button
          onClick={loadPosts}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-mono text-muted-foreground hover:text-foreground hover:bg-white/10 cursor-pointer w-fit"
        >
          <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {banner && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-mono ${
            banner.type === 'ok'
              ? 'border-emerald-500/30 bg-emerald-950/40 text-emerald-200'
              : 'border-red-500/30 bg-red-950/40 text-red-200'
          }`}
        >
          {banner.msg}
        </div>
      )}

      {/* Composer + Live Fold Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-white/10 bg-[#0a0a0a] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-foreground">
                {editingId ? 'Edit LinkedIn Brief' : 'Compose Institutional LinkedIn Brief'}
              </h2>
              <p className="text-xs text-muted-foreground">
                Lead with a counterintuitive empirical finding. Put the vatsal.ca link in the first comment to avoid feed throttling.
              </p>
            </div>
            {editingId && (
              <button
                onClick={resetComposer}
                className="text-xs font-mono text-muted-foreground hover:text-foreground underline cursor-pointer"
              >
                + New Brief
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Internal brief title..."
              className="md:col-span-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-violet-500/50"
            />
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as LinkedInPostFormat)}
              className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs font-mono text-foreground"
            >
              <option value="text">Text Brief (Highest Reach)</option>
              <option value="carousel_outline">Carousel / PDF Deck Outline</option>
              <option value="article_link">Article Link Card</option>
              <option value="poll">Desk Poll</option>
            </select>
            <select
              value={pillar}
              onChange={(e) => setPillar(e.target.value as LinkedInPost['pillar'])}
              className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs font-mono text-foreground"
            >
              {Object.entries(PILLAR_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-muted-foreground uppercase">Post Copy</span>
              <span
                className={
                  body.length > 3000
                    ? 'text-red-400'
                    : body.length > 2600
                      ? 'text-amber-400'
                      : 'text-muted-foreground'
                }
              >
                {body.length} / 3,000 chars
              </span>
            </div>
            <textarea
              rows={9}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={`Everyone braced for an August 2024 replay when the BoJ hiked to 1.50%...\n\nHere is what 2,250+ trading days of data actually show:`}
              className="w-full rounded-lg border border-white/10 bg-black/40 p-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-violet-500/50 leading-relaxed"
            />
          </div>

          {format === 'carousel_outline' && (
            <div className="rounded-xl border border-violet-500/20 bg-violet-950/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-violet-300 uppercase">
                  Carousel Slides ({slides.length}/15)
                </span>
                <button
                  type="button"
                  onClick={addSlide}
                  className="inline-flex items-center gap-1 rounded-md border border-violet-500/30 bg-violet-500/15 px-2.5 py-1 text-xs font-mono text-violet-200 cursor-pointer"
                >
                  <Plus className="size-3" /> Add Slide
                </button>
              </div>
              {slides.map((s, idx) => (
                <div key={s.id} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={s.headline}
                    onChange={(e) =>
                      setSlides((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, headline: e.target.value } : x)),
                      )
                    }
                    placeholder={`Slide ${idx + 1} headline`}
                    className="rounded-md border border-white/10 bg-black/40 px-2.5 py-1.5 text-xs text-foreground"
                  />
                  <input
                    type="text"
                    value={s.body}
                    onChange={(e) =>
                      setSlides((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, body: e.target.value } : x)),
                      )
                    }
                    placeholder="Chart / key takeaway"
                    className="sm:col-span-2 rounded-md border border-white/10 bg-black/40 px-2.5 py-1.5 text-xs text-foreground"
                  />
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-mono text-muted-foreground flex items-center gap-1">
                <MessageSquare className="size-3 text-violet-400" /> First Comment (link goes here)
              </label>
              <input
                type="text"
                value={firstComment}
                onChange={(e) => setFirstComment(e.target.value)}
                placeholder="Full study: https://vatsal.ca/blog/...?utm_source=linkedin"
                className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs font-mono text-foreground placeholder:text-muted-foreground/60"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-mono text-muted-foreground flex items-center gap-1">
                <ImageIcon className="size-3 text-violet-400" /> Chart / PDF Asset Note
              </label>
              <input
                type="text"
                value={imageNote}
                onChange={(e) => setImageNote(e.target.value)}
                placeholder="e.g., yc03_joint_tail_dependence.png"
                className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs font-mono text-foreground placeholder:text-muted-foreground/60"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1">
              <label className="text-[11px] font-mono text-muted-foreground flex items-center gap-1">
                <Calendar className="size-3" /> Schedule Window (Local)
              </label>
              <input
                type="datetime-local"
                value={scheduledLocal}
                onChange={(e) => setScheduledLocal(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-foreground"
              />
            </div>
            {format === 'article_link' && (
              <div className="space-y-1">
                <label className="text-[11px] font-mono text-muted-foreground">Article URL</label>
                <input
                  type="url"
                  value={ctaLink}
                  onChange={(e) => setCtaLink(e.target.value)}
                  placeholder="https://vatsal.ca/blog/..."
                  className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs font-mono text-foreground"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-white/10">
            <button
              type="button"
              disabled={busy || body.length > 3000}
              onClick={() => savePost('draft')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-mono text-foreground hover:bg-white/10 disabled:opacity-40 cursor-pointer"
            >
              <Save className="size-3.5" /> Save Draft
            </button>
            <button
              type="button"
              disabled={busy || body.length > 3000}
              onClick={() => savePost('scheduled')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-4 py-2 text-xs font-mono text-violet-200 hover:bg-violet-500/25 disabled:opacity-40 cursor-pointer"
            >
              <Clock className="size-3.5" /> Schedule
            </button>
            <button
              type="button"
              disabled={busy || body.length > 3000 || !configured}
              onClick={handleSaveAndPublish}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-mono text-white hover:bg-emerald-500 disabled:opacity-40 cursor-pointer"
            >
              <Send className="size-3.5" /> Publish Now
            </button>
          </div>
        </div>

        {/* Live "See More" Fold Simulator */}
        <div className="rounded-2xl border border-white/10 bg-[#0a0a0a] p-5 space-y-4 h-fit">
          <div className="flex items-center gap-2 text-xs font-mono text-violet-300 uppercase">
            <Eye className="size-3.5" /> Feed Fold Preview (~210 chars)
          </div>

          <div className="rounded-xl border border-white/10 bg-zinc-950 p-4 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-full bg-gradient-to-br from-amber-400/30 to-violet-500/30 border border-white/15 flex items-center justify-center text-xs font-bold text-foreground">
                VS
              </div>
              <div>
                <div className="text-xs font-semibold text-foreground">Vatsal Sharma</div>
                <div className="text-[10px] text-muted-foreground">
                  Quantitative Developer & Derivatives Risk
                </div>
              </div>
            </div>

            <div className="text-xs text-zinc-200 whitespace-pre-wrap leading-relaxed">
              {body.trim() ? (
                <>
                  {hookPreview}
                  {hasFold && (
                    <span className="text-zinc-500 font-medium"> …see more</span>
                  )}
                </>
              ) : (
                <span className="text-zinc-600 italic">
                  Your opening 210 characters decide whether PMs and MDs click “see more.”
                </span>
              )}
            </div>

            {imageNote && (
              <div className="rounded-lg border border-dashed border-violet-500/30 bg-violet-500/5 px-3 py-2 text-[10px] font-mono text-violet-300">
                Attachment: {imageNote}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3 text-[11px] font-mono text-muted-foreground space-y-1">
            <div className="text-foreground font-semibold">Hook Checklist</div>
            <div>• First 2 lines state a sharp claim or number</div>
            <div>• Zero external URL in the main post body</div>
            <div>• One counterintuitive desk takeaway</div>
            <div>• Best window: Tue–Thu 7:45–9:15 AM ET</div>
          </div>
        </div>
      </div>

      {/* Queue List */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-foreground">LinkedIn Queue</h3>
          <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 p-1">
            {(['all', 'draft', 'scheduled', 'published', 'failed'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono capitalize cursor-pointer ${
                  filter === f ? 'bg-white/15 text-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="rounded-xl border border-white/10 bg-[#0a0a0a] p-8 text-center text-xs font-mono text-muted-foreground">
            Loading LinkedIn queue...
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#0a0a0a] p-8 text-center text-xs font-mono text-muted-foreground">
            No LinkedIn briefs in this view yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredPosts.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-white/10 bg-[#0a0a0a] p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">{p.title}</span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-mono uppercase ${STATUS_BADGE[p.status]}`}
                      >
                        {p.status}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-muted-foreground">
                      {PILLAR_LABEL[p.pillar]} • {p.format.replace('_', ' ')}
                      {p.scheduledFor
                        ? ` • ${new Date(p.scheduledFor).toLocaleString()}`
                        : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => startEditing(p)}
                      className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-mono text-foreground hover:bg-white/10 cursor-pointer"
                    >
                      Edit
                    </button>
                    {p.status !== 'published' && (
                      <button
                        onClick={() => publishNow(p.id)}
                        disabled={busy || !configured}
                        className="rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-xs font-mono text-emerald-200 disabled:opacity-40 cursor-pointer"
                      >
                        Post
                      </button>
                    )}
                    <button
                      onClick={() => deletePost(p.id)}
                      disabled={busy}
                      className="rounded-md border border-red-500/25 bg-red-500/10 p-1.5 text-red-300 cursor-pointer"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-zinc-300 whitespace-pre-wrap line-clamp-4 leading-relaxed">
                  {p.body}
                </p>
                {p.firstComment && (
                  <div className="text-[11px] font-mono text-violet-300/80 border-t border-white/5 pt-2 truncate">
                    1st comment: {p.firstComment}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
