import { useMemo, useState } from 'react'

type Domain = 'arch' | 'memory' | 'routing' | 'verify'

interface AttemptTile {
  id: string
  lane: string
  col: number
  domain: Domain
  kept: boolean
  delta: string
  summary: string
}

const DOMAIN_META: Record<Domain, { label: string; color: string }> = {
  arch: { label: 'Architecture', color: '#ea7a5c' },
  memory: { label: 'Memory / Cache', color: '#4f98ea' },
  routing: { label: 'Prompt / Routing', color: '#dfd2bc' },
  verify: { label: 'Verification', color: '#4db890' },
}

const SINGLE_TILES: AttemptTile[] = [
  { id: 's1', lane: 'Single', col: 0, domain: 'arch', kept: true, delta: '+1.4%', summary: 'Fused batch loop' },
  { id: 's2', lane: 'Single', col: 1, domain: 'arch', kept: false, delta: '-0.3%', summary: 'Unrolled inner pass (regressed)' },
  { id: 's3', lane: 'Single', col: 2, domain: 'memory', kept: true, delta: '+1.1%', summary: 'Pinned prefix KV block' },
  { id: 's4', lane: 'Single', col: 3, domain: 'memory', kept: false, delta: '+0.0%', summary: 'Redundant cache key tweak' },
  { id: 's5', lane: 'Single', col: 4, domain: 'routing', kept: false, delta: '-0.8%', summary: 'Aggressive pruning broke recall' },
  { id: 's6', lane: 'Single', col: 5, domain: 'arch', kept: true, delta: '+1.7%', summary: 'Reduced sync barrier wait' },
  { id: 's7', lane: 'Single', col: 6, domain: 'arch', kept: false, delta: '+0.1%', summary: 'Marginal micro-opt discarded' },
  { id: 's8', lane: 'Single', col: 7, domain: 'memory', kept: false, delta: '-0.4%', summary: 'Eviction thrashing under burst' },
  { id: 's9', lane: 'Single', col: 8, domain: 'verify', kept: true, delta: '+0.9%', summary: 'Added fast unit pre-check' },
  { id: 's10', lane: 'Single', col: 9, domain: 'arch', kept: false, delta: '+0.0%', summary: 'Stuck tweaking same local basin' },
  { id: 's11', lane: 'Single', col: 10, domain: 'arch', kept: false, delta: '-0.2%', summary: 'Repeated prior hypothesis' },
  { id: 's12', lane: 'Single', col: 11, domain: 'routing', kept: false, delta: '+0.0%', summary: 'No verifier gain' },
]

const SWARM_TILES: AttemptTile[] = [
  // Worker 1
  { id: 'w1-1', lane: 'Worker 1', col: 0, domain: 'arch', kept: true, delta: '+2.1%', summary: 'Async dispatch queue' },
  { id: 'w1-2', lane: 'Worker 1', col: 1, domain: 'arch', kept: false, delta: '-0.2%', summary: 'Over-sharded batch size' },
  { id: 'w1-3', lane: 'Worker 1', col: 2, domain: 'arch', kept: true, delta: '+1.8%', summary: 'Speculative prefetch stage' },
  { id: 'w1-4', lane: 'Worker 1', col: 3, domain: 'verify', kept: true, delta: '+0.9%', summary: 'Deterministic replay harness' },
  { id: 'w1-5', lane: 'Worker 1', col: 4, domain: 'arch', kept: false, delta: '+0.1%', summary: 'Below merge threshold' },
  { id: 'w1-6', lane: 'Worker 1', col: 5, domain: 'arch', kept: true, delta: '+1.6%', summary: 'Zero-copy tensor slice' },
  // Worker 2
  { id: 'w2-1', lane: 'Worker 2', col: 0, domain: 'memory', kept: true, delta: '+1.9%', summary: 'Prefix-aligned system prompt' },
  { id: 'w2-2', lane: 'Worker 2', col: 1, domain: 'memory', kept: false, delta: '-0.5%', summary: 'Over-compressed summary' },
  { id: 'w2-3', lane: 'Worker 2', col: 2, domain: 'memory', kept: true, delta: '+1.3%', summary: 'Two-tier artifact paging' },
  { id: 'w2-4', lane: 'Worker 2', col: 3, domain: 'routing', kept: false, delta: '+0.0%', summary: 'Duplicate route rule' },
  { id: 'w2-5', lane: 'Worker 2', col: 4, domain: 'memory', kept: true, delta: '+1.1%', summary: 'Shared blackboard diff format' },
  { id: 'w2-6', lane: 'Worker 2', col: 5, domain: 'verify', kept: false, delta: '+0.0%', summary: 'Flaky timing check rejected' },
  // Worker 3
  { id: 'w3-1', lane: 'Worker 3', col: 0, domain: 'routing', kept: true, delta: '+1.2%', summary: 'Confidence-gated escalation' },
  { id: 'w3-2', lane: 'Worker 3', col: 1, domain: 'routing', kept: false, delta: '-0.6%', summary: 'Too-cheap router missed edge case' },
  { id: 'w3-3', lane: 'Worker 3', col: 2, domain: 'verify', kept: true, delta: '+1.4%', summary: 'AST schema pre-validator' },
  { id: 'w3-4', lane: 'Worker 3', col: 3, domain: 'routing', kept: true, delta: '+0.8%', summary: 'Model-diverse second opinion' },
  { id: 'w3-5', lane: 'Worker 3', col: 4, domain: 'arch', kept: false, delta: '-0.1%', summary: 'Merge conflict rolled back' },
  { id: 'w3-6', lane: 'Worker 3', col: 5, domain: 'verify', kept: true, delta: '+0.5%', summary: 'Regression invariant suite' },
]

export default function SwarmAttemptMatrix() {
  const [filter, setFilter] = useState<'all' | Domain>('all')
  const [active, setActive] = useState<AttemptTile | null>(SWARM_TILES[0])

  const stats = useMemo(() => {
    const sSub = filter === 'all' ? SINGLE_TILES : SINGLE_TILES.filter((t) => t.domain === filter)
    const wSub = filter === 'all' ? SWARM_TILES : SWARM_TILES.filter((t) => t.domain === filter)
    const sKept = sSub.filter((t) => t.kept).length
    const wKept = wSub.filter((t) => t.kept).length
    return { sTotal: sSub.length, sKept, wTotal: wSub.length, wKept }
  }, [filter])

  const lanes = ['Worker 1', 'Worker 2', 'Worker 3']

  return (
    <figure className="not-prose my-8 border border-[#dfd2bc]/18 bg-[#0d0d0c] font-mono text-[#f3f0ea] select-none">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfd2bc]/14 px-4 py-2.5 text-[11px]">
        <span className="uppercase tracking-widest text-[#dfd2bc]">
          Attempt Matrix · Single Thread vs. 3-Worker Swarm
        </span>
        <span aria-live="polite" className="tabular-nums text-[#b0a99f]">
          Single: <strong className="text-[#4f98ea]">{stats.sKept}/{stats.sTotal} kept</strong> · Swarm:{' '}
          <strong className="text-[#ea7a5c]">{stats.wKept}/{stats.wTotal} kept</strong>
        </span>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfd2bc]/12 bg-[#121210] px-4 py-2 text-[10.5px]">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'arch', 'memory', 'routing', 'verify'] as const).map((k) => {
            const on = filter === k
            const color = k === 'all' ? '#dfd2bc' : DOMAIN_META[k].color
            return (
              <button
                key={k}
                type="button"
                aria-pressed={on}
                onClick={() => setFilter(k)}
                className="px-2.5 py-1 border transition-colors cursor-pointer"
                style={{
                  borderColor: on ? color : 'rgba(223,210,188,0.16)',
                  backgroundColor: on ? 'rgba(223,210,188,0.10)' : 'transparent',
                  color: on ? color : '#8c867c',
                }}
              >
                {k === 'all' ? 'All Domains' : DOMAIN_META[k].label}
              </button>
            )
          })}
        </div>
        <div className="flex items-center gap-3 text-[10px] text-[#8c867c]">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-3.5 border border-[#dfd2bc] bg-[#dfd2bc]/30" /> Kept
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-3.5 border border-dashed border-[#8c867c] bg-transparent" /> Discarded
          </span>
        </div>
      </div>

      {/* Matrix SVG */}
      <div className="p-4">
        <svg
          viewBox="0 0 740 205"
          className="w-full h-auto bg-[#11110f] border border-[#dfd2bc]/10"
          role="img"
          aria-label="Attempt matrix comparing single agent sequential runs against parallel swarm worker lanes"
        >
          {/* Single Agent Row */}
          <text x="16" y="34" fill="#4f98ea" fontSize="10" fontWeight="600">
            SINGLE AGENT
          </text>
          <text x="16" y="47" fill="#78736a" fontSize="8.5">
            +5.1% total
          </text>
          {SINGLE_TILES.map((t) => {
            const meta = DOMAIN_META[t.domain]
            const dimmed = filter !== 'all' && filter !== t.domain
            const isSel = active?.id === t.id
            const x = 118 + t.col * 50
            return (
              <rect
                key={t.id}
                x={x}
                y={18}
                width={42}
                height={32}
                fill={meta.color}
                fillOpacity={dimmed ? 0.04 : t.kept ? (isSel ? 0.58 : 0.30) : 0.05}
                stroke={meta.color}
                strokeOpacity={dimmed ? 0.15 : 0.92}
                strokeWidth={isSel ? 1.8 : 1}
                strokeDasharray={t.kept ? undefined : '3 2'}
                className="cursor-pointer"
                tabIndex={0}
                role="button"
                aria-label={`${t.lane} attempt: ${t.summary}`}
                onMouseEnter={() => setActive(t)}
                onClick={() => setActive(t)}
              />
            )
          })}

          {/* Divider */}
          <line x1="16" y1="68" x2="724" y2="68" stroke="rgba(223,210,188,0.14)" />

          {/* Swarm Worker Lanes */}
          {lanes.map((lane, lIdx) => {
            const y = 84 + lIdx * 38
            const tiles = SWARM_TILES.filter((t) => t.lane === lane)
            return (
              <g key={lane}>
                <text x="16" y={y + 15} fill="#ea7a5c" fontSize="10">
                  {lane.toUpperCase()}
                </text>
                <text x="16" y={y + 27} fill="#78736a" fontSize="8">
                  isolated tree
                </text>
                {tiles.map((t) => {
                  const meta = DOMAIN_META[t.domain]
                  const dimmed = filter !== 'all' && filter !== t.domain
                  const isSel = active?.id === t.id
                  const x = 118 + t.col * 98
                  return (
                    <rect
                      key={t.id}
                      x={x}
                      y={y}
                      width={88}
                      height={28}
                      fill={meta.color}
                      fillOpacity={dimmed ? 0.04 : t.kept ? (isSel ? 0.58 : 0.30) : 0.05}
                      stroke={meta.color}
                      strokeOpacity={dimmed ? 0.15 : 0.92}
                      strokeWidth={isSel ? 1.8 : 1}
                      strokeDasharray={t.kept ? undefined : '3 2'}
                      className="cursor-pointer"
                      tabIndex={0}
                      role="button"
                      aria-label={`${t.lane} attempt: ${t.summary}`}
                      onMouseEnter={() => setActive(t)}
                      onClick={() => setActive(t)}
                    />
                  )
                })}
              </g>
            )
          })}
        </svg>

        {/* Inspector Bar */}
        <div className="mt-2.5 min-h-[22px] text-[11px] tabular-nums text-[#b0a99f]">
          {active ? (
            <span>
              <strong style={{ color: DOMAIN_META[active.domain].color }}>
                {active.lane.toUpperCase()} · {DOMAIN_META[active.domain].label}
              </strong>{' '}
              — {active.summary} · Verifier:{' '}
              <strong className={active.kept ? 'text-[#4db890]' : 'text-[#ea7a5c]'}>
                {active.delta} ({active.kept ? 'MERGED TO FRONTIER' : 'DISCARDED'})
              </strong>
            </span>
          ) : (
            <span>Hover or click any attempt tile to inspect its hypothesis and verifier verdict.</span>
          )}
        </div>
      </div>
    </figure>
  )
}
