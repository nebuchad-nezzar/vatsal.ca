import { useState, type MouseEvent } from 'react'

interface SeriesDef {
  id: 'mutex' | 'ring' | 'pinned'
  label: string
  color: string
  // Latency in microseconds at [p50, p90, p99, p99.9, p99.99]
  values: number[]
}

const PERCENTILES = ['p50', 'p90', 'p99', 'p99.9', 'p99.99'] as const

const SERIES: SeriesDef[] = [
  {
    id: 'mutex',
    label: 'Mutex Queue + GC',
    color: '#ea7a5c',
    values: [4.2, 14.5, 68.0, 245.0, 482.0],
  },
  {
    id: 'ring',
    label: 'Lock-Free Ring Buffer',
    color: '#4f98ea',
    values: [1.1, 1.9, 3.6, 6.2, 9.4],
  },
  {
    id: 'pinned',
    label: 'Ring + Core Pin + Bypass',
    color: '#dfd2bc',
    values: [0.38, 0.52, 0.89, 1.35, 1.92],
  },
]

const W = 760
const H = 290
const PAD = { top: 24, right: 170, bottom: 38, left: 56 }
const PLOT_W = W - PAD.left - PAD.right
const PLOT_H = H - PAD.top - PAD.bottom

// Log10 Y-scale from 0.2 µs to 1000 µs
const MIN_LOG = Math.log10(0.2)
const MAX_LOG = Math.log10(1000)

function xFor(idx: number): number {
  return PAD.left + (idx / (PERCENTILES.length - 1)) * PLOT_W
}

function yFor(us: number): number {
  const norm = (Math.log10(Math.max(0.2, us)) - MIN_LOG) / (MAX_LOG - MIN_LOG)
  return PAD.top + PLOT_H * (1 - norm)
}

export default function TailLatencyScrubber() {
  const [activeIdx, setActiveIdx] = useState(3) // default to p99.9
  const [visible, setVisible] = useState<Record<SeriesDef['id'], boolean>>({
    mutex: true,
    ring: true,
    pinned: true,
  })

  const toggleSeries = (id: SeriesDef['id']) => {
    setVisible((prev) => {
      const next = { ...prev, [id]: !prev[id] }
      // Keep at least one series visible
      if (!Object.values(next).some(Boolean)) return prev
      return next
    })
  }

  const handleScrub = (e: MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const relX = ((e.clientX - rect.left) / rect.width) * W
    const clamped = Math.max(PAD.left, Math.min(PAD.left + PLOT_W, relX))
    const idx = Math.round(((clamped - PAD.left) / PLOT_W) * (PERCENTILES.length - 1))
    setActiveIdx(idx)
  }

  const ratio = (SERIES[0].values[activeIdx] / SERIES[2].values[activeIdx]).toFixed(0)

  return (
    <figure className="not-prose my-8 border border-[#dfd2bc]/18 bg-[#0d0d0c] font-mono text-[#f3f0ea] select-none">
      {/* Header + Live Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfd2bc]/14 px-4 py-2.5 text-[11px] tabular-nums">
        <span className="uppercase tracking-widest text-[#dfd2bc]">
          Tail Latency Distribution · Hover to Scrub
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[#f3f0ea] font-semibold">{PERCENTILES[activeIdx]}</span>
          {SERIES.map((s) =>
            visible[s.id] ? (
              <span key={s.id} style={{ color: s.color }}>
                {s.values[activeIdx]} µs
              </span>
            ) : null,
          )}
          <span className="text-[#4db890]">{ratio}× lower tail</span>
        </div>
      </div>

      {/* Interactive SVG Plot */}
      <div className="p-3 sm:p-4">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto cursor-crosshair bg-[#11110f] border border-[#dfd2bc]/10"
          role="slider"
          aria-label="Latency percentile scrubber"
          aria-valuemin={0}
          aria-valuemax={PERCENTILES.length - 1}
          aria-valuenow={activeIdx}
          aria-valuetext={PERCENTILES[activeIdx]}
          tabIndex={0}
          onMouseMove={handleScrub}
          onClick={handleScrub}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') setActiveIdx((i) => Math.min(PERCENTILES.length - 1, i + 1))
            if (e.key === 'ArrowLeft') setActiveIdx((i) => Math.max(0, i - 1))
          }}
        >
          {/* Horizontal log gridlines */}
          {[0.5, 1, 10, 100, 500].map((tick) => {
            const y = yFor(tick)
            return (
              <g key={tick}>
                <line
                  x1={PAD.left}
                  y1={y}
                  x2={PAD.left + PLOT_W}
                  y2={y}
                  stroke="rgba(223,210,188,0.10)"
                  strokeDasharray="2 3"
                />
                <text
                  x={PAD.left - 8}
                  y={y + 3}
                  textAnchor="end"
                  fill="#8c867c"
                  fontSize="9.5"
                >
                  {tick} µs
                </text>
              </g>
            )
          })}

          {/* X-axis labels */}
          {PERCENTILES.map((p, i) => (
            <text
              key={p}
              x={xFor(i)}
              y={H - 12}
              textAnchor="middle"
              fill={i === activeIdx ? '#dfd2bc' : '#8c867c'}
              fontSize="10"
              fontWeight={i === activeIdx ? '600' : '400'}
            >
              {p}
            </text>
          ))}

          {/* Active vertical scrub cursor */}
          <line
            x1={xFor(activeIdx)}
            y1={PAD.top}
            x2={xFor(activeIdx)}
            y2={PAD.top + PLOT_H}
            stroke="rgba(223,210,188,0.45)"
            strokeWidth="1"
          />

          {/* Curves + Points */}
          {SERIES.map((s) => {
            const isOn = visible[s.id]
            const d = s.values
              .map((v, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(v).toFixed(1)}`)
              .join(' ')
            const endY = yFor(s.values[s.values.length - 1])
            return (
              <g key={s.id} opacity={isOn ? 1 : 0.16} style={{ transition: 'opacity 160ms ease' }}>
                <path d={d} fill="none" stroke={s.color} strokeWidth="2" />
                {s.values.map((v, i) => (
                  <circle
                    key={i}
                    cx={xFor(i)}
                    cy={yFor(v)}
                    r={i === activeIdx ? 4.5 : 2.5}
                    fill={i === activeIdx ? '#0d0d0c' : s.color}
                    stroke={s.color}
                    strokeWidth={i === activeIdx ? 2 : 1}
                  />
                ))}
                {/* Direct right-side label (clickable toggle) */}
                <g
                  role="button"
                  aria-pressed={isOn}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleSeries(s.id)
                  }}
                >
                  <line
                    x1={PAD.left + PLOT_W + 6}
                    y1={endY}
                    x2={PAD.left + PLOT_W + 18}
                    y2={endY}
                    stroke={s.color}
                    strokeWidth="1.2"
                  />
                  <text x={PAD.left + PLOT_W + 22} y={endY + 3.5} fill={s.color} fontSize="9.5">
                    {s.label}
                  </text>
                </g>
              </g>
            )
          })}
        </svg>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#78736a]">
          <span>Log-scale latency (µs) across 1M msgs/sec burst load · Click right labels to isolate curves</span>
          <span>Use mouse or ← / → keys</span>
        </div>
      </div>
    </figure>
  )
}
