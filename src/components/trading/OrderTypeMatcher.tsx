import { useState } from 'react'

type OrderTypeId = 'limit' | 'ioc' | 'fok' | 'post_only' | 'iceberg'

interface OrderScenario {
  id: OrderTypeId
  name: string
  tagline: string
  incoming: string
  steps: { action: string; verdict: 'FILL' | 'REST' | 'CANCEL' | 'REJECT' | 'REPLENISH'; detail: string }[]
  summary: string
}

const BOOK_ASKS = [
  { price: '184.25', qty: 600 },
  { price: '184.24', qty: 400 },
  { price: '184.23', qty: 300 },
]
const BOOK_BIDS = [
  { price: '184.22', qty: 500 },
  { price: '184.21', qty: 700 },
]

const SCENARIOS: Record<OrderTypeId, OrderScenario> = {
  limit: {
    id: 'limit',
    name: 'Limit (GTC)',
    tagline: 'Crosses eligible asks, rests any unfilled remainder in FIFO queue',
    incoming: 'BUY 500 @ 184.23 (GTC)',
    steps: [
      { action: 'Match 184.23', verdict: 'FILL', detail: 'Fills 300 sh against best ask @ 184.23 (clears level)' },
      { action: 'Check 184.24', verdict: 'REST', detail: '184.24 > limit 184.23 — stop matching' },
      { action: 'Insert Bid', verdict: 'REST', detail: 'Remaining 200 sh rests as new Best Bid @ 184.23' },
    ],
    summary: '300 filled · 200 resting · Spread tightens to 184.23 / 184.24',
  },
  ioc: {
    id: 'ioc',
    name: 'IOC (Immediate or Cancel)',
    tagline: 'Fills whatever is immediately available, cancels any remainder without resting',
    incoming: 'BUY 500 @ 184.23 (IOC)',
    steps: [
      { action: 'Match 184.23', verdict: 'FILL', detail: 'Fills 300 sh immediately @ 184.23' },
      { action: 'Remainder 200', verdict: 'CANCEL', detail: 'Unfilled 200 sh cancelled immediately — never enters book' },
    ],
    summary: '300 filled · 200 cancelled · Zero resting footprint left behind',
  },
  fok: {
    id: 'fok',
    name: 'FOK (Fill or Kill)',
    tagline: 'All-or-nothing check before mutating book state',
    incoming: 'BUY 500 @ 184.23 (FOK)',
    steps: [
      { action: 'Pre-Scan Depth', verdict: 'REJECT', detail: 'Available qty @ ≤184.23 is 300 sh < required 500 sh' },
      { action: 'Atomic Abort', verdict: 'CANCEL', detail: 'Entire 500 sh order killed — zero fills, zero book mutation' },
    ],
    summary: '0 filled · 500 killed · Book untouched (atomic all-or-nothing)',
  },
  post_only: {
    id: 'post_only',
    name: 'Post-Only (ALO)',
    tagline: 'Guarantees maker fee rebate by rejecting if order would cross the spread',
    incoming: 'BUY 300 @ 184.23 (POST-ONLY)',
    steps: [
      { action: 'Cross Check', verdict: 'REJECT', detail: 'Limit 184.23 >= Best Ask 184.23 — would take liquidity!' },
      { action: 'Rebate Guard', verdict: 'CANCEL', detail: 'Engine rejects/cancels immediately to prevent taker fee' },
    ],
    summary: '0 filled · Protected market maker from paying taker fee',
  },
  iceberg: {
    id: 'iceberg',
    name: 'Iceberg (Reserve)',
    tagline: 'Shows small visible peak, hides bulk reserve; replenished peak loses time priority',
    incoming: 'RESTING SELL 2,000 @ 184.23 (Display: 300 | Hidden: 1,700)',
    steps: [
      { action: 'Sweep 300', verdict: 'FILL', detail: 'Aggressive buyer sweeps visible 300 sh peak @ 184.23' },
      { action: 'Reload Peak', verdict: 'REPLENISH', detail: 'Engine reveals next 300 sh from hidden reserve (1,400 left)' },
      { action: 'Queue Reset', verdict: 'REST', detail: 'New 300 sh peak receives NEW timestamp — moves to back of FIFO queue' },
    ],
    summary: '300 filled · 300 replenished at back of queue · 1,400 hidden',
  },
}

const VERDICT_STYLE: Record<string, { color: string; bg: string }> = {
  FILL: { color: '#4db890', bg: 'rgba(77,184,144,0.14)' },
  REST: { color: '#dfd2bc', bg: 'rgba(223,210,188,0.12)' },
  CANCEL: { color: '#ea7a5c', bg: 'rgba(234,122,92,0.12)' },
  REJECT: { color: '#ea7a5c', bg: 'rgba(234,122,92,0.18)' },
  REPLENISH: { color: '#4f98ea', bg: 'rgba(79,152,234,0.14)' },
}

export default function OrderTypeMatcher() {
  const [selected, setSelected] = useState<OrderTypeId>('limit')
  const cur = SCENARIOS[selected]

  return (
    <figure className="not-prose my-10 border border-[#dfd2bc]/18 bg-[#0d0d0c] font-mono text-[#f3f0ea] select-none">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfd2bc]/14 px-5 py-3 text-[11px]">
        <span className="uppercase tracking-widest text-[#dfd2bc]">
          Order-Type Execution Simulator · Price-Time Engine Rules
        </span>
        <img src="/logo.png" alt="" aria-hidden="true" className="h-4 w-auto opacity-75" />
      </div>

      {/* Order-Type Tabs */}
      <div className="flex flex-wrap border-b border-[#dfd2bc]/14 bg-[#121210] text-[11px]">
        {(Object.keys(SCENARIOS) as OrderTypeId[]).map((id) => {
          const active = selected === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSelected(id)}
              className={`px-4 py-2.5 border-r border-[#dfd2bc]/12 transition-colors cursor-pointer ${
                active ? 'bg-[#dfd2bc]/14 text-[#dfd2bc] font-semibold' : 'text-[#8c867c] hover:text-[#f3f0ea]'
              }`}
            >
              {SCENARIOS[id].name}
            </button>
          )
        })}
      </div>

      {/* 2-Column Body: Book Snapshot + Execution Trace */}
      <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-[#dfd2bc]/14">
        {/* Left: Resting Book Snapshot */}
        <div className="md:col-span-4 p-4 bg-[#10100e]">
          <div className="text-[10px] uppercase tracking-wider text-[#8c867c] mb-2">
            Initial Book State
          </div>
          <div className="space-y-1 text-xs tabular-nums">
            {BOOK_ASKS.map((a) => (
              <div
                key={a.price}
                className={`flex justify-between px-2 py-1 border ${
                  a.price === '184.23'
                    ? 'border-[#ea7a5c]/50 bg-[#ea7a5c]/10 text-[#ea7a5c]'
                    : 'border-[#dfd2bc]/10 text-[#b0a99f]'
                }`}
              >
                <span>ASK {a.price}</span>
                <span>{a.qty} sh</span>
              </div>
            ))}
            <div className="my-1.5 border-y border-[#dfd2bc]/16 py-1 text-center text-[10px] text-[#dfd2bc]">
              SPREAD 0.01 · BEST 184.22 / 184.23
            </div>
            {BOOK_BIDS.map((b) => (
              <div
                key={b.price}
                className="flex justify-between px-2 py-1 border border-[#dfd2bc]/10 text-[#4db890]"
              >
                <span>BID {b.price}</span>
                <span>{b.qty} sh</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Incoming Order + Step-by-Step Engine Verdict */}
        <div className="md:col-span-8 p-4 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-[10px] uppercase tracking-wider text-[#8c867c]">Incoming Instruction</span>
              <span className="px-2 py-0.5 text-[11px] border border-[#dfd2bc]/35 bg-[#dfd2bc]/10 text-[#dfd2bc]">
                {cur.incoming}
              </span>
            </div>
            <p className="text-[11px] text-[#9b958b] mb-3">{cur.tagline}</p>

            <div className="space-y-2">
              {cur.steps.map((s, idx) => {
                const st = VERDICT_STYLE[s.verdict]
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-[24px_84px_1fr] items-center gap-2 border border-[#dfd2bc]/10 bg-[#11110f] px-3 py-2 text-[11px]"
                  >
                    <span className="text-[#78736a]">0{idx + 1}</span>
                    <span
                      className="text-center py-0.5 text-[10px] font-semibold border"
                      style={{ color: st.color, backgroundColor: st.bg, borderColor: st.color }}
                    >
                      {s.verdict}
                    </span>
                    <span className="text-[#f3f0ea]">
                      <strong className="text-[#dfd2bc]">{s.action}:</strong> {s.detail}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#dfd2bc]/12 text-[11px] text-[#4db890] tabular-nums">
            Outcome: {cur.summary}
          </div>
        </div>
      </div>
    </figure>
  )
}
