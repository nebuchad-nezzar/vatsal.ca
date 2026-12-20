import React, { useEffect, useState, useCallback } from 'react'
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Send,
  Calendar,
  Clock,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  MessageSquarePlus,
  Image as ImageIcon,
  Play,
} from 'lucide-react'
import type { SocialThread, ThreadPost, ThreadStatus } from '@/lib/x-api'
import SocialAnalyticsPanel from './SocialAnalyticsPanel'

const STATUS_BADGE: Record<ThreadStatus, string> = {
  draft: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
  scheduled: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  partial: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  published: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  failed: 'bg-red-500/15 text-red-300 border-red-500/30',
}

function makeEmptyPost(index = 0): ThreadPost {
  return {
    id: `p-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    text: '',
    imageNote: '',
  }
}

function isoToLocalInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function XThreadManager() {
  const [threads, setThreads] = useState<SocialThread[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [xConfigured, setXConfigured] = useState(false)
  const [missingXKeys, setMissingXKeys] = useState<string[]>([])
  const [filter, setFilter] = useState<'all' | ThreadStatus>('all')
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null)

  // Editor state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [scheduledLocal, setScheduledLocal] = useState('')
  const [posts, setPosts] = useState<ThreadPost[]>([makeEmptyPost(0)])

  // Follow-up reply composer for already-published threads
  const [replyTextByThread, setReplyTextByThread] = useState<Record<string, string>>({})
  const [replyTargetByThread, setReplyTargetByThread] = useState<Record<string, string>>({})

  const loadThreads = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/x/threads')
      const data = await res.json()
      if (!res.ok) {
        setBanner({ type: 'err', msg: data.error || 'Failed to load queue.' })
      } else {
        setThreads(data.threads || [])
      }
      setXConfigured(Boolean(data.xConfigured))
      setMissingXKeys(data.missingXKeys || [])
    } catch (err: any) {
      setBanner({ type: 'err', msg: err?.message || 'Network error loading queue.' })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadThreads()
  }, [loadThreads])

  const resetComposer = () => {
    setEditingId(null)
    setTitle('')
    setScheduledLocal('')
    setPosts([makeEmptyPost(0)])
  }

  const startEditing = (thread: SocialThread) => {
    setEditingId(thread.id)
    setTitle(thread.title)
    setScheduledLocal(isoToLocalInput(thread.scheduledFor))
    setPosts(thread.posts.map((p) => ({ ...p, imageNote: p.imageNote || '' })))
    setBanner(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const updatePost = (idx: number, patch: Partial<ThreadPost>) => {
    setPosts((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)))
  }

  const addReply = () => {
    if (posts.length >= 25) return
    setPosts((prev) => [...prev, makeEmptyPost(prev.length)])
  }

  const removeReply = (idx: number) => {
    if (posts.length <= 1) return
    if (posts[idx]?.tweetId) return
    setPosts((prev) => prev.filter((_, i) => i !== idx))
  }

  const moveReply = (idx: number, dir: -1 | 1) => {
    const target = idx + dir
    if (target < 0 || target >= posts.length) return
    if (posts[idx]?.tweetId || posts[target]?.tweetId) return
    setPosts((prev) => {
      const next = [...prev]
      const tmp = next[idx]
      next[idx] = next[target]
      next[target] = tmp
      return next
    })
  }

  const saveThread = async (targetStatus: 'draft' | 'scheduled'): Promise<SocialThread | null> => {
    const cleanTitle = title.trim() || 'Untitled Thread'
    const cleanPosts = posts.map((p) => ({
      ...p,
      text: p.text,
      imageNote: p.imageNote?.trim() || undefined,
    }))

    if (cleanPosts.some((p) => !p.text.trim())) {
      setBanner({ type: 'err', msg: 'Every post/reply in the thread needs text before saving.' })
      return null
    }

    if (targetStatus === 'scheduled' && !scheduledLocal) {
      setBanner({ type: 'err', msg: 'Pick a date & time to schedule this thread.' })
      return null
    }

    const scheduledFor = scheduledLocal ? new Date(scheduledLocal).toISOString() : null

    setBusy(true)
    setBanner(null)
    try {
      const res = await fetch('/api/admin/x/threads', {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          title: cleanTitle,
          status: targetStatus,
          scheduledFor,
          posts: cleanPosts,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setBanner({ type: 'err', msg: data.error || 'Could not save thread.' })
        return null
      }

      const saved: SocialThread = data.thread
      setThreads((prev) => {
        const exists = prev.some((t) => t.id === saved.id)
        if (exists) return prev.map((t) => (t.id === saved.id ? saved : t))
        return [saved, ...prev]
      })
      setEditingId(saved.id)
      setBanner({
        type: 'ok',
        msg:
          targetStatus === 'scheduled'
            ? `Scheduled "${saved.title}" for ${new Date(saved.scheduledFor!).toLocaleString()}.`
            : `Saved draft "${saved.title}".`,
      })
      return saved
    } catch (err: any) {
      setBanner({ type: 'err', msg: err?.message || 'Network error saving thread.' })
      return null
    } finally {
      setBusy(false)
    }
  }

  const publishThread = async (threadId: string) => {
    setBusy(true)
    setBanner(null)
    try {
      const res = await fetch('/api/admin/x/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ threadId }),
      })
      const data = await res.json()
      if (data.thread) {
        setThreads((prev) => prev.map((t) => (t.id === data.thread.id ? data.thread : t)))
        if (editingId === data.thread.id) {
          setPosts(data.thread.posts.map((p: ThreadPost) => ({ ...p, imageNote: p.imageNote || '' })))
        }
      }
      if (res.ok && data.thread?.status === 'published') {
        setBanner({ type: 'ok', msg: `Published all ${data.thread.posts.length} posts in thread.` })
      } else {
        setBanner({
          type: 'err',
          msg: data.thread?.error || data.error || 'Publish stopped early.',
        })
      }
    } catch (err: any) {
      setBanner({ type: 'err', msg: err?.message || 'Network error publishing thread.' })
    } finally {
      setBusy(false)
    }
  }

  const handleSaveAndPostNow = async () => {
    const saved = await saveThread('draft')
    if (saved) await publishThread(saved.id)
  }

  const deleteThread = async (id: string) => {
    if (!confirm('Delete this thread from the queue? (Already-published tweets on X stay live.)')) {
      return
    }
    setBusy(true)
    try {
      const res = await fetch(`/api/admin/x/threads?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        setThreads((prev) => prev.filter((t) => t.id !== id))
        if (editingId === id) resetComposer()
        setBanner({ type: 'ok', msg: 'Removed thread from queue.' })
      } else {
        const data = await res.json()
        setBanner({ type: 'err', msg: data.error || 'Failed to delete.' })
      }
    } finally {
      setBusy(false)
    }
  }

  const appendFollowUpReply = async (thread: SocialThread) => {
    const text = (replyTextByThread[thread.id] || '').trim()
    if (!text) return
    const targetTweetId = replyTargetByThread[thread.id] || undefined

    setBusy(true)
    setBanner(null)
    try {
      const res = await fetch('/api/admin/x/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          threadId: thread.id,
          appendText: text,
          replyToTweetId: targetTweetId,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setBanner({ type: 'err', msg: data.error || 'Failed to post follow-up reply.' })
        return
      }
      setThreads((prev) => prev.map((t) => (t.id === data.thread.id ? data.thread : t)))
      setReplyTextByThread((prev) => ({ ...prev, [thread.id]: '' }))
      setBanner({ type: 'ok', msg: 'Follow-up reply posted to thread on X.' })
    } catch (err: any) {
      setBanner({ type: 'err', msg: err?.message || 'Network error posting reply.' })
    } finally {
      setBusy(false)
    }
  }

  const runDueNow = async () => {
    setBusy(true)
    setBanner(null)
    try {
      const res = await fetch('/api/admin/x/run-due', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) {
        setBanner({ type: 'err', msg: data.error || 'Failed to run due queue.' })
        return
      }
      setBanner({
        type: 'ok',
        msg:
          data.dueCount === 0
            ? 'No scheduled threads are due right now.'
            : `Processed ${data.dueCount} due thread(s).`,
      })
      await loadThreads()
    } finally {
      setBusy(false)
    }
  }

  const filteredThreads =
    filter === 'all' ? threads : threads.filter((t) => t.status === filter)

  const overLimit = posts.some((p) => p.text.length > 280)

  return (
    <div className="space-y-8">
      <SocialAnalyticsPanel channel="x" refreshKey={threads.length} />

      {/* Status Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0a0a0a] p-4">
        <div className="flex items-center gap-3">
          {xConfigured ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-mono text-emerald-300">
              <CheckCircle2 className="size-3.5" /> X API Connected
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/15 px-3 py-1 text-xs font-mono text-amber-300">
              <AlertTriangle className="size-3.5" /> Missing Secrets: {missingXKeys.join(', ')}
            </span>
          )}
          <span className="text-xs text-muted-foreground font-mono">
            {threads.length} thread(s) in queue
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={runDueNow}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 text-xs font-mono text-sky-300 hover:bg-sky-500/20 disabled:opacity-50 cursor-pointer"
          >
            <Play className="size-3.5" /> Run Due Now
          </button>
          <button
            onClick={loadThreads}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-mono text-muted-foreground hover:text-foreground hover:bg-white/10 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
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

      {/* Thread Composer */}
      <div className="rounded-2xl border border-white/10 bg-[#0a0a0a] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              {editingId ? 'Edit Thread & Replies' : 'Compose X Thread'}
            </h2>
            <p className="text-xs text-muted-foreground">
              Build Post 1 and chain every reply in order. Posted replies keep their live X tweet IDs.
            </p>
          </div>
          {editingId && (
            <button
              onClick={resetComposer}
              className="text-xs font-mono text-muted-foreground hover:text-foreground underline cursor-pointer w-fit"
            >
              + New Blank Thread
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 space-y-1.5">
            <label className="block text-xs font-mono text-muted-foreground uppercase">
              Thread Label
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., BoJ 1.50% Hike — Joint Tail Thread"
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-sky-500/50"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-mono text-muted-foreground uppercase flex items-center gap-1.5">
              <Calendar className="size-3" /> Schedule (Local Time)
            </label>
            <input
              type="datetime-local"
              value={scheduledLocal}
              onChange={(e) => setScheduledLocal(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-foreground focus:outline-none focus:border-sky-500/50"
            />
          </div>
        </div>

        {/* Ordered Reply Cards */}
        <div className="space-y-3">
          {posts.map((post, idx) => {
            const len = post.text.length
            const countColor =
              len > 280
                ? 'text-red-400'
                : len > 250
                  ? 'text-amber-400'
                  : 'text-muted-foreground'
            const isLocked = Boolean(post.tweetId)

            return (
              <div
                key={post.id}
                className={`rounded-xl border p-4 space-y-3 ${
                  isLocked
                    ? 'border-emerald-500/25 bg-emerald-950/10'
                    : post.error
                      ? 'border-red-500/30 bg-red-950/10'
                      : 'border-white/10 bg-white/[0.03]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center justify-center rounded-md bg-white/10 px-2 py-0.5 text-xs font-mono text-foreground">
                      {idx === 0 ? 'Post 1' : `Reply ${idx + 1}`}
                    </span>
                    {isLocked && (
                      <a
                        href={`https://x.com/i/web/status/${post.tweetId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-300 hover:underline"
                      >
                        Live on X <ExternalLink className="size-3" />
                      </a>
                    )}
                    {post.error && (
                      <span className="text-[11px] font-mono text-red-300 truncate max-w-xs">
                        {post.error}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className={`text-xs font-mono mr-2 ${countColor}`}>
                      {len}/280
                    </span>
                    {!isLocked && (
                      <>
                        <button
                          type="button"
                          onClick={() => moveReply(idx, -1)}
                          disabled={idx === 0 || Boolean(posts[idx - 1]?.tweetId)}
                          className="p-1 rounded hover:bg-white/10 text-muted-foreground hover:text-foreground disabled:opacity-30 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveReply(idx, 1)}
                          disabled={idx === posts.length - 1 || Boolean(posts[idx + 1]?.tweetId)}
                          className="p-1 rounded hover:bg-white/10 text-muted-foreground hover:text-foreground disabled:opacity-30 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeReply(idx)}
                          disabled={posts.length <= 1}
                          className="p-1 rounded hover:bg-red-500/20 text-muted-foreground hover:text-red-300 disabled:opacity-30 cursor-pointer"
                          title="Delete reply"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <textarea
                  rows={4}
                  value={post.text}
                  disabled={isLocked}
                  onChange={(e) => updatePost(idx, { text: e.target.value })}
                  placeholder={
                    idx === 0
                      ? 'Hook + punchline + key numbers (avoid external links here)...'
                      : 'Next reply in the thread...'
                  }
                  className="w-full rounded-lg border border-white/10 bg-black/40 p-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-sky-500/50 disabled:opacity-60 font-sans leading-relaxed"
                />

                <div className="flex items-center gap-2">
                  <ImageIcon className="size-3.5 text-muted-foreground shrink-0" />
                  <input
                    type="text"
                    value={post.imageNote || ''}
                    disabled={isLocked}
                    onChange={(e) => updatePost(idx, { imageNote: e.target.value })}
                    placeholder="Optional image asset note (e.g., yc03_joint_tail_dependence.png)"
                    className="w-full rounded-md border border-white/10 bg-black/30 px-2.5 py-1.5 text-xs font-mono text-muted-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-sky-500/40 disabled:opacity-60"
                  />
                </div>
              </div>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={addReply}
            disabled={posts.length >= 25}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-mono text-foreground hover:bg-white/10 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="size-3.5" /> Add Reply ({posts.length}/25)
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || overLimit}
              onClick={() => saveThread('draft')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-mono text-foreground hover:bg-white/10 disabled:opacity-40 cursor-pointer"
            >
              <Save className="size-3.5" /> Save Draft
            </button>
            <button
              type="button"
              disabled={busy || overLimit}
              onClick={() => saveThread('scheduled')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-4 py-2 text-xs font-mono text-sky-200 hover:bg-sky-500/25 disabled:opacity-40 cursor-pointer"
            >
              <Clock className="size-3.5" /> Schedule Thread
            </button>
            <button
              type="button"
              disabled={busy || overLimit || !xConfigured}
              onClick={handleSaveAndPostNow}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-mono text-white hover:bg-emerald-500 disabled:opacity-40 cursor-pointer"
            >
              <Send className="size-3.5" /> Post Now
            </button>
          </div>
        </div>
      </div>

      {/* Queue List */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-foreground">Thread Queue & Reply Manager</h3>
          <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 p-1">
            {(['all', 'draft', 'scheduled', 'partial', 'published', 'failed'] as const).map(
              (f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-2.5 py-1 rounded-md text-xs font-mono capitalize cursor-pointer transition-colors ${
                    filter === f
                      ? 'bg-white/15 text-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {f}
                </button>
              ),
            )}
          </div>
        </div>

        {loading ? (
          <div className="rounded-xl border border-white/10 bg-[#0a0a0a] p-8 text-center text-xs font-mono text-muted-foreground">
            Loading queue...
          </div>
        ) : filteredThreads.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#0a0a0a] p-8 text-center text-xs font-mono text-muted-foreground">
            No threads in this view yet. Compose one above to get started.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredThreads.map((thread) => {
              const postedPosts = thread.posts.filter((p) => Boolean(p.tweetId))
              const canAppend = postedPosts.length > 0 && xConfigured
              const hasUnposted = thread.posts.some((p) => !p.tweetId)

              return (
                <div
                  key={thread.id}
                  className="rounded-xl border border-white/10 bg-[#0a0a0a] p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-foreground">
                          {thread.title}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-mono uppercase ${STATUS_BADGE[thread.status]}`}
                        >
                          {thread.status}
                        </span>
                        <span className="text-[11px] font-mono text-muted-foreground">
                          {postedPosts.length}/{thread.posts.length} posted
                        </span>
                      </div>
                      <p className="text-xs font-mono text-muted-foreground">
                        {thread.scheduledFor
                          ? `Scheduled: ${new Date(thread.scheduledFor).toLocaleString()}`
                          : `Updated: ${new Date(thread.updatedAt).toLocaleString()}`}
                      </p>
                      {thread.error && (
                        <p className="text-xs font-mono text-red-300">{thread.error}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => startEditing(thread)}
                        className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-mono text-foreground hover:bg-white/10 cursor-pointer"
                      >
                        Edit
                      </button>
                      {hasUnposted && (
                        <button
                          onClick={() => publishThread(thread.id)}
                          disabled={busy || !xConfigured}
                          className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-mono text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40 cursor-pointer"
                        >
                          {postedPosts.length > 0 ? 'Resume Thread' : 'Publish Now'}
                        </button>
                      )}
                      <button
                        onClick={() => deleteThread(thread.id)}
                        disabled={busy}
                        className="rounded-lg border border-red-500/25 bg-red-500/10 px-2.5 py-1.5 text-xs font-mono text-red-300 hover:bg-red-500/20 disabled:opacity-40 cursor-pointer"
                        title="Delete thread"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Preview each reply in the chain */}
                  <div className="space-y-2 pl-3 border-l border-white/10">
                    {thread.posts.map((p, i) => (
                      <div key={p.id} className="text-xs space-y-1">
                        <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
                          <span>{i === 0 ? 'Post 1' : `Reply ${i + 1}`}</span>
                          {p.imageNote && (
                            <span className="text-sky-300/80">[{p.imageNote}]</span>
                          )}
                          {p.tweetId && (
                            <a
                              href={`https://x.com/i/web/status/${p.tweetId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-emerald-300 hover:underline"
                            >
                              {p.tweetId} <ExternalLink className="size-2.5" />
                            </a>
                          )}
                        </div>
                        <p className="text-zinc-300 whitespace-pre-wrap leading-relaxed">
                          {p.text}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Append a live follow-up reply inside the thread */}
                  {postedPosts.length > 0 && (
                    <div className="pt-3 border-t border-white/10 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-mono text-muted-foreground flex items-center gap-1.5">
                          <MessageSquarePlus className="size-3.5 text-sky-400" />
                          Post follow-up reply to this thread
                        </label>
                        <select
                          value={replyTargetByThread[thread.id] || ''}
                          onChange={(e) =>
                            setReplyTargetByThread((prev) => ({
                              ...prev,
                              [thread.id]: e.target.value,
                            }))
                          }
                          className="rounded-md border border-white/10 bg-black/50 px-2 py-1 text-[11px] font-mono text-muted-foreground"
                        >
                          <option value="">Reply to latest post in thread</option>
                          {postedPosts.map((pp, idx) => (
                            <option key={pp.tweetId} value={pp.tweetId}>
                              Reply to #{idx + 1} ({pp.tweetId})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={replyTextByThread[thread.id] || ''}
                          onChange={(e) =>
                            setReplyTextByThread((prev) => ({
                              ...prev,
                              [thread.id]: e.target.value,
                            }))
                          }
                          placeholder="Add an update, link, or follow-up note..."
                          className="flex-1 rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-sky-500/50"
                        />
                        <button
                          onClick={() => appendFollowUpReply(thread)}
                          disabled={
                            busy ||
                            !canAppend ||
                            !(replyTextByThread[thread.id] || '').trim() ||
                            (replyTextByThread[thread.id] || '').length > 280
                          }
                          className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-mono text-white hover:bg-sky-500 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                        >
                          Send Reply
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
