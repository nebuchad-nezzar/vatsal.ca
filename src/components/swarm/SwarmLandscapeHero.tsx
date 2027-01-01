import { useEffect, useRef, useState } from 'react'

interface TrailPoint {
  x: number
  y: number
}

interface WorkerState {
  color: string
  pts: TrailPoint[]
  targetX: number
  targetY: number
  speed: number
  jitter: number
  foundGlobal: boolean
}

const W = 820
const H = 450
const LOCAL_OPT = { x: 245, y: 155 }
const GLOBAL_OPT = { x: 642, y: 132 }
const START_SINGLE = { x: 112, y: 382 }
const START_SWARM = { x: 356, y: 388 }

function buildInitialState() {
  const single: TrailPoint[] = [{ ...START_SINGLE }]
  const workers: WorkerState[] = [
    { color: '#ea7a5c', pts: [{ ...START_SWARM }], targetX: 642, targetY: 108, speed: 3.1, jitter: 9, foundGlobal: false },
    { color: '#dfd2bc', pts: [{ ...START_SWARM }], targetX: 625, targetY: 122, speed: 2.7, jitter: 14, foundGlobal: false },
    { color: '#4db890', pts: [{ ...START_SWARM }], targetX: 520, targetY: 185, speed: 2.5, jitter: 16, foundGlobal: false },
    { color: '#ea7a5c', pts: [{ ...START_SWARM }], targetX: 710, targetY: 225, speed: 2.3, jitter: 15, foundGlobal: false },
  ]
  return { single, workers, step: 0 }
}

export default function SwarmLandscapeHero() {
  const [sim, setSim] = useState(() => buildInitialState())
  const [paused, setPaused] = useState(false)
  const [showGhosts, setShowGhosts] = useState(true)
  const stepRef = useRef(0)

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // Advance directly to a clean mid-race snapshot for reduced-motion users
      setPaused(true)
    }
  }, [])

  useEffect(() => {
    if (paused) return
    const timer = window.setInterval(() => {
      stepRef.current += 1
      const s = stepRef.current

      if (s > 135) {
        stepRef.current = 0
        setSim(buildInitialState())
        return
      }

      setSim((prev) => {
        // 1. Advance Single Agent: curves greedily into LOCAL_OPT and orbits it
        const lastS = prev.single[prev.single.length - 1]
        const dxS = LOCAL_OPT.x - lastS.x
        const dyS = LOCAL_OPT.y - lastS.y
        const distS = Math.hypot(dxS, dyS)
        let nxS = lastS.x
        let nyS = lastS.y
        if (distS > 16) {
          nxS += (dxS / distS) * 3.1 + Math.sin(s * 0.22) * 1.4
          nyS += (dyS / distS) * 3.1 + Math.cos(s * 0.18) * 1.1
        } else {
          const angle = s * 0.28
          nxS = LOCAL_OPT.x + Math.cos(angle) * 15
          nyS = LOCAL_OPT.y + Math.sin(angle) * 11
        }
        const nextSingle = [...prev.single.slice(-95), { x: nxS, y: nyS }]

        // 2. Advance 4 Swarm Workers: explore broadly, then once Worker 0 hits near Global, share discovery!
        const anyFound = prev.workers.some((w) => w.foundGlobal)
        const nextWorkers = prev.workers.map((w, idx) => {
          const last = w.pts[w.pts.length - 1]
          // Once a worker verifies the global basin, blackboard broadcasts it to peers
          const tx = anyFound && idx !== 3 ? GLOBAL_OPT.x + (idx - 1) * 10 : w.targetX
          const ty = anyFound && idx !== 3 ? GLOBAL_OPT.y + (idx - 1) * 8 : w.targetY
          const dx = tx - last.x
          const dy = ty - last.y
          const dist = Math.hypot(dx, dy)
          let nx = last.x
          let ny = last.y
          if (dist > 6) {
            const wave = Math.sin(s * 0.19 + idx * 1.7) * (w.jitter * 0.18)
            nx += (dx / dist) * w.speed + wave
            ny += (dy / dist) * w.speed + Math.cos(s * 0.16 + idx) * (w.jitter * 0.12)
          } else {
            nx = tx + Math.cos(s * 0.2 + idx) * 4
            ny = ty + Math.sin(s * 0.2 + idx) * 4
          }
          const nearGlobal = Math.hypot(nx - GLOBAL_OPT.x, ny - GLOBAL_OPT.y) < 34
          return {
            ...w,
            foundGlobal: w.foundGlobal || nearGlobal,
            pts: [...w.pts.slice(-95), { x: nx, y: ny }],
          }
        })

        return { single: nextSingle, workers: nextWorkers, step: s }
      })
    }, 65)

    return () => window.clearInterval(timer)
  }, [paused])

  const resetRace = () => {
    stepRef.current = 0
    setSim(buildInitialState())
    setPaused(false)
  }

  const singleGain = Math.min(4.8, (sim.step / 55) * 4.8).toFixed(1)
  const swarmGain = Math.min(14.6, (sim.step / 92) * 14.6).toFixed(1)
  const singleTrapped = sim.step > 52
  const swarmConverged = sim.workers.some((w) => w.foundGlobal)

  const toPath = (pts: TrailPoint[]) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')

  return (
    <figure className="not-prose my-8 border border-[#dfd2bc]/18 bg-[#0d0d0c] font-mono text-[#f3f0ea] select-none">
      {/* Top Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfd2bc]/14 px-4 py-2.5 text-[11px] tabular-nums">
        <div className="flex items-center gap-2.5">
          <span className="inline-block h-2 w-2 bg-[#ea7a5c]" />
          <span className="uppercase tracking-widest text-[#dfd2bc]">
            Optimization Landscape · Single Agent vs. Swarm Harness
          </span>
        </div>
        <div className="flex items-center gap-4 text-[#b0a99f]">
          <span>
            SINGLE <strong className="text-[#4f98ea]">+{singleGain}%</strong>{' '}
            <span className="text-[10px] text-[#78736a]">({singleTrapped ? 'TRAPPED' : 'SEARCHING'})</span>
          </span>
          <span>
            SWARM (4×) <strong className="text-[#ea7a5c]">+{swarmGain}%</strong>{' '}
            <span className="text-[10px] text-[#4db890]">({swarmConverged ? 'GLOBAL HIT' : 'EXPLORING'})</span>
          </span>
          <img src="/logo.png" alt="" aria-hidden="true" className="h-4 w-auto opacity-75" />
        </div>
      </div>

      {/* Main Vector Contour Canvas */}
      <div className="p-2 sm:p-3">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto bg-[#0d0d0c]"
          role="img"
          aria-label="Animated optimization contour landscape comparing a single agent trapped in a local optimum against a multi-worker swarm harness reaching the global optimum"
        >
          {/* Subtle gridlines */}
          {[140, 280, 420, 560, 700].map((gx) => (
            <line key={gx} x1={gx} y1={0} x2={gx} y2={H} stroke="rgba(223,210,188,0.04)" />
          ))}
          {[90, 180, 270].map((gy) => (
            <line key={gy} x1={0} y1={gy} x2={W} y2={gy} stroke="rgba(223,210,188,0.04)" />
          ))}

          {/* Topographic Contour Rings: Local Optimum (Left) */}
          {[22, 42, 66, 94, 126].map((r, i) => (
            <ellipse
              key={`loc-${r}`}
              cx={LOCAL_OPT.x}
              cy={LOCAL_OPT.y}
              rx={r * 1.25}
              ry={r * 0.85}
              fill="none"
              stroke="rgba(223,210,188,0.13)"
              strokeOpacity={0.6 - i * 0.08}
              strokeWidth={0.85}
            />
          ))}

          {/* Topographic Contour Rings: Global Optimum (Right) */}
          {[18, 36, 58, 84, 114, 148, 186].map((r, i) => (
            <ellipse
              key={`glob-${r}`}
              cx={GLOBAL_OPT.x}
              cy={GLOBAL_OPT.y}
              rx={r * 1.18}
              ry={r * 0.84}
              fill="none"
              stroke={i < 2 && swarmConverged ? '#ea7a5c' : 'rgba(223,210,188,0.15)'}
              strokeOpacity={i < 2 && swarmConverged ? 0.65 : 0.65 - i * 0.07}
              strokeWidth={i === 0 ? 1.1 : 0.85}
            />
          ))}

          {/* Ghosted exploratory tendrils (background) */}
          {showGhosts && (
            <g opacity="0.22" fill="none" stroke="#ea7a5c" strokeWidth="0.9" strokeDasharray="3 4">
              <path d="M 356 316 Q 420 260 470 285 T 575 268" />
              <path d="M 356 316 Q 380 220 435 190 T 520 148" />
              <path d="M 356 316 Q 465 290 560 220 T 680 182" />
              <path d="M 356 316 Q 305 245 270 210" />
            </g>
          )}

          {/* Extrema Markers & Labels */}
          <circle cx={LOCAL_OPT.x} cy={LOCAL_OPT.y} r="3.5" fill="#4f98ea" />
          <text x={LOCAL_OPT.x} y={LOCAL_OPT.y - 12} textAnchor="middle" fill="#8c867c" fontSize="10">
            local optimum (+4.8%)
          </text>

          <circle cx={GLOBAL_OPT.x} cy={GLOBAL_OPT.y} r="4" fill="#dfd2bc" />
          <text x={GLOBAL_OPT.x} y={GLOBAL_OPT.y - 14} textAnchor="middle" fill="#dfd2bc" fontSize="10.5">
            global optimum (+14.6%)
          </text>

          {/* Single-Agent Trajectory (Blue) */}
          <path d={toPath(sim.single)} fill="none" stroke="#4f98ea" strokeWidth="2" />
          {sim.single.length > 0 && (
            <circle
              cx={sim.single[sim.single.length - 1].x}
              cy={sim.single[sim.single.length - 1].y}
              r="4.5"
              fill="#0d0d0c"
              stroke="#4f98ea"
              strokeWidth="2"
            />
          )}

          {/* Swarm Worker Trajectories (Coral / Gold / Teal) */}
          {sim.workers.map((w, idx) => (
            <g key={idx}>
              <path
                d={toPath(w.pts)}
                fill="none"
                stroke={w.color}
                strokeWidth={idx === 0 ? 2.1 : 1.5}
                strokeOpacity={idx === 3 ? 0.55 : 0.92}
              />
              {w.pts.length > 0 && (
                <circle
                  cx={w.pts[w.pts.length - 1].x}
                  cy={w.pts[w.pts.length - 1].y}
                  r={idx === 0 ? 4.5 : 3.5}
                  fill="#0d0d0c"
                  stroke={w.color}
                  strokeWidth="1.8"
                />
              )}
            </g>
          ))}

          {/* Origin Glyphs */}
          <g transform={`translate(${START_SINGLE.x}, ${START_SINGLE.y})`}>
            <rect x="-7" y="-7" width="14" height="14" fill="#0d0d0c" stroke="#4f98ea" strokeWidth="1.2" />
            <rect x="-2.5" y="-2.5" width="5" height="5" fill="#4f98ea" />
            <text x="16" y="4" fill="#4f98ea" fontSize="10">
              Single Harness
            </text>
          </g>

          <g transform={`translate(${START_SWARM.x}, ${START_SWARM.y})`}>
            <rect x="-8" y="-8" width="6" height="6" fill="#ea7a5c" />
            <rect x="2" y="-8" width="6" height="6" fill="#dfd2bc" />
            <rect x="-8" y="2" width="6" height="6" fill="#4db890" />
            <rect x="2" y="2" width="6" height="6" fill="#ea7a5c" opacity="0.65" />
            <text x="16" y="4" fill="#ea7a5c" fontSize="10">
              Swarm Harness (4 parallel workers + shared blackboard)
            </text>
          </g>
        </svg>
      </div>

      {/* Controls Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dfd2bc]/14 bg-[#121210] px-4 py-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={resetRace}
            className="border border-[#dfd2bc]/35 bg-[#dfd2bc]/10 px-2.5 py-1 text-[#dfd2bc] hover:bg-[#dfd2bc]/20 transition-colors cursor-pointer"
          >
            Restart Race
          </button>
          <button
            type="button"
            onClick={() => setShowGhosts((g) => !g)}
            className="border border-[#dfd2bc]/20 px-2.5 py-1 text-[#b0a99f] hover:text-[#f3f0ea] transition-colors cursor-pointer"
          >
            {showGhosts ? 'Hide Ghost Branches' : 'Show Ghost Branches'}
          </button>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="border border-[#dfd2bc]/20 px-2.5 py-1 text-[#b0a99f] hover:text-[#f3f0ea] transition-colors cursor-pointer"
          >
            {paused ? 'Resume' : 'Pause'}
          </button>
        </div>
        <span className="text-[10px] text-[#78736a]">
          Live vector simulation · Parallel exploration escapes greedy local basins
        </span>
      </div>
    </figure>
  )
}
