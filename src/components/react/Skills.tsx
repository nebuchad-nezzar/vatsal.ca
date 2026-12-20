'use client'

import { useMemo } from 'react'
import { InfiniteScroll } from './InfiniteScroll'
import { getIcon } from './SkillsIconLoader'

type Category = {
  text: string
  logo: string
}

type Technologies = {
  [key: string]: Category[]
}

// 3 Focused Pillars aligned strictly with Quantitative Systems, Derivatives & Financial AI
const technologies: Technologies = {
  'Languages & Data Infrastructure': [
    { text: 'Python (asyncio)', logo: 'simple-icons:python' },
    { text: 'SQL', logo: 'lucide:database' },
    { text: 'TimescaleDB', logo: 'lucide:database' },
    { text: 'PostgreSQL', logo: 'lucide:database' },
    { text: 'TypeScript', logo: 'lucide:cpu' },
    { text: 'C++', logo: 'simple-icons:cplusplus' },
    { text: 'R', logo: 'simple-icons:r' },
    { text: 'Docker', logo: 'mdi:docker' },
  ],
  'Quantitative Systems & Derivatives': [
    { text: 'Options Pricing & Greeks', logo: 'lucide:line-chart' },
    { text: 'Implied Volatility Surfaces', logo: 'lucide:activity' },
    { text: 'Systematic Backtesting', logo: 'lucide:refresh-cw' },
    { text: 'Portfolio Reconciliation', logo: 'lucide:layers' },
    { text: 'Risk Analytics (VaR / ES)', logo: 'lucide:shield' },
    { text: 'Interactive Brokers API', logo: 'lucide:network' },
    { text: 'Event-Driven Pipelines', logo: 'lucide:zap' },
  ],
  'Research, ML & Financial AI': [
    { text: 'Pandas & NumPy', logo: 'simple-icons:pandas' },
    { text: 'SciPy & Statsmodels', logo: 'lucide:calculator' },
    { text: 'PyTorch', logo: 'simple-icons:pytorch' },
    { text: 'Factor Models & Attribution', logo: 'lucide:trending-up' },
    { text: 'Pydantic & Data Validation', logo: 'lucide:shield' },
    { text: 'FastAPI & WebSockets', logo: 'lucide:network' },
    { text: 'LLM & Agentic Workflows', logo: 'lucide:bar-chart' },
  ],
}

export default function Skills() {
  const categories = useMemo(() => Object.keys(technologies), [])

  return (
    <div className="flex flex-col gap-4">
      {categories.map((category, idx) => {
        const techs = technologies[category]
        const isReverse = idx % 2 === 1

        return (
          <div key={category}>
            <InfiniteScroll direction={isReverse ? 'reverse' : 'normal'}>
              {techs.map((tech) => {
                const IconComponent = getIcon(tech.logo)

                return (
                  <div
                    key={tech.text}
                    className="flex items-center gap-2 rounded-full border border-border bg-card/60 px-4 py-2 text-sm font-medium text-foreground shadow-sm backdrop-blur-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                  >
                    {IconComponent && <IconComponent className="size-4 text-primary shrink-0" />}
                    <span className="whitespace-nowrap">{tech.text}</span>
                  </div>
                )
              })}
            </InfiniteScroll>
          </div>
        )
      })}
    </div>
  )
}
