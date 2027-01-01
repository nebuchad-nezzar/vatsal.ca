import { useState } from 'react'

interface CostScenario {
  id: 'naive' | 'aligned'
  label: string
  cacheHitPct: number
  uncachedPrefillUsd: number
  cachedPrefillUsd: number
  decodeUsd: number
  ttftMs: number
}

const SCENARIOS: Record<'naive' | 'aligned', CostScenario> = {
  naive: {
    id: 'naive',
    label: 'Naive Prompt (Volatile Timestamp at Line 1)',
    cacheHitPct: 0,
    uncachedPrefillUsd: 34.8,
    cachedPrefillUsd: 0.0,
    decodeUsd: 6.8,
    ttftMs: 2450,
  },
  aligned: {
    id: 'aligned',
    label: 'Cache-Aligned Swarm Prefix (Static + Shared Board)',
    cacheHitPct: 84,
    uncachedPrefillUsd: 4.1,
    cachedPrefillUsd: 2.9,
    decodeUsd: 2.4,
    ttftMs: 310,
  },
}

export default function KVCacheCostVisualizer() {
  const [workers, setWorkers] = useState(4)
  const [highlight, setHighlight] = useState<'both' | 'naive' | 'aligned'>('both')

  const scale = workers / 4
  const naiveTotal = (SCENARIOS.naive.uncachedPrefillUsd + SCENARIOS.naive.decodeUsd) * scale
  const alignedTotal =
    (SCENARIOS.aligned.uncachedPrefillUsd + SCENARIOS.aligned.cachedPrefillUsd + SCENARIOS.aligned.decodeUsd) * scale
  const savingsPct = Math.round((1 - alignedTotal / naiveTotal) * 100)

  const maxUsd = Math.max(naiveTotal, 50)
  const W = 740
  const H = 240
  const barX = 160
  const barW = 470
  const pxFor = (usd: number) => (usd / maxUsd) * barW

  const rows: { key: 'naive' | 'aligned'; y: number; data: CostScenario }[] = [
    { key: 'naive', y: 54, data: SCENARIOS.naive },
    { key: 'aligned', y: 144, data: SCENARIOS.aligned },
  ]

  return (
    <figure className="not-prose my-10 border border-[#dfd2bc]/18 bg-[#0d0d0c] font-mono text-[#f3f0ea] select-none">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfd2bc]/14 px-5 py-3 text-[11px] tabular-nums">
        <span className="uppercase tracking-widest text-[#dfd2bc]">
          Swarm Token Economics · Prefix KV-Cache Impact ({workers} Workers · 3 Gens)
        </span>
        <span className="text-[#4db890] font-semibold">
          {savingsPct}% lower bill · 7.9× faster TTFT
        </span>
      </div>

      {/* Interactive SVG Stacked Bars */}
      <div className="p-4">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto bg-[#11110f] border border-[#dfd2bc]/12">
          {/* Legend */}
          <g transform="translate(160, 22)" fontSize="9.5">
            <rect x="0" y="-8" width="10" height="10" fill="#ea7a5c" fillOpacity="0.82" />
            <text x="16" y="0" fill="#b0a99f">Uncached Prefill (100%)</text>
            <rect x="172" y="-8" width="10" height="10" fill="#4db890" fillOpacity="0.82" />
            <text x="188" y="0" fill="#b0a99f">Cached Prefill (90% off)</text>
            <rect x="342" y="-8" width="10" height="10" fill="#dfd2bc" fillOpacity="0.82" />
            <text x="358" y="0" fill="#b0a99f">Decode Output</text>
          </g>

          {rows.map(({ key, y, data }) => {
            const u = data.uncachedPrefillUsd * scale
            const c = data.cachedPrefillUsd * scale
            const d = data.decodeUsd * scale
            const total = u + c + d
            const dimmed = highlight !== 'both' && highlight !== key
            const wU = pxFor(u)
            const wC = pxFor(c)
            const wD = pxFor(d)

            return (
              <g key={key} opacity={dimmed ? 0.25 : 1} style={{ transition: 'opacity 160ms ease' }}>
                <text x="18" y={y + 18} fill={key === 'aligned' ? '#4db890' : '#ea7a5c'} fontSize="10.5" fontWeight="600">
                  {key === 'aligned' ? 'CACHE-ALIGNED' : 'NAIVE PROMPT'}
                </text>
                <text x="18" y={y + 34} fill="#8c867c" fontSize="9">
                  Hit: {data.cacheHitPct}% · TTFT: {data.ttftMs}ms
                </text>

                {/* Track */}
                <rect x={barX} y={y + 4} width={barW} height="34" fill="#0d0d0c" stroke="rgba(223,210,188,0.14)" />
                {/* Segments */}
                <rect x={barX} y={y + 4} width={wU} height="34" fill="#ea7a5c" fillOpacity="0.78" />
                <rect x={barX + wU} y={y + 4} width={wC} height="34" fill="#4db890" fillOpacity="0.82" />
                <rect x={barX + wU + wC} y={y + 4} width={wD} height="34" fill="#dfd2bc" fillOpacity="0.82" />

                <text x={barX + wU + wC + wD + 10} y={y + 25} fill="#f3f0ea" fontSize="11.5" fontWeight="600">
                  ${total.toFixed(2)}
                </text>
              </g>
            )
          })}
        </svg>
      </div>

      {/* Footer Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#dfd2bc]/14 bg-[#121210] px-5 py-2.5 text-[11px] tabular-nums">
        <div className="flex items-center gap-3">
          <span className="text-[#b0a99f]">Swarm Size:</span>
          {[2, 4, 6, 8].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setWorkers(n)}
              className={`px-2.5 py-0.5 border cursor-pointer transition-colors ${
                workers === n
                  ? 'border-[#dfd2bc] bg-[#dfd2bc]/15 text-[#dfd2bc]'
                  : 'border-[#dfd2bc]/16 text-[#8c867c] hover:text-[#f3f0ea]'
              }`}
            >
              {n}×
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {(['both', 'naive', 'aligned'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setHighlight(m)}
              className={`px-2 py-0.5 border text-[10px] uppercase cursor-pointer ${
                highlight === m
                  ? 'border-[#4db890] text-[#4db890]'
                  : 'border-[#dfd2bc]/16 text-[#78736a]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>
    </figure>
  )
}
