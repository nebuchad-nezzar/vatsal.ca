import { useState } from 'react'

interface AuctionTick {
  price: number
  cumBid: number
  cumAsk: number
}

const TICKS: AuctionTick[] = [
  { price: 184.00, cumBid: 4200, cumAsk: 400 },
  { price: 184.05, cumBid: 3700, cumAsk: 900 },
  { price: 184.10, cumBid: 3100, cumAsk: 1500 },
  { price: 184.15, cumBid: 2600, cumAsk: 2200 },
  { price: 184.20, cumBid: 2350, cumAsk: 2400 }, // Optimal equilibrium! min=2350, imb=50
  { price: 184.25, cumBid: 1800, cumAsk: 3000 },
  { price: 184.30, cumBid: 1200, cumAsk: 3600 },
  { price: 184.35, cumBid: 600, cumAsk: 4100 },
]

const W = 740
const H = 260
const PAD = { top: 24, right: 28, bottom: 38, left: 56 }
const PLOT_W = W - PAD.left - PAD.right
const PLOT_H = H - PAD.top - PAD.bottom
const MAX_Q = 4500

const xFor = (i: number) => PAD.left + (i / (TICKS.length - 1)) * PLOT_W
const yFor = (q: number) => PAD.top + PLOT_H * (1 - q / MAX_Q)

export default function AuctionUncrossVisualizer() {
  const [idx, setIdx] = useState(4) // default to optimal 184.20
  const cur = TICKS[idx]
  const matched = Math.min(cur.cumBid, cur.cumAsk)
  const imbalance = cur.cumBid - cur.cumAsk
  const isOptimal = idx === 4

  const bidPath = TICKS.map((t, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(t.cumBid).toFixed(1)}`).join(' ')
  const askPath = TICKS.map((t, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(t.cumAsk).toFixed(1)}`).join(' ')

  return (
    <figure className="not-prose my-10 border border-[#dfd2bc]/18 bg-[#0d0d0c] font-mono text-[#f3f0ea] select-none">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfd2bc]/14 px-5 py-3 text-[11px] tabular-nums">
        <span className="uppercase tracking-widest text-[#dfd2bc]">
          Opening / Closing Auction Uncross · Click Any Price Tick
        </span>
        <div className="flex items-center gap-4">
          <span>
            PRICE <strong className="text-[#dfd2bc]">${cur.price.toFixed(2)}</strong>
          </span>
          <span>
            MATCHED <strong className="text-[#4db890]">{matched.toLocaleString()} sh</strong>
          </span>
          <span>
            IMB <strong className="text-[#ea7a5c]">{imbalance >= 0 ? `+${imbalance}` : imbalance}</strong>
          </span>
          <img src="/logo.png" alt="" aria-hidden="true" className="h-4 w-auto opacity-75" />
        </div>
      </div>

      {/* SVG Supply / Demand Crossing */}
      <div className="p-4">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto bg-[#11110f] border border-[#dfd2bc]/12">
          {[0, 1500, 3000, 4500].map((q) => (
            <g key={q}>
              <line x1={PAD.left} y1={yFor(q)} x2={PAD.left + PLOT_W} y2={yFor(q)} stroke="rgba(223,210,188,0.09)" strokeDasharray="2 3" />
              <text x={PAD.left - 8} y={yFor(q) + 3} textAnchor="end" fill="#8c867c" fontSize="9">
                {q}
              </text>
            </g>
          ))}

          {/* Matched volume bar at selected tick */}
          <rect
            x={xFor(idx) - 18}
            y={yFor(matched)}
            width={36}
            height={PAD.top + PLOT_H - yFor(matched)}
            fill={isOptimal ? 'rgba(223,210,188,0.18)' : 'rgba(77,184,144,0.12)'}
            stroke={isOptimal ? '#dfd2bc' : '#4db890'}
            strokeWidth="1"
          />

          {/* Cumulative Bid (Teal) and Ask (Coral) Curves */}
          <path d={bidPath} fill="none" stroke="#4db890" strokeWidth="2.2" />
          <path d={askPath} fill="none" stroke="#ea7a5c" strokeWidth="2.2" />

          {/* Interactive Tick Hit Targets */}
          {TICKS.map((t, i) => (
            <g key={t.price} className="cursor-pointer" onClick={() => setIdx(i)}>
              <circle cx={xFor(i)} cy={yFor(t.cumBid)} r={i === idx ? 4.5 : 2.8} fill="#0d0d0c" stroke="#4db890" strokeWidth="1.8" />
              <circle cx={xFor(i)} cy={yFor(t.cumAsk)} r={i === idx ? 4.5 : 2.8} fill="#0d0d0c" stroke="#ea7a5c" strokeWidth="1.8" />
              <text
                x={xFor(i)}
                y={H - 12}
                textAnchor="middle"
                fill={i === idx ? '#dfd2bc' : '#8c867c'}
                fontSize="9.5"
                fontWeight={i === idx ? '600' : '400'}
              >
                {t.price.toFixed(2)}
              </text>
            </g>
          ))}

          <text x={PAD.left + 8} y={PAD.top + 14} fill="#4db890" fontSize="9.5">
            Cumulative Buy Demand D(p)
          </text>
          <text x={PAD.left + PLOT_W - 8} y={PAD.top + 14} textAnchor="end" fill="#ea7a5c" fontSize="9.5">
            Cumulative Sell Supply S(p)
          </text>
        </svg>
      </div>

      {/* Footer Verdict */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dfd2bc]/14 bg-[#121210] px-5 py-2.5 text-[11px]">
        <span className={isOptimal ? 'text-[#4db890]' : 'text-[#b0a99f]'}>
          {isOptimal
            ? 'OPTIMAL CLEARING PRICE ($184.20): Maximizes matched volume (2,350 sh) with minimal residual imbalance (-50 sh).'
            : `Sub-optimal candidate ($${cur.price.toFixed(2)}): leaves ${(2350 - matched).toLocaleString()} executable shares unmatched.`}
        </span>
        <button
          type="button"
          onClick={() => setIdx(4)}
          className="border border-[#dfd2bc]/30 px-2.5 py-0.5 text-[10.5px] text-[#dfd2bc] hover:bg-[#dfd2bc]/15 cursor-pointer"
        >
          Jump to Clearing Price
        </button>
      </div>
    </figure>
  )
}
