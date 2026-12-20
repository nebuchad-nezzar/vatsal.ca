import Timeline from './Timeline'

const timelineData = [
  {
    title: '2025 – 2026',
    content: (
      <div>
        <h4 className="text-lg md:text-2xl font-semibold text-foreground mb-2">
          Quantitative Research Analyst & Developer — Black Swan Dexteritas
        </h4>
        <p className="text-sm md:text-base text-muted-foreground mb-4 leading-relaxed">
          Served as the sole software engineer on a lean investment desk, migrating workflows from manual spreadsheets to an automated portfolio management, options Greek risk tracking, and execution platform across 100+ Interactive Brokers (IBKR) sub-accounts using Python (asyncio), TimescaleDB, and TypeScript. Pursuing an MSc in Financial Engineering at WorldQuant University.
        </p>
        <div className="flex flex-wrap gap-2">
          {['Python (asyncio)', 'TimescaleDB', 'IBKR TWS/Web API', 'TypeScript', 'Options Greeks & Volatility', 'Multi-Account Execution'].map((tag) => (
            <span key={tag} className="px-2.5 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20">
              {tag}
            </span>
          ))}
        </div>
      </div>
    ),
  },
  {
    title: '2023 – 2025',
    content: (
      <div>
        <h4 className="text-lg md:text-2xl font-semibold text-foreground mb-2">
          M.Sc. in Analytics (AI Specialization) — Northeastern University
        </h4>
        <p className="text-sm md:text-base text-muted-foreground mb-4 leading-relaxed">
          Graduated with a specialization in Artificial Intelligence in Toronto. Focused on statistical machine learning, deep learning, quantitative modeling, NLP, and large-scale data engineering.
        </p>
        <div className="flex flex-wrap gap-2">
          {['Machine Learning', 'Deep Learning', 'NLP & LLM Agents', 'Quantitative Modeling', 'Python & SQL'].map((tag) => (
            <span key={tag} className="px-2.5 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20">
              {tag}
            </span>
          ))}
        </div>
      </div>
    ),
  },
  {
    title: '2021 – 2023',
    content: (
      <div>
        <h4 className="text-lg md:text-2xl font-semibold text-foreground mb-2">
          Software Engineer — HexaWind & HexaForce (Hexaware)
        </h4>
        <p className="text-sm md:text-base text-muted-foreground mb-4 leading-relaxed">
          Engineered a high-throughput transaction concurrency engine handling 100,000+ daily transactions (+60% settlement speed) across 120,000+ multi-currency wallets, and co-architected a low-latency MQTT vehicle telemetry pipeline (-40% latency, +50% peak throughput).
        </p>
        <div className="flex flex-wrap gap-2">
          {['Distributed Systems', 'Concurrency Control', 'Multi-Asset Wallets', 'MQTT Telemetry', 'Published Research'].map((tag) => (
            <span key={tag} className="px-2.5 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20">
              {tag}
            </span>
          ))}
        </div>
      </div>
    ),
  },
  {
    title: '2016 – 2021',
    content: (
      <div>
        <h4 className="text-lg md:text-2xl font-semibold text-foreground mb-2">
          B.E. in Information Technology — Manipal University
        </h4>
        <p className="text-sm md:text-base text-muted-foreground mb-4 leading-relaxed">
          Completed undergraduate studies in Information Technology with a foundation in algorithms, data structures, database systems, and concurrency control—culminating in a peer-reviewed publication on e-wallet transaction concurrency.
        </p>
        <div className="flex flex-wrap gap-2">
          {['Algorithms & Data Structures', 'Database Systems', 'Concurrency Control', 'Software Engineering'].map((tag) => (
            <span key={tag} className="px-2.5 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20">
              {tag}
            </span>
          ))}
        </div>
      </div>
    ),
  },
]

export default function JourneyTimeline() {
  return (
    <section className="mt-16">
      <div className="mb-8">
        <h2 className="text-2xl font-medium">Journey</h2>
        <p className="text-sm text-muted-foreground mt-1">
          From engineering foundations to quantitative finance & AI research.
        </p>
      </div>
      <Timeline data={timelineData} />
    </section>
  )
}
