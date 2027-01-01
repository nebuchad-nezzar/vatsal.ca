import { useMemo, useState } from 'react'

type MsgKind = 'cancel' | 'insert' | 'modify' | 'fill'

interface MsgCell {
  idx: number
  kind: MsgKind
  treeNs: number
  flatNs: number
}

const KIND_META: Record<MsgKind, { label: string; color: string; treeNs: number; flatNs: number }> = {
  cancel: { label: 'Cancel', color: '#ea7a5c', treeNs: 195, flatNs: 28 },
  insert: { label: 'New Limit', color: '#4db890', treeNs: 170, flatNs: 42 },
  modify: { label: 'Modify', color: '#4f98ea', treeNs: 220, flatNs: 35 },
  fill: { label: 'Fill', color: '#dfd2bc', treeNs: 260, flatNs: 64 },
}

// Deterministic 100-message institutional order flow sample (91 cancels, 5 inserts, 2 modifies, 2 fills)
const CELLS: MsgCell[] = Array.from({ length: 100 }, (_, idx) => {
  let kind: MsgKind = 'cancel'
  if (idx === 14 || idx === 67) kind = 'fill'
  else if (idx === 29 || idx === 83) kind = 'modify'
  else if (idx === 4 || idx === 22 || idx === 41 || idx === 58 || idx === 91) kind = 'insert'
  const m = KIND_META[kind]
  return { idx, kind, treeNs: m.treeNs, flatNs: m.flatNs }
})

export default function CancelVsInsertMatrix() {
  const [filter, setFilter] = useState<'all' | MsgKind>('all')
  const [selected, setSelected] = useState<MsgCell | null>(null)

  const summary = useMemo(() => {
    const subset = filter === 'all' ? CELLS : CELLS.filter((c) => c.kind === filter)
    const treeTotalUs = (subset.reduce((s, c) => s + c.treeNs, 0) / 1000).toFixed(2)
    const flatTotalUs = (subset.reduce((s, c) => s + c.flatNs, 0) / 1000).toFixed(2)
    const speedup = (Number(treeTotalUs) / Math.max(0.01, Number(flatTotalUs))).toFixed(1)
    return { count: subset.length, treeTotalUs, flatTotalUs, speedup }
  }, [filter])

  return (
    <figure className="not-prose my-8 border border-[#dfd2bc]/18 bg-[#0d0d0c] font-mono text-[#f3f0ea] select-none">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfd2bc]/14 px-4 py-2.5 text-[11px]">
        <span className="uppercase tracking-widest text-[#dfd2bc]">
          100-Message Exchange Window · Why O(1) Cancel Wins
        </span>
        <span aria-live="polite" className="tabular-nums text-[#b0a99f]">
          {summary.count} msgs · RB-Tree <strong className="text-[#ea7a5c]">{summary.treeTotalUs} µs</strong> vs Flat+Hash{' '}
          <strong className="text-[#4db890]">{summary.flatTotalUs} µs</strong> ({summary.speedup}× faster)
        </span>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#dfd2bc]/12 bg-[#121210] px-4 py-2 text-[11px]">
        {(['all', 'cancel', 'insert', 'modify', 'fill'] as const).map((k) => {
          const active = filter === k
          const color = k === 'all' ? '#dfd2bc' : KIND_META[k].color
          const label =
            k === 'all'
              ? 'All (100)'
              : k === 'cancel'
                ? 'Cancel (91%)'
                : k === 'insert'
                  ? 'New Limit (5%)'
                  : k === 'modify'
                    ? 'Modify (2%)'
                    : 'Fill (2%)'
          return (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              aria-pressed={active}
              className="px-2.5 py-1 border text-[10.5px] transition-colors cursor-pointer"
              style={{
                borderColor: active ? color : 'rgba(223,210,188,0.16)',
                backgroundColor: active ? 'rgba(223,210,188,0.10)' : 'transparent',
                color: active ? color : '#8c867c',
              }}
            >
              {label}
            </button>
          )
        })}
      </div>

      {/* 20x5 Interactive SVG Tile Matrix */}
      <div className="p-4">
        <svg
          viewBox="0 0 720 156"
          className="w-full h-auto bg-[#11110f] border border-[#dfd2bc]/10"
          role="img"
          aria-label="100-message order book traffic breakdown matrix"
        >
          {CELLS.map((cell) => {
            const col = cell.idx % 20
            const row = Math.floor(cell.idx / 20)
            const x = 14 + col * 34.8
            const y = 14 + row * 26.5
            const meta = KIND_META[cell.kind]
            const dimmed = filter !== 'all' && filter !== cell.kind
            const isSel = selected?.idx === cell.idx
            return (
              <rect
                key={cell.idx}
                x={x}
                y={y}
                width={28}
                height={20}
                fill={meta.color}
                fillOpacity={dimmed ? 0.06 : isSel ? 0.72 : 0.28}
                stroke={meta.color}
                strokeOpacity={dimmed ? 0.16 : 0.9}
                strokeWidth={isSel ? 1.6 : 0.9}
                className="cursor-pointer"
                tabIndex={0}
                role="button"
                aria-label={`Message #${cell.idx + 1}: ${meta.label}`}
                onMouseEnter={() => setSelected(cell)}
                onClick={() => setSelected(cell)}
              />
            )
          })}
        </svg>

        {/* Bottom Inspection Readout */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums text-[#9b958b]">
          {selected ? (
            <span>
              MSG #{selected.idx + 1} ·{' '}
              <strong style={{ color: KIND_META[selected.kind].color }}>
                {KIND_META[selected.kind].label.toUpperCase()}
              </strong>{' '}
              · RB-Tree: <span className="text-[#ea7a5c]">{selected.treeNs} ns</span> (pointer-chasing) vs.
              Intrusive Hash+Array: <span className="text-[#4db890]">{selected.flatNs} ns</span> (L1 cache hit)
            </span>
          ) : (
            <span>Hover or click any message tile to compare RB-Tree vs. Intrusive Array + Hash Map latency.</span>
          )}
          <span className="text-[#78736a]">Each tile = 1% of ingress flow</span>
        </div>
      </div>
    </figure>
  )
}
