import { useState } from 'react'

interface WorkerRun {
  id: string
  model: string
  role: string
  p99Ms: number | null
  status: 'LEADER' | 'NICHE' | 'DISCARDED' | 'AUDIT' | 'CANCELLED'
  note: string
}

interface GenerationData {
  gen: number
  window: string
  bestP99: number
  cumulativeUsd: number
  headline: string
  workers: WorkerRun[]
}

const GENERATIONS: GenerationData[] = [
  {
    gen: 1,
    window: '00:00 – 00:24',
    bestP99: 152,
    cumulativeUsd: 2.9,
    headline: 'Divergent exploration from 184 ms baseline — 2 breakthroughs, 2 informative failures',
    workers: [
      { id: 'W1', model: 'Model A', role: 'I/O Fan-Out', p99Ms: 152, status: 'LEADER', note: 'Parallelized BM25 + dense lookup (-17.4%)' },
      { id: 'W2', model: 'Model B', role: 'Memory Cache', p99Ms: 169, status: 'DISCARDED', note: 'Token cache fast, but dict race failed stress test' },
      { id: 'W3', model: 'Model B', role: 'Cascade Prune', p99Ms: 139, status: 'DISCARDED', note: 'Hard k=25 cutoff broke NDCG@10 (0.829 < 0.839)' },
      { id: 'W4', model: 'Model A', role: 'Serialization', p99Ms: 171, status: 'NICHE', note: 'orjson + tensor buffer kept in MAP-Elites niche' },
    ],
  },
  {
    gen: 2,
    window: '00:24 – 00:52',
    bestP99: 128,
    cumulativeUsd: 6.5,
    headline: 'Cross-pollination via blackboard — peers salvage Gen-1 failures into verified wins',
    workers: [
      { id: 'W1', model: 'Model B', role: 'Merge orjson', p99Ms: 138, status: 'NICHE', note: 'Applied W4 serialization onto W1 parallel fan-out' },
      { id: 'W2', model: 'Model A', role: 'Lock-Free LRU', p99Ms: 134, status: 'NICHE', note: 'Fixed Gen-1 W2 race with bounded immutable LRU' },
      { id: 'W3', model: 'Model B', role: 'Adaptive Cutoff', p99Ms: 128, status: 'LEADER', note: 'Score-margin early exit kept NDCG 0.840 (-30.4%)' },
      { id: 'W4', model: 'Model A', role: 'Micro-Batch', p99Ms: 161, status: 'DISCARDED', note: '2.1× throughput, but added +9 ms to single-query p99' },
    ],
  },
  {
    gen: 3,
    window: '00:52 – 01:16',
    bestP99: 110,
    cumulativeUsd: 9.4,
    headline: 'Consolidation + Adversarial Red-Team catches divide-by-zero + Speculative Cancel saves budget',
    workers: [
      { id: 'W1', model: 'Model A', role: 'Consolidate', p99Ms: 109, status: 'NICHE', note: 'Combined LRU + orjson + adaptive exit (<120 ms goal!)' },
      { id: 'W2', model: 'Model B', role: 'Red-Team Audit', p99Ms: null, status: 'AUDIT', note: 'Caught std==0 divide-by-zero edge case in cutoff' },
      { id: 'W3', model: 'Model A', role: 'Harden + Fuzz', p99Ms: 110, status: 'LEADER', note: 'Patched guard + fuzz test · 313/313 pass (-40.2%)' },
      { id: 'W4', model: 'Model B', role: 'Speculative', p99Ms: null, status: 'CANCELLED', note: 'Killed immediately once 110 ms target verified' },
    ],
  },
]

const STATUS_STYLE: Record<WorkerRun['status'], { color: string; bg: string }> = {
  LEADER: { color: '#4db890', bg: 'rgba(77,184,144,0.14)' },
  NICHE: { color: '#dfd2bc', bg: 'rgba(223,210,188,0.12)' },
  DISCARDED: { color: '#ea7a5c', bg: 'rgba(234,122,92,0.10)' },
  AUDIT: { color: '#4f98ea', bg: 'rgba(79,152,234,0.14)' },
  CANCELLED: { color: '#8c867c', bg: 'rgba(140,134,124,0.10)' },
}

export default function SwarmRunTimeline() {
  const [genIdx, setGenIdx] = useState(2) // Default to final Gen 3 view
  const cur = GENERATIONS[genIdx]
  const baseline = 184
  const pctDrop = (((baseline - cur.bestP99) / baseline) * 100).toFixed(1)

  return (
    <figure className="not-prose my-10 border border-[#dfd2bc]/18 bg-[#0d0d0c] font-mono text-[#f3f0ea] select-none">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfd2bc]/14 px-5 py-3 text-[11px] tabular-nums">
        <span className="uppercase tracking-widest text-[#dfd2bc]">
          Interactive 3-Generation Run Replay · 184 ms → 110 ms
        </span>
        <div className="flex items-center gap-4 text-[#b0a99f]">
          <span>
            BEST p99 <strong className="text-[#4db890]">{cur.bestP99} ms</strong> (-{pctDrop}%)
          </span>
          <span>
            SPEND <strong className="text-[#dfd2bc]">${cur.cumulativeUsd.toFixed(2)}</strong> / $18.00
          </span>
          <img src="/logo.png" alt="" aria-hidden="true" className="h-4 w-auto opacity-75" />
        </div>
      </div>

      {/* Generation Selector Tabs */}
      <div className="grid grid-cols-3 border-b border-[#dfd2bc]/14 bg-[#121210] text-[11px] tabular-nums">
        {GENERATIONS.map((g, i) => {
          const active = i === genIdx
          return (
            <button
              key={g.gen}
              type="button"
              onClick={() => setGenIdx(i)}
              className={`px-4 py-2.5 text-left border-r last:border-r-0 border-[#dfd2bc]/12 transition-colors cursor-pointer ${
                active ? 'bg-[#dfd2bc]/12 text-[#dfd2bc]' : 'text-[#8c867c] hover:text-[#f3f0ea]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold">GEN {g.gen}</span>
                <span className={active ? 'text-[#4db890]' : 'text-[#78736a]'}>{g.bestP99} ms</span>
              </div>
              <div className="text-[9.5px] text-[#78736a] mt-0.5">{g.window}</div>
            </button>
          )
        })}
      </div>

      {/* Progress Bar + Headline */}
      <div className="border-b border-[#dfd2bc]/12 px-5 py-3 bg-[#10100e]">
        <div className="text-xs text-[#f3f0ea] mb-2">{cur.headline}</div>
        <div className="relative h-2 w-full bg-[#1a1a17] overflow-hidden">
          <div
            className="h-full bg-[#4db890] transition-all duration-300"
            style={{ width: `${Math.min(100, ((baseline - cur.bestP99) / (baseline - 105)) * 100)}%` }}
          />
        </div>
        <div className="mt-1 flex justify-between text-[9.5px] text-[#78736a] tabular-nums">
          <span>Baseline: 184 ms</span>
          <span>Target: &lt;120 ms</span>
          <span>Final: 110 ms</span>
        </div>
      </div>

      {/* 4 Worker Lanes */}
      <div className="divide-y divide-[#dfd2bc]/10">
        {cur.workers.map((w) => {
          const st = STATUS_STYLE[w.status]
          return (
            <div key={w.id} className="grid grid-cols-1 sm:grid-cols-[95px_110px_82px_1fr] items-center gap-2 px-5 py-3 text-xs tabular-nums">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#dfd2bc]">{w.id}</span>
                <span className="text-[10px] text-[#78736a]">{w.model}</span>
              </div>
              <span className="text-[#b0a99f] text-[11px]">{w.role}</span>
              <span
                className="inline-block text-center px-1.5 py-0.5 text-[10px] font-semibold border"
                style={{ color: st.color, backgroundColor: st.bg, borderColor: st.color }}
              >
                {w.status}
              </span>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#b0a99f]">{w.note}</span>
                {w.p99Ms !== null && (
                  <span className="shrink-0 font-semibold" style={{ color: st.color }}>
                    {w.p99Ms} ms
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </figure>
  )
}
