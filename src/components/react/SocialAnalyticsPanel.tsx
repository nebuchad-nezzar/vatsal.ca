import React, { useEffect, useState } from 'react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'
import { Activity, TrendingUp, Users, Layers, Clock, ArrowRight } from 'lucide-react'

interface SocialMetricsResponse {
  siteTotals: { visits: number; subscribers: number }
  referrals: {
    x: number
    linkedin: number
    other: number
    daily: Array<{ date: string; x: number; linkedin: number; other: number }>
  }
  subscribers: { x: number; linkedin: number; other: number }
  xQueue: {
    totalThreads: number
    published: number
    scheduled: number
    draft: number
    partial: number
    failed: number
    totalReplies: number
    postedReplies: number
    avgHookChars: number
  }
  linkedInQueue: {
    totalPosts: number
    published: number
    scheduled: number
    draft: number
    failed: number
    avgChars: number
  }
}

// Institutional quant/macro desk engagement benchmark by hour (ET)
const DESK_WINDOW_X = [
  { hour: '6a', score: 38 },
  { hour: '7a', score: 66 },
  { hour: '8a', score: 94 },
  { hour: '9a', score: 88 },
  { hour: '11a', score: 54 },
  { hour: '12p', score: 62 },
  { hour: '2p', score: 49 },
  { hour: '4p', score: 86 },
  { hour: '5p', score: 79 },
  { hour: '7p', score: 45 },
  { hour: '9p', score: 31 },
  { hour: '11p', score: 14 },
]

const DESK_WINDOW_LINKEDIN = [
  { hour: '6a', score: 34 },
  { hour: '7a', score: 78 },
  { hour: '8a', score: 96 },
  { hour: '9a', score: 91 },
  { hour: '10a', score: 72 },
  { hour: '12p', score: 84 },
  { hour: '2p', score: 58 },
  { hour: '4p', score: 64 },
  { hour: '5p', score: 55 },
  { hour: '7p', score: 29 },
  { hour: '9p', score: 18 },
  { hour: '11p', score: 8 },
]

const PIE_COLORS = ['#10b981', '#0ea5e9', '#71717a', '#f59e0b', '#ef4444']

export default function SocialAnalyticsPanel({
  channel,
  refreshKey = 0,
}: {
  channel: 'x' | 'linkedin'
  refreshKey?: number
}) {
  const [metrics, setMetrics] = useState<SocialMetricsResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    fetch('/api/admin/social-metrics')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setMetrics(d)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [refreshKey])

  const isX = channel === 'x'
  const accent = isX ? '#38bdf8' : '#a78bfa'
  const accentSoft = isX ? 'rgba(56,189,248,0.18)' : 'rgba(167,139,250,0.18)'
  const label = isX ? 'X (@vats360)' : 'LinkedIn (/in/vats1910)'

  const totalRef = metrics
    ? metrics.referrals.x + metrics.referrals.linkedin + metrics.referrals.other
    : 0
  const channelRef = metrics
    ? isX
      ? metrics.referrals.x
      : metrics.referrals.linkedin
    : 0
  const sharePct = totalRef > 0 ? ((channelRef / totalRef) * 100).toFixed(1) : '0.0'
  const channelSubs = metrics
    ? isX
      ? metrics.subscribers.x
      : metrics.subscribers.linkedin
    : 0

  const pipelineData = metrics
    ? isX
      ? [
          { name: 'Published', value: metrics.xQueue.published },
          { name: 'Scheduled', value: metrics.xQueue.scheduled },
          { name: 'Draft', value: metrics.xQueue.draft },
          { name: 'Partial', value: metrics.xQueue.partial },
          { name: 'Failed', value: metrics.xQueue.failed },
        ]
      : [
          { name: 'Published', value: metrics.linkedInQueue.published },
          { name: 'Scheduled', value: metrics.linkedInQueue.scheduled },
          { name: 'Draft', value: metrics.linkedInQueue.draft },
          { name: 'Failed', value: metrics.linkedInQueue.failed },
        ]
    : []

  const nonZeroPipeline = pipelineData.filter((d) => d.value > 0)
  const displayPipeline =
    nonZeroPipeline.length > 0 ? nonZeroPipeline : [{ name: 'Empty', value: 1 }]

  const dailyData = metrics?.referrals.daily || []
  const deskWindows = isX ? DESK_WINDOW_X : DESK_WINDOW_LINKEDIN

  return (
    <div className="space-y-6">
      {/* Header badge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="space-y-1">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-mono ${
              isX
                ? 'border-sky-500/30 bg-sky-500/10 text-sky-300'
                : 'border-violet-500/30 bg-violet-500/10 text-violet-300'
            }`}
          >
            <Activity className="size-3" /> {label} Intelligence & Telemetry
          </span>
          <h3 className="text-xl font-bold text-foreground">
            {isX ? 'X Distribution & Thread Performance' : 'LinkedIn Authority & Reach Cockpit'}
          </h3>
        </div>
        <span className="text-[11px] font-mono text-muted-foreground">
          {loading ? 'Syncing Redis telemetry...' : 'Live Redis + Benchmark Curves'}
        </span>
      </div>

      {/* 5-Card KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0a0a0a] p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground uppercase">
            <span>Channel Referrals</span>
            <TrendingUp className="size-3.5 text-sky-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-foreground">
            {channelRef.toLocaleString()}
          </div>
          <p className="text-[11px] text-muted-foreground">Tracked visits to vatsal.ca</p>
        </div>

        <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0a0a0a] p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground uppercase">
            <span>Referral Share</span>
            <span className="text-emerald-400 font-bold">%</span>
          </div>
          <div className="text-2xl font-bold font-mono text-foreground">{sharePct}%</div>
          <p className="text-[11px] text-muted-foreground">Of {totalRef.toLocaleString()} referrals</p>
        </div>

        <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0a0a0a] p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground uppercase">
            <span>Attributed Subs</span>
            <Users className="size-3.5 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-foreground">
            {channelSubs.toLocaleString()}
          </div>
          <p className="text-[11px] text-muted-foreground">
            Of {(metrics?.siteTotals.subscribers || 0).toLocaleString()} total
          </p>
        </div>

        <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0a0a0a] p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground uppercase">
            <span>{isX ? 'Thread Replies' : 'Active Queue'}</span>
            <Layers className="size-3.5 text-violet-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-foreground">
            {isX
              ? `${metrics?.xQueue.postedReplies || 0}/${metrics?.xQueue.totalReplies || 0}`
              : (metrics?.linkedInQueue.scheduled || 0) + (metrics?.linkedInQueue.draft || 0)}
          </div>
          <p className="text-[11px] text-muted-foreground">
            {isX ? 'Posted / total chain items' : 'Scheduled + Draft briefs'}
          </p>
        </div>

        <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0a0a0a] p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground uppercase">
            <span>{isX ? 'Avg Hook Length' : 'Avg Brief Length'}</span>
            <Clock className="size-3.5 text-amber-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-foreground">
            {isX
              ? `${metrics?.xQueue.avgHookChars || 0}`
              : `${metrics?.linkedInQueue.avgChars || 0}`}
          </div>
          <p className="text-[11px] text-muted-foreground">
            {isX ? 'chars (target ≤ 240)' : 'chars (fold ≈ 210)'}
          </p>
        </div>
      </div>

      {/* Main Chart Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 14-day Referral Trajectory */}
        <div className="lg:col-span-2 rounded-xl border border-white/10 bg-[#0a0a0a] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-semibold text-foreground">
                14-Day Inbound Referral Trajectory (Live)
              </h4>
              <p className="text-xs text-muted-foreground">
                Daily visits driven from X (`t.co`/`x.com`) vs. LinkedIn (`linkedin.com`)
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono">
              <span className="flex items-center gap-1.5 text-sky-300">
                <span className="size-2 rounded-full bg-sky-400" /> X
              </span>
              <span className="flex items-center gap-1.5 text-violet-300">
                <span className="size-2 rounded-full bg-violet-400" /> LinkedIn
              </span>
            </div>
          </div>

          <div className="h-56 w-full">
            {dailyData.length === 0 ? (
              <div className="h-full flex items-center justify-center rounded-lg border border-dashed border-white/10 text-xs font-mono text-muted-foreground text-center px-4">
                No daily referral buckets recorded yet. Once visitors click UTM or social links, they plot here automatically.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id={`gradX-${channel}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id={`gradLI-${channel}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#a78bfa" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#a78bfa" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="date" stroke="#71717a" fontSize={11} tickLine={false} />
                  <YAxis stroke="#71717a" fontSize={11} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#09090b',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontFamily: 'monospace',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="x"
                    name="X Referrals"
                    stroke="#38bdf8"
                    strokeWidth={2}
                    fill={`url(#gradX-${channel})`}
                  />
                  <Area
                    type="monotone"
                    dataKey="linkedin"
                    name="LinkedIn Referrals"
                    stroke="#a78bfa"
                    strokeWidth={2}
                    fill={`url(#gradLI-${channel})`}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Queue Status Donut */}
        <div className="rounded-xl border border-white/10 bg-[#0a0a0a] p-5 space-y-4">
          <div>
            <h4 className="text-sm font-semibold text-foreground">Content Pipeline Mix</h4>
            <p className="text-xs text-muted-foreground">Live queue status breakdown</p>
          </div>

          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={displayPipeline}
                  cx="50%"
                  cy="50%"
                  innerRadius={44}
                  outerRadius={68}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {displayPipeline.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={
                        nonZeroPipeline.length > 0
                          ? PIE_COLORS[idx % PIE_COLORS.length]
                          : '#27272a'
                      }
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#09090b',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontFamily: 'monospace',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono">
            {pipelineData.map((d, idx) => (
              <div key={d.name} className="flex items-center justify-between px-2 py-1 rounded bg-white/[0.03]">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  {d.name}
                </span>
                <span className="text-foreground font-bold">{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Second Row: Desk Timing Windows + 3-Channel Flywheel Diagram */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-white/10 bg-[#0a0a0a] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-foreground">
                Institutional Desk Attention Window (ET)
              </h4>
              <p className="text-xs text-muted-foreground">
                Benchmark index — avoid 10 PM–6 AM dead zones (e.g. Fri 11:12 PM)
              </p>
            </div>
            <span className="text-[10px] font-mono uppercase rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-300 px-2 py-0.5">
              Benchmark
            </span>
          </div>

          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deskWindows} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="hour" stroke="#71717a" fontSize={10} tickLine={false} />
                <YAxis stroke="#71717a" fontSize={10} tickLine={false} domain={[0, 100]} />
                <Tooltip
                  cursor={{ fill: accentSoft }}
                  contentStyle={{
                    backgroundColor: '#09090b',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontFamily: 'monospace',
                  }}
                />
                <Bar dataKey="score" name="Desk Attention Score" fill={accent} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Visual Architecture Diagram: 3-Channel Authority Flywheel */}
        <div className="rounded-xl border border-white/10 bg-[#0a0a0a] p-5 space-y-4 flex flex-col justify-between">
          <div>
            <h4 className="text-sm font-semibold text-foreground">
              Quant Authority Flywheel Architecture
            </h4>
            <p className="text-xs text-muted-foreground">
              One flagship study fuels all three distribution engines systematically
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 space-y-1">
              <div className="text-[10px] font-mono uppercase text-amber-300">1. Vault</div>
              <div className="text-xs font-semibold text-foreground">vatsal.ca Memo</div>
              <div className="text-[10px] text-muted-foreground leading-snug">
                Empirical data, code, charts & methodology
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className={`rounded-lg border p-2.5 ${isX ? 'border-sky-400/60 bg-sky-500/10' : 'border-white/10 bg-white/[0.03]'}`}>
                <div className="text-[10px] font-mono uppercase text-sky-300">2a. X Thread</div>
                <div className="text-[10px] text-muted-foreground">Chart hook → reply link</div>
              </div>
              <div className={`rounded-lg border p-2.5 ${!isX ? 'border-violet-400/60 bg-violet-500/10' : 'border-white/10 bg-white/[0.03]'}`}>
                <div className="text-[10px] font-mono uppercase text-violet-300">2b. LinkedIn</div>
                <div className="text-[10px] text-muted-foreground">PM/MD brief → first comment</div>
              </div>
            </div>

            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 space-y-1">
              <div className="text-[10px] font-mono uppercase text-emerald-300">3. Compound</div>
              <div className="text-xs font-semibold text-foreground">Newsletter & Inbound</div>
              <div className="text-[10px] text-muted-foreground leading-snug">
                Brevo digest, recruiting & institutional reach
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground pt-2 border-t border-white/10">
            <span className="flex items-center gap-1">
              Tag links: <code className="text-zinc-200">?utm_source={isX ? 'x' : 'linkedin'}</code>
            </span>
            <span className="flex items-center gap-1 text-emerald-300">
              Auto-tracks above <ArrowRight className="size-3" />
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
