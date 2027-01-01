import { useState } from 'react'

export default function SwarmScalingCalculator() {
  const [workers, setWorkers] = useState(6)
  const [rho, setRho] = useState(0.15) // correlation: 0.05 diverse -> 0.70 clones
  const [serialFrac, setSerialFrac] = useState(0.15) // Amdahl serial fraction

  const pBase = 0.2
  const nEff = workers / (1 + (workers - 1) * rho)
  const hitProb = (1 - Math.pow(1 - pBase, nEff)) * 100
  const speedup = 1 / (serialFrac + (1 - serialFrac) / workers)

  const W = 760
  const H = 290
  const leftX = 52
  const plotW = 290
  const rightX = 432
  const topY = 26
  const plotH = 205

  const ns = Array.from({ length: 16 }, (_, i) => i + 1)

  const xLeft = (n: number) => leftX + ((n - 1) / 15) * plotW
  const yNeff = (val: number) => topY + plotH * (1 - Math.min(16, val) / 16)

  const xRight = (n: number) => rightX + ((n - 1) / 15) * plotW
  const ySpeed = (val: number) => topY + plotH * (1 - Math.min(10, val) / 10)

  const neffCurve = (r: number) =>
    ns.map((n, i) => `${i === 0 ? 'M' : 'L'} ${xLeft(n).toFixed(1)} ${yNeff(n / (1 + (n - 1) * r)).toFixed(1)}`).join(' ')

  const speedCurve = (s: number) =>
    ns.map((n, i) => `${i === 0 ? 'M' : 'L'} ${xRight(n).toFixed(1)} ${ySpeed(1 / (s + (1 - s) / n)).toFixed(1)}`).join(' ')

  return (
    <figure className="not-prose my-10 border border-[#dfd2bc]/18 bg-[#0d0d0c] font-mono text-[#f3f0ea] select-none">
      {/* Telemetry Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfd2bc]/14 px-5 py-3 text-[11px] tabular-nums">
        <span className="uppercase tracking-widest text-[#dfd2bc]">
          Interactive Swarm Scaling Lab · Diversity vs. Amdahl Ceiling
        </span>
        <div className="flex flex-wrap items-center gap-4 text-[#b0a99f]">
          <span>
            N_eff <strong className="text-[#ea7a5c]">{nEff.toFixed(2)}</strong> / {workers}
          </span>
          <span>
            P(hit) <strong className="text-[#4db890]">{hitProb.toFixed(1)}%</strong>
          </span>
          <span>
            SPEEDUP <strong className="text-[#dfd2bc]">{speedup.toFixed(2)}×</strong>
          </span>
        </div>
      </div>

      {/* Dual SVG Plots */}
      <div className="p-4">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto bg-[#11110f] border border-[#dfd2bc]/12">
          {/* LEFT PANEL: Effective Independent Thinkers N_eff */}
          <text x={leftX} y="16" fill="#dfd2bc" fontSize="10" fontWeight="600">
            EFFECTIVE INDEPENDENT THINKERS (N_eff)
          </text>
          {[0, 4, 8, 12, 16].map((t) => (
            <g key={`l-${t}`}>
              <line x1={leftX} y1={yNeff(t)} x2={leftX + plotW} y2={yNeff(t)} stroke="rgba(223,210,188,0.09)" strokeDasharray="2 3" />
              <text x={leftX - 8} y={yNeff(t) + 3} textAnchor="end" fill="#8c867c" fontSize="9">
                {t}
              </text>
            </g>
          ))}
          {[1, 4, 8, 12, 16].map((n) => (
            <text key={`lx-${n}`} x={xLeft(n)} y={topY + plotH + 18} textAnchor="middle" fill="#8c867c" fontSize="9">
              N={n}
            </text>
          ))}
          {/* Reference curves: Ideal (rho=0), Clones (rho=0.55) */}
          <path d={neffCurve(0)} fill="none" stroke="rgba(223,210,188,0.22)" strokeDasharray="4 4" strokeWidth="1.2" />
          <path d={neffCurve(0.55)} fill="none" stroke="#4f98ea" strokeOpacity="0.45" strokeWidth="1.4" />
          {/* Active rho curve */}
          <path d={neffCurve(rho)} fill="none" stroke="#ea7a5c" strokeWidth="2.2" />
          <circle cx={xLeft(workers)} cy={yNeff(nEff)} r="5" fill="#0d0d0c" stroke="#ea7a5c" strokeWidth="2.2" />
          <text x={leftX + plotW} y={topY + 14} textAnchor="end" fill="#78736a" fontSize="8.5">
            dashed: ideal (ρ=0) · blue: clones (ρ=0.55)
          </text>

          {/* RIGHT PANEL: Amdahl Wall-Clock Speedup S(N) */}
          <text x={rightX} y="16" fill="#dfd2bc" fontSize="10" fontWeight="600">
            AMDAHL WALL-CLOCK SPEEDUP S(N)
          </text>
          {[0, 2, 4, 6, 8, 10].map((t) => (
            <g key={`r-${t}`}>
              <line x1={rightX} y1={ySpeed(t)} x2={rightX + plotW} y2={ySpeed(t)} stroke="rgba(223,210,188,0.09)" strokeDasharray="2 3" />
              <text x={rightX - 8} y={ySpeed(t) + 3} textAnchor="end" fill="#8c867c" fontSize="9">
                {t}×
              </text>
            </g>
          ))}
          {[1, 4, 8, 12, 16].map((n) => (
            <text key={`rx-${n}`} x={xRight(n)} y={topY + plotH + 18} textAnchor="middle" fill="#8c867c" fontSize="9">
              N={n}
            </text>
          ))}
          {/* Asymptote 1/s */}
          {1 / serialFrac <= 10 && (
            <line
              x1={rightX}
              y1={ySpeed(1 / serialFrac)}
              x2={rightX + plotW}
              y2={ySpeed(1 / serialFrac)}
              stroke="#ea7a5c"
              strokeOpacity="0.4"
              strokeDasharray="3 3"
            />
          )}
          <path d={speedCurve(serialFrac)} fill="none" stroke="#4db890" strokeWidth="2.2" />
          <circle cx={xRight(workers)} cy={ySpeed(speedup)} r="5" fill="#0d0d0c" stroke="#4db890" strokeWidth="2.2" />
          <text x={rightX + plotW} y={topY + 14} textAnchor="end" fill="#78736a" fontSize="8.5">
            max cap: {(1 / serialFrac).toFixed(1)}× at s={(serialFrac * 100).toFixed(0)}%
          </text>
        </svg>
      </div>

      {/* Interactive Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[#dfd2bc]/14 bg-[#121210] px-5 py-3 text-[11px] tabular-nums">
        <label className="flex flex-col gap-1">
          <span className="flex justify-between text-[#b0a99f]">
            <span>Workers (N)</span>
            <strong className="text-[#dfd2bc]">{workers}</strong>
          </span>
          <input
            type="range"
            min={1}
            max={16}
            step={1}
            value={workers}
            onChange={(e) => setWorkers(Number(e.target.value))}
            className="accent-[#dfd2bc] cursor-pointer"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="flex justify-between text-[#b0a99f]">
            <span>Correlation (ρ)</span>
            <strong className="text-[#ea7a5c]">{rho.toFixed(2)}</strong>
          </span>
          <input
            type="range"
            min={0.05}
            max={0.7}
            step={0.05}
            value={rho}
            onChange={(e) => setRho(Number(e.target.value))}
            className="accent-[#ea7a5c] cursor-pointer"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="flex justify-between text-[#b0a99f]">
            <span>Serial Merge Tax (s)</span>
            <strong className="text-[#4db890]">{Math.round(serialFrac * 100)}%</strong>
          </span>
          <input
            type="range"
            min={0.05}
            max={0.4}
            step={0.05}
            value={serialFrac}
            onChange={(e) => setSerialFrac(Number(e.target.value))}
            className="accent-[#4db890] cursor-pointer"
          />
        </label>
      </div>
    </figure>
  )
}
