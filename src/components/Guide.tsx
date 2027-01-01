import { useState } from 'react'
import { Icon } from './Art'

const lessons = [
  [
    'Search a former name',
    'Everline Foods Pvt Ltd',
    'The results show the current name alongside the former one, so you can trace a name change.',
  ],
  [
    'Separate similar names',
    'Chandika Textiles',
    'Filter by state and status. Select up to three companies to compare their CINs, dates and paid-up capital.',
  ],
  [
    'Check a company number',
    'U63241UP2023PTC100000',
    'An exact CIN identifies one record. If you mistype a character, check the suggested number before using it.',
  ],
] as const

export function Guide({ run }: { run: (value: string) => void }) {
  const [selected, set] = useState(0)
  const [, query, description] = lessons[selected]
  return (
    <section className="wrap grid manual" id="guide">
      <div>
        <h2>How it works</h2>
        {lessons.map(([title], i) => (
          <button
            key={title}
            aria-pressed={selected === i}
            onClick={() => set(i)}
          >
            {title}
            <Icon name="rise" size={16} />
          </button>
        ))}
      </div>
      <aside aria-live="polite">
        <span>Example search</span>
        <h3 key={query}>{query}</h3>
        <p>{description}</p>
        <button className="primary" onClick={() => run(query)}>
          Try this search
        </button>
      </aside>
      <footer>
        FirmIndex uses 600 fictional companies. No live registry or GST records
        are included.
      </footer>
    </section>
  )
}
