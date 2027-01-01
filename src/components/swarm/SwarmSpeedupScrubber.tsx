import { useState, type MouseEvent } from 'react'

interface StepPoint {
  hour: number
  gain: number
  note?: string
}

interface HarnessCurve {
  id: 'multi' | 'homo' | 'subagent' | 'single'
  label: string
  color: string
  points: StepPoint[]
}

const CURVES: HarnessCurve[] = [
  {
    id: 'multi',
    label: 'Multi-Model Swarm (4×)',
    color: '#ea7a5c',
    points: [
      { hour: 0.0, gain: 0.0 },
      { hour: 0.6, gain: 2.9, note: 'Kernel fusion found by Worker 2' },
      { hour: 1.5, gain: 5.8, note: 'Cache layout broadcast to blackboard' },
      { hour: 2.8, gain: 9.2, note: 'Cross-model rewrite breaks local basin' },
      { hour: 4.4, gain: 12.1, note: 'Speculative batching verified' },
      { hour: 6.1, gain: 14.6, note: 'Global frontier stabilized' },
      { hour: 8.0, gain: 14.6 },
    ],
  },
  {
    id: 'homo',
    label: 'Homogeneous Swarm (4×)',
    color: '#dfd2bc',
    points: [
      { hour: 0.0, gain: 0.0 },
      { hour: 0.8, gain: 2.4 },
      { hour: 2.0, gain: 5.1 },
      { hour: 3.6, gain: 8.4 },
      { hour: 5.2, gain: 11.2 },
      { hour: 8.0, gain: 11.2 },
    ],
  },
  {
    id: 'subagent',
    label: 'Subagent Tree (1 Coord)',
    color: '#4db890',
    points: [
      { hour: 0.0, gain: 0.0 },
      { hour: 1.0, gain: 2.1 },
      { hour: 2.5, gain: 4.9 },
      { hour: 4.8, gain: 7.8 },
      { hour: 8.0, gain: 7.8 },
    ],
  },
  {
    id: 'single',
    label: 'Single Agent Harness',
    color: '#4f98ea',
    points: [
      { hour: 0.0, gain: 0.0 },
      { hour: 0.9, gain: 2.0 },
      { hour: 2.2, gain: 4.2 },
      { hour: 3.5, gain: 5.1, note: 'Trapped in local optimum' },
      { hour: 8.0, gain: 5.1 },
    ],
  },
]

const W = 780
const H = 370
const PAD = { top: 28, right: 195, bottom: 42, left: 54 }
const PLOT_W = W - PAD.left - PAD.right
const PLOT_H = H - PAD.top - PAD.bottom
const MAX_H = 8.0
const MAX_GAIN = 16.0

const xFor = (h: number) => PAD.left + (h / MAX_H) * PLOT_W
const yFor = (g: number) => PAD.top + PLOT_H * (1 - g / MAX_GAIN)

function stepValueAt(points: StepPoint[], hour: number): number {
  let val = 0
  for (const pt of points) {
    if (pt.hour <= hour) val = pt.gain
    else break
  }
  return val
}

function buildStepPath(points: StepPoint[]): string {
  let d = ''
  points.forEach((pt, i) => {
    const x = xFor(pt.hour).toFixed(1)
    const y = yFor(pt.gain).toFixed(1)
    if (i === 0) {
      d += `M ${x} ${y}`
    } else {
      const prevY = yFor(points[i - 1].gain).toFixed(1)
      d += ` L ${x} ${prevY} L ${x} ${y}`
    }
  })
  return d
}

export default function SwarmSpeedupScrubber() {
  const [hour, setHour] = useState(4.5)
  const [visible, setVisible] = useState<Record<HarnessCurve['id'], boolean>>({
    multi: true,
    homo: true,
    subagent: true,
    single: true,
  })

  const toggle = (id: HarnessCurve['id']) => {
    setVisible((prev) => {
      const next = { ...prev, [id]: !prev[id] }
      return Object.values(next).some(Boolean) ? next : prev
    })
  }

  const scrub = (e: MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const relX = ((e.clientX - rect.left) / rect.width) * W
    const clamped = Math.max(PAD.left, Math.min(PAD.left + PLOT_W, relX))
    const h = ((clamped - PAD.left) / PLOT_W) * MAX_H
    setHour(Number(h.toFixed(2)))
  }

  return (
    <figure className="not-prose my-8 border border-[#dfd2bc]/18 bg-[#0d0d0c] font-mono text-[#f3f0ea] select-none">
      {/* Live Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfd2bc]/14 px-4 py-2.5 text-[11px] tabular-nums">
        <span className="uppercase tracking-widest text-[#dfd2bc]">
          Verified Frontier Gain vs. Compute Budget · Scrub to Inspect
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[#f3f0ea] font-semibold">{hour.toFixed(2)} h</span>
          {CURVES.map((c) =>
            visible[c.id] ? (
              <span key={c.id} style={{ color: c.color }}>
                +{stepValueAt(c.points, hour).toFixed(1)}%
              </span>
            ) : null,
          )}
        </div>
      </div>

      <div className="p-3 sm:p-4">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto cursor-crosshair bg-[#11110f] border border-[#dfd2bc]/10"
          role="slider"
          aria-label="Compute hours scrubber"
          aria-valuemin={0}
          aria-valuemax={MAX_H}
          aria-valuenow={hour}
          tabIndex={0}
          onMouseMove={scrub}
          onClick={scrub}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') setHour((h) => Math.min(MAX_H, Number((h + 0.25).toFixed(2))))
            if (e.key === 'ArrowLeft') setHour((h) => Math.max(0, Number((h - 0.25).toFixed(2))))
          }}
        >
          {/* Horizontal grid */}
          {[0, 4, 8, 12, 16].map((g) => (
            <g key={g}>
              <line
                x1={PAD.left}
                y1={yFor(g)}
                x2={PAD.left + PLOT_W}
                y2={yFor(g)}
                stroke="rgba(223,210,188,0.10)"
                strokeDasharray="2 3"
              />
              <text x={PAD.left - 8} y={yFor(g) + 3} textAnchor="end" fill="#8c867c" fontSize="9.5">
                +{g}%
              </text>
            </g>
          ))}

          {/* X-axis ticks */}
          {[0, 2, 4, 6, 8].map((h) => (
            <text key={h} x={xFor(h)} y={H - 12} textAnchor="middle" fill="#8c867c" fontSize="9.5">
              {h}h
            </text>
          ))}

          {/* Vertical scrub hairline */}
          <line
            x1={xFor(hour)}
            y1={PAD.top}
            x2={xFor(hour)}
            y2={PAD.top + PLOT_H}
            stroke="rgba(223,210,188,0.45)"
            strokeWidth="1"
          />

          {/* Step curves */}
          {CURVES.map((c) => {
            const on = visible[c.id]
            const endGain = c.points[c.points.length - 1].gain
            const endY = yFor(endGain)
            const curVal = stepValueAt(c.points, hour)
            return (
              <g key={c.id} opacity={on ? 1 : 0.16} style={{ transition: 'opacity 160ms ease' }}>
                <path d={buildStepPath(c.points)} fill="none" stroke={c.color} strokeWidth="2" />
                {c.points.slice(1, -1).map((pt, i) => (
                  <circle key={i} cx={xFor(pt.hour)} cy={yFor(pt.gain)} r="2.6" fill={c.color} />
                ))}
                {/* Active scrubber bead */}
                <circle
                  cx={xFor(hour)}
                  cy={yFor(curVal)}
                  r="4.2"
                  fill="#0d0d0c"
                  stroke={c.color}
                  strokeWidth="2"
                />
                {/* Clickable direct legend */}
                <g
                  role="button"
                  aria-pressed={on}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation()
                    toggle(c.id)
                  }}
                >
                  <line
                    x1={PAD.left + PLOT_W + 6}
                    y1={endY}
                    x2={PAD.left + PLOT_W + 18}
                    y2={endY}
                    stroke={c.color}
                    strokeWidth="1.2"
                  />
                  <text x={PAD.left + PLOT_W + 22} y={endY + 3.5} fill={c.color} fontSize="9.5">
                    {c.label}
                  </text>
                </g>
              </g>
            )
          })}
        </svg>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#78736a]">
          <span>Click any right-side label to toggle series · Every step represents a verified improvement merged to the frontier</span>
          <span>Scrub with mouse or ← / → keys</span>
        </div>
      </div>
    </figure>
  )
}
