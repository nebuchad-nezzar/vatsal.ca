import { useEffect, useMemo, useRef, useState } from 'react'

interface L3Order {
  id: number
  qty: number
  ageMs: number
}

interface PriceLevel {
  price: number
  side: 'bid' | 'ask'
  orders: L3Order[]
  flash?: 'add' | 'cxl' | 'fill' | null
}

interface TapeEvent {
  seq: number
  kind: 'FILL' | 'ADD' | 'CXL'
  side: 'B' | 'S'
  price: number
  qty: number
  latencyUs: number
}

function makeInitialBook(): { asks: PriceLevel[]; bids: PriceLevel[] } {
  const askPrices = [184.28, 184.27, 184.26, 184.25, 184.24, 184.23]
  const bidPrices = [184.22, 184.21, 184.20, 184.19, 184.18, 184.17]

  let oid = 84100
  const makeLevels = (prices: number[], side: 'bid' | 'ask'): PriceLevel[] =>
    prices.map((price, idx) => {
      const count = 3 + ((idx * 2) % 3)
      const orders: L3Order[] = Array.from({ length: count }, (_, j) => ({
        id: oid++,
        qty: (j === 0 ? 300 : 150) + ((idx + 1) * 100) + ((j * 75) % 250),
        ageMs: 12 + idx * 19 + j * 31,
      }))
      return { price, side, orders, flash: null }
    })

  return {
    asks: makeLevels(askPrices, 'ask'),
    bids: makeLevels(bidPrices, 'bid'),
  }
}

export default function OrderBookHero() {
  const [book, setBook] = useState(() => makeInitialBook())
  const [tape, setTape] = useState<TapeEvent[]>([
    { seq: 90412, kind: 'ADD', side: 'B', price: 184.22, qty: 400, latencyUs: 0.36 },
    { seq: 90411, kind: 'CXL', side: 'S', price: 184.24, qty: 250, latencyUs: 0.29 },
    { seq: 90410, kind: 'FILL', side: 'B', price: 184.23, qty: 300, latencyUs: 0.41 },
    { seq: 90409, kind: 'CXL', side: 'B', price: 184.20, qty: 150, latencyUs: 0.31 },
    { seq: 90408, kind: 'ADD', side: 'S', price: 184.25, qty: 500, latencyUs: 0.38 },
  ])
  const [paused, setPaused] = useState(false)
  const [hoveredKey, setHoveredKey] = useState<string | null>(null)
  const [pulseStage, setPulseStage] = useState(0)
  const [stats, setStats] = useState({ p99Us: 0.42, msgPerSec: 1.44, cancelPct: 91.2 })

  const seqRef = useRef(90413)
  const oidRef = useRef(85200)

  // Respect prefers-reduced-motion on mount
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPaused(true)
    }
  }, [])

  // Live deterministic microstructure tick loop
  useEffect(() => {
    if (paused) return
    const timer = window.setInterval(() => {
      seqRef.current += 1
      const seq = seqRef.current
      setPulseStage((s) => (s + 1) % 4)

      const roll = Math.random()
      const kind: TapeEvent['kind'] = roll < 0.62 ? 'CXL' : roll < 0.88 ? 'ADD' : 'FILL'
      const side: 'B' | 'S' = Math.random() < 0.5 ? 'B' : 'S'
      const latencyUs = Number((kind === 'CXL' ? 0.28 + Math.random() * 0.11 : 0.36 + Math.random() * 0.14).toFixed(2))

      let eventPrice = side === 'B' ? 184.22 : 184.23
      let eventQty = 100 + Math.floor(Math.random() * 5) * 50

      setBook((prev) => {
        const nextAsks = prev.asks.map((l) => ({ ...l, flash: null as PriceLevel['flash'], orders: [...l.orders] }))
        const nextBids = prev.bids.map((l) => ({ ...l, flash: null as PriceLevel['flash'], orders: [...l.orders] }))

        if (kind === 'FILL') {
          const targetArr = side === 'B' ? nextAsks : nextBids
          const lvlIdx = side === 'B' ? targetArr.length - 1 : 0
          const lvl = targetArr[lvlIdx]
          eventPrice = lvl.price
          if (lvl.orders.length > 0) {
            const head = lvl.orders[0]
            const take = Math.min(head.qty, eventQty)
            eventQty = take
            if (head.qty - take <= 50) {
              lvl.orders.shift()
              lvl.orders.push({ id: oidRef.current++, qty: 200 + Math.floor(Math.random() * 4) * 100, ageMs: 2 })
            } else {
              lvl.orders[0] = { ...head, qty: head.qty - take }
            }
          }
          lvl.flash = 'fill'
        } else if (kind === 'CXL') {
          const targetArr = side === 'B' ? nextBids : nextAsks
          const lvlIdx = Math.floor(Math.random() * targetArr.length)
          const lvl = targetArr[lvlIdx]
          eventPrice = lvl.price
          if (lvl.orders.length > 2) {
            const rmIdx = 1 + Math.floor(Math.random() * (lvl.orders.length - 1))
            eventQty = lvl.orders[rmIdx].qty
            lvl.orders.splice(rmIdx, 1)
          } else {
            lvl.orders.push({ id: oidRef.current++, qty: 250, ageMs: 4 })
          }
          lvl.flash = 'cxl'
        } else {
          const targetArr = side === 'B' ? nextBids : nextAsks
          const lvlIdx = Math.floor(Math.random() * targetArr.length)
          const lvl = targetArr[lvlIdx]
          eventPrice = lvl.price
          if (lvl.orders.length < 6) {
            lvl.orders.push({ id: oidRef.current++, qty: eventQty, ageMs: 1 })
          } else {
            lvl.orders[lvl.orders.length - 1] = {
              ...lvl.orders[lvl.orders.length - 1],
              qty: lvl.orders[lvl.orders.length - 1].qty + eventQty,
            }
          }
          lvl.flash = 'add'
        }

        return { asks: nextAsks, bids: nextBids }
      })

      setTape((prev) => [
        { seq, kind, side, price: eventPrice, qty: eventQty, latencyUs },
        ...prev.slice(0, 6),
      ])

      setStats({
        p99Us: Number((0.40 + Math.random() * 0.08).toFixed(2)),
        msgPerSec: Number((1.38 + Math.random() * 0.14).toFixed(2)),
        cancelPct: Number((90.8 + Math.random() * 1.1).toFixed(1)),
      })
    }, 620)

    return () => window.clearInterval(timer)
  }, [paused])

  const triggerSweep = () => {
    const baseSeq = ++seqRef.current
    const newFills: TapeEvent[] = []
    setBook((prev) => {
      const nextAsks = prev.asks.map((l, idx) => {
        const orders = [...l.orders]
        if (idx >= prev.asks.length - 3) {
          const cleared = orders.reduce((s, o) => s + o.qty, 0)
          newFills.push({
            seq: baseSeq + (prev.asks.length - 1 - idx),
            kind: 'FILL',
            side: 'B',
            price: l.price,
            qty: Math.min(cleared, 900),
            latencyUs: 0.44,
          })
          return {
            ...l,
            flash: 'fill' as const,
            orders: [
              { id: oidRef.current++, qty: 150, ageMs: 1 },
              { id: oidRef.current++, qty: 200, ageMs: 2 },
            ],
          }
        }
        return { ...l, flash: null }
      })
      return { asks: nextAsks, bids: prev.bids.map((b) => ({ ...b, flash: null })) }
    })
    seqRef.current += 3
    setPulseStage(2)
    setTape((prev) => [...newFills.reverse(), ...prev].slice(0, 7))
  }

  const triggerCancelBurst = () => {
    const baseSeq = ++seqRef.current
    const cxls: TapeEvent[] = []
    setBook((prev) => {
      const trim = (arr: PriceLevel[], side: 'B' | 'S') =>
        arr.map((l, idx) => {
          if (idx % 2 === 0 && l.orders.length > 2) {
            const popped = l.orders[l.orders.length - 1]
            cxls.push({
              seq: baseSeq + idx,
              kind: 'CXL',
              side,
              price: l.price,
              qty: popped.qty,
              latencyUs: 0.29,
            })
            return { ...l, flash: 'cxl' as const, orders: l.orders.slice(0, -1) }
          }
          return { ...l, flash: null }
        })
      return { asks: trim(prev.asks, 'S'), bids: trim(prev.bids, 'B') }
    })
    seqRef.current += 4
    setPulseStage(1)
    setTape((prev) => [...cxls.slice(0, 3), ...prev].slice(0, 7))
  }

  const maxDepth = useMemo(() => {
    const all = [...book.asks, ...book.bids]
    return Math.max(
      1400,
      ...all.map((l) => l.orders.reduce((sum, o) => sum + o.qty, 0)),
    )
  }, [book])

  const hoveredLevel = useMemo(() => {
    if (!hoveredKey) return null
    return [...book.asks, ...book.bids].find((l) => `${l.side}-${l.price}` === hoveredKey) ?? null
  }, [book, hoveredKey])

  const bestAsk = book.asks[book.asks.length - 1]?.price ?? 184.23
  const bestBid = book.bids[0]?.price ?? 184.22
  const midPrice = ((bestAsk + bestBid) / 2).toFixed(3)
  const spreadBps = (((bestAsk - bestBid) / Number(midPrice)) * 10000).toFixed(2)

  return (
    <figure className="not-prose my-8 border border-[#dfd2bc]/18 bg-[#0d0d0c] text-[#f3f0ea] font-mono select-none">
      {/* Top hairline telemetry header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfd2bc]/14 px-4 py-2.5 text-[11px] tracking-tight">
        <div className="flex items-center gap-2.5">
          <span className="inline-block h-2 w-2 bg-[#4db890]" />
          <span className="uppercase tracking-widest text-[#dfd2bc]">
            L3 Matching Engine · Live Book
          </span>
          <span className="hidden sm:inline text-[#9b958b]">NVDA / XNAS-ITCH</span>
        </div>
        <div className="flex items-center gap-4 tabular-nums text-[#b0a99f]">
          <span>
            p99 <strong className="text-[#dfd2bc] font-medium">{stats.p99Us.toFixed(2)} µs</strong>
          </span>
          <span className="hidden sm:inline">
            THRU <strong className="text-[#4db890] font-medium">{stats.msgPerSec.toFixed(2)}M/s</strong>
          </span>
          <span className="hidden md:inline">
            CXL <strong className="text-[#ea7a5c] font-medium">{stats.cancelPct}%</strong>
          </span>
          <img
            src="/logo.png"
            alt=""
            aria-hidden="true"
            className="h-4 w-auto opacity-75"
          />
        </div>
      </div>

      {/* Main 2-column viewport */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#dfd2bc]/14">
        {/* Left: L3 Price-Time Priority Depth Ladder */}
        <div className="lg:col-span-7 p-4">
          <div className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-wider text-[#8c867c]">
            <span>Price (USD)</span>
            <span>L3 FIFO Queue Segments (Hover to inspect)</span>
            <span>Depth</span>
          </div>

          {/* Asks */}
          <div className="space-y-1">
            {book.asks.map((lvl) => {
              const total = lvl.orders.reduce((s, o) => s + o.qty, 0)
              const key = `${lvl.side}-${lvl.price}`
              const isHovered = hoveredKey === key
              return (
                <div
                  key={key}
                  onMouseEnter={() => setHoveredKey(key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  className={`grid grid-cols-[64px_1fr_54px] items-center gap-2 px-1.5 py-0.5 text-xs tabular-nums transition-colors ${
                    lvl.flash === 'fill'
                      ? 'bg-[#dfd2bc]/20'
                      : lvl.flash === 'cxl'
                        ? 'bg-[#ea7a5c]/12'
                        : isHovered
                          ? 'bg-[#dfd2bc]/8'
                          : ''
                  }`}
                >
                  <span className="text-[#ea7a5c]">{lvl.price.toFixed(2)}</span>
                  <div className="flex h-4 items-center gap-[2px] overflow-hidden bg-[#161614] px-[2px]">
                    {lvl.orders.map((o, idx) => (
                      <div
                        key={o.id}
                        style={{ width: `${Math.max(4, (o.qty / maxDepth) * 100)}%` }}
                        className={`h-2.5 transition-all duration-200 ${
                          idx === 0 ? 'bg-[#ea7a5c]/80' : 'bg-[#ea7a5c]/35 border-r border-[#0d0d0c]'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-right text-[#b0a99f]">{total.toLocaleString()}</span>
                </div>
              )
            })}
          </div>

          {/* Spread Hairline */}
          <div className="my-2.5 flex items-center justify-between border-y border-[#dfd2bc]/18 bg-[#151412] px-2 py-1.5 text-[11px] tabular-nums">
            <span className="text-[#dfd2bc]">
              MID <strong>{midPrice}</strong>
            </span>
            <span className="text-[#9b958b]">
              SPREAD {(bestAsk - bestBid).toFixed(2)} ({spreadBps} bps)
            </span>
            <span className="text-[#4db890] text-[10px] uppercase">FIFO · O(1) CXL</span>
          </div>

          {/* Bids */}
          <div className="space-y-1">
            {book.bids.map((lvl) => {
              const total = lvl.orders.reduce((s, o) => s + o.qty, 0)
              const key = `${lvl.side}-${lvl.price}`
              const isHovered = hoveredKey === key
              return (
                <div
                  key={key}
                  onMouseEnter={() => setHoveredKey(key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  className={`grid grid-cols-[64px_1fr_54px] items-center gap-2 px-1.5 py-0.5 text-xs tabular-nums transition-colors ${
                    lvl.flash === 'fill'
                      ? 'bg-[#dfd2bc]/20'
                      : lvl.flash === 'add'
                        ? 'bg-[#4db890]/14'
                        : isHovered
                          ? 'bg-[#dfd2bc]/8'
                          : ''
                  }`}
                >
                  <span className="text-[#4db890]">{lvl.price.toFixed(2)}</span>
                  <div className="flex h-4 items-center gap-[2px] overflow-hidden bg-[#161614] px-[2px]">
                    {lvl.orders.map((o, idx) => (
                      <div
                        key={o.id}
                        style={{ width: `${Math.max(4, (o.qty / maxDepth) * 100)}%` }}
                        className={`h-2.5 transition-all duration-200 ${
                          idx === 0 ? 'bg-[#4db890]/80' : 'bg-[#4db890]/35 border-r border-[#0d0d0c]'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-right text-[#b0a99f]">{total.toLocaleString()}</span>
                </div>
              )
            })}
          </div>

          {/* L3 Hover Inspector Bar */}
          <div className="mt-3 min-h-[28px] border-t border-[#dfd2bc]/12 pt-2 text-[11px] tabular-nums text-[#9b958b]">
            {hoveredLevel ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className={hoveredLevel.side === 'bid' ? 'text-[#4db890]' : 'text-[#ea7a5c]'}>
                  {hoveredLevel.side.toUpperCase()} {hoveredLevel.price.toFixed(2)}
                </span>
                <span>{hoveredLevel.orders.length} orders in FIFO queue:</span>
                {hoveredLevel.orders.slice(0, 4).map((o, i) => (
                  <span key={o.id} className="text-[#dfd2bc]">
                    [{i + 1}] #{o.id} ({o.qty})
                  </span>
                ))}
              </div>
            ) : (
              <span>Hover any price level to inspect individual L3 orders and FIFO queue priority.</span>
            )}
          </div>
        </div>

        {/* Right: Single-Threaded Pipeline SVG + Live Execution Tape */}
        <div className="lg:col-span-5 flex flex-col justify-between p-4">
          {/* Vector Pipeline */}
          <div>
            <div className="mb-2 text-[10px] uppercase tracking-wider text-[#8c867c]">
              Deterministic Single-Thread Pipeline
            </div>
            <svg
              viewBox="0 0 360 76"
              className="w-full h-auto border border-[#dfd2bc]/12 bg-[#121210]"
              aria-label="Order matching pipeline"
            >
              {[
                { x: 10, label: 'NIC / SBE', sub: '0.11 µs' },
                { x: 98, label: 'RING BUF', sub: '0.04 µs' },
                { x: 186, label: 'MATCHER', sub: '0.19 µs' },
                { x: 274, label: 'SEQ LOG', sub: '0.08 µs' },
              ].map((node, idx) => {
                const active = pulseStage === idx
                return (
                  <g key={node.label}>
                    <rect
                      x={node.x}
                      y={16}
                      width={74}
                      height={44}
                      fill={active ? 'rgba(223,210,188,0.12)' : '#0d0d0c'}
                      stroke={active ? '#dfd2bc' : 'rgba(223,210,188,0.22)'}
                      strokeWidth={active ? 1.2 : 0.8}
                    />
                    <text
                      x={node.x + 37}
                      y={35}
                      textAnchor="middle"
                      fill={active ? '#f3f0ea' : '#b0a99f'}
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {node.label}
                    </text>
                    <text
                      x={node.x + 37}
                      y={49}
                      textAnchor="middle"
                      fill={active ? '#4db890' : '#78736a'}
                      fontSize="8.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {node.sub}
                    </text>
                    {idx < 3 && (
                      <line
                        x1={node.x + 74}
                        y1={38}
                        x2={node.x + 88}
                        y2={38}
                        stroke={active ? '#dfd2bc' : 'rgba(223,210,188,0.28)'}
                        strokeWidth={1.2}
                      />
                    )}
                  </g>
                )
              })}
            </svg>
          </div>

          {/* Live Event Tape */}
          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-[10px] uppercase tracking-wider text-[#8c867c]">
              <span>Engine Event Tape</span>
              <span>Proc Latency</span>
            </div>
            <div className="divide-y divide-[#dfd2bc]/8 border border-[#dfd2bc]/12 bg-[#11110f] text-[11px] tabular-nums">
              {tape.map((ev) => (
                <div key={`${ev.seq}-${ev.kind}`} className="grid grid-cols-[54px_42px_60px_50px_1fr] items-center px-2.5 py-1.5">
                  <span className="text-[#78736a]">#{ev.seq}</span>
                  <span
                    className={
                      ev.kind === 'FILL'
                        ? 'text-[#dfd2bc] font-semibold'
                        : ev.kind === 'ADD'
                          ? 'text-[#4db890]'
                          : 'text-[#ea7a5c]'
                    }
                  >
                    {ev.kind}
                  </span>
                  <span className="text-[#f3f0ea]">{ev.price.toFixed(2)}</span>
                  <span className="text-[#b0a99f]">{ev.qty}</span>
                  <span className="text-right text-[#8c867c]">{ev.latencyUs.toFixed(2)} µs</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Controls Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dfd2bc]/14 bg-[#121210] px-4 py-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={triggerSweep}
            className="border border-[#dfd2bc]/35 bg-[#dfd2bc]/10 px-2.5 py-1 text-[#dfd2bc] hover:bg-[#dfd2bc]/20 transition-colors cursor-pointer"
          >
            Inject Market Sweep
          </button>
          <button
            type="button"
            onClick={triggerCancelBurst}
            className="border border-[#ea7a5c]/35 bg-[#ea7a5c]/10 px-2.5 py-1 text-[#ea7a5c] hover:bg-[#ea7a5c]/20 transition-colors cursor-pointer"
          >
            Burst Cancels
          </button>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="border border-[#dfd2bc]/20 px-2.5 py-1 text-[#b0a99f] hover:text-[#f3f0ea] hover:border-[#dfd2bc]/40 transition-colors cursor-pointer"
          >
            {paused ? 'Resume Feed' : 'Pause'}
          </button>
        </div>
        <span className="text-[10px] text-[#78736a]">
          Interactive simulation · Zero-allocation price-time matching
        </span>
      </div>
    </figure>
  )
}
