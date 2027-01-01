import { ReportButton } from './reports/ReportButton'
import { lazy, Suspense } from 'react'
import { useLayoutEffect, useState, useRef, useEffect, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { parseCompanies, type Company } from './data.ts'
import { prepare, search, type Hit } from './search.ts'
import { Icon, Skyline } from './components/Art.tsx'
import './styles/style.css'
import './styles/home.css'
import './styles/glass.css'
import '@fontsource-variable/manrope'
import '@fontsource/instrument-serif/latin-400-italic.css'
import './styles/precision.css'
import { Wave } from './components/Wave.tsx'
import { Pagination } from './components/Pagination'
import { Guide } from './components/Guide.tsx'

// A tab left open across builds may still request an old, hashed asset.
function ReloadControl() {
  return (
    <button className="outline" onClick={() => window.location.reload()}>
      Reload to restore controls
    </button>
  )
}
const Filters = lazy(() =>
  import('./components/Filters.tsx').catch(() => ({ default: ReloadControl })),
)
const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})
const calendar = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})
const date = (c: Company) => calendar.format(new Date(c.date))
const pageSize = 20
const options = (items: string[]) => [...new Set(items)].sort()
const params = new URLSearchParams(location.search)

function CopyNumber({ cin }: { cin: string }) {
  const [notice, set] = useState('')
  const code = useRef<HTMLElement>(null)
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => set(''), 2200)
      return () => clearTimeout(timer)
    }
  }, [notice])
  async function copy() {
    try {
      await navigator.clipboard.writeText(cin)
      set('Copied')
    } catch {
      window.getSelection()?.selectAllChildren(code.current!)
      set('Select and copy manually')
    }
  }
  return (
    <div className="number">
      <code ref={code}>{cin}</code>
      <button onClick={copy} title="Copy CIN" aria-label={'Copy CIN ' + cin}>
        <Icon name={notice === 'Copied' ? 'check' : 'copy'} size={15} />
      </button>
      <span role="status">{notice}</span>
    </div>
  )
}
function Status({ company: c }: { company: Company }) {
  return <span className={'badge ' + c.status.split(' ')[0]}>{c.status}</span>
}
function Comparison({
  selected,
  toggle,
  close,
}: {
  selected: Company[]
  toggle: (c: Company) => void
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const fields = (c: Company): Record<string, string> => ({
    'Former name': c.old || '—',
    State: c.state,
    Status: c.status,
    Incorporated: date(c),
    'Paid-up capital': money.format(c.capital),
  })
  const different = (field: string) =>
    new Set(selected.map((c) => fields(c)[field])).size > 1
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog ref={ref} aria-labelledby="compare-heading" onClose={close}>
      <div className="between">
        <h2 id="compare-heading">Compare companies</h2>
        <button
          className="outline"
          aria-label="Close comparison"
          onClick={() => ref.current?.close()}
        >
          <Icon name="close" />
        </button>
      </div>
      {selected.length < 2 && (
        <p>
          Select two or three companies using the checkboxes beside their names.
          Selections stay while you search.
        </p>
      )}
      {selected.length > 1 && <p>Differences are shaded below.</p>}
      <div className="comparison">
        {selected.map((c) => (
          <article key={c.cin}>
            <strong>{c.name}</strong>
            <CopyNumber cin={c.cin} />
            <dl>
              {Object.entries(fields(c)).map(([label, v]) => (
                <div
                  className={different(label) ? 'different' : ''}
                  key={label}
                >
                  <dt>{label}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <button className="link" onClick={() => toggle(c)}>
              Remove
            </button>
          </article>
        ))}
      </div>
    </dialog>
  )
}

function App() {
  const [rows, setRows] = useState<Company[]>([])
  const [failed, fail] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const ctrl = new AbortController()
    fetch(import.meta.env.BASE_URL + 'data/companies.csv', {
      signal: ctrl.signal,
    })
      .then((r) => {
        if (!r.ok) throw Error()
        return r.text()
      })
      .then(parseCompanies)
      .then(setRows)
      .catch(() => {
        if (!ctrl.signal.aborted) fail(true)
      })
    return () => ctrl.abort()
  }, [attempt])
  const index = useMemo(() => prepare(rows), [rows])
  const states = useMemo(() => options(rows.map((r) => r.state)), [rows]),
    statuses = useMemo(() => options(rows.map((r) => r.status)), [rows])
  const [query, type] = useState('')
  const [submitted, submit] = useState(false)
  const [emptyHint, hint] = useState(false)
  const home = !submitted
  function run(text: string) {
    if (!text.trim()) {
      hint(true)
      input.current?.focus()
      return
    }
    if (home) previous.current = input.current?.form?.getBoundingClientRect()
    update(text)
    submit(true)
    window.scrollTo(0, 0)
    requestAnimationFrame(() => results.current?.focus({ preventScroll: true }))
  }
  const [region, setRegion] = useState(params.get('state') || '')
  const [condition, setCondition] = useState(params.get('status') || '')
  const state = states.includes(region) ? region : '',
    status = statuses.includes(condition) ? condition : ''
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState('')
  const [selected, select] = useState<Company[]>([])
  const [open, show] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const previous = useRef<DOMRect | undefined>(undefined)
  useLayoutEffect(() => {
    const form = input.current?.form
    const from = previous.current
    previous.current = undefined
    if (
      !form ||
      !from ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    const to = form.getBoundingClientRect()
    form.animate(
      [
        {
          transformOrigin: 'top left',
          transform:
            'translate(' +
            (from.left - to.left) +
            'px,' +
            (from.top - to.top) +
            'px) scaleX(' +
            from.width / to.width +
            ')',
        },
        { transformOrigin: 'top left', transform: 'none' },
      ],
      { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' },
    )
  }, [home])
  useLayoutEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.isComposing ||
        document.querySelector('dialog[open]')
      )
        return
      if (e.key === '/' && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault()
        input.current?.focus()
        input.current?.select()
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  const results = useRef<HTMLDivElement>(null)
  const { hits, total, message } = useMemo(
    () =>
      home
        ? { hits: [], total: 0, message: undefined }
        : search(index, query, state, status),
    [home, index, query, state, status],
  )
  const ordered = useMemo(() => {
    if (!sort) return hits
    const direction = sort.startsWith('-') ? -1 : 1
    const field = sort.replace('-', '') as 'date' | 'capital' | 'name'
    return [...hits].sort(
      ({ company: a }, { company: b }) =>
        direction *
        (field === 'capital'
          ? a.capital - b.capital
          : a[field].localeCompare(b[field])),
    )
  }, [hits, sort])
  const count = hits.length,
    last = Math.ceil(count / pageSize)
  const visible = ordered.slice((page - 1) * pageSize, page * pageSize)
  function update(text: string) {
    hint(false)
    if (!text.trim()) {
      submit(false)
      if (submitted) filters('', '')
    }
    type(text)
    setPage(1)
    setSort('')
  }
  function filters(s: string, t: string) {
    setRegion(s)
    setCondition(t)
    setPage(1)
    const p = new URLSearchParams()
    if (s) p.set('state', s)
    if (t) p.set('status', t)
    history.replaceState(null, '', location.pathname + (p.size ? '?' + p : ''))
  }
  function clear() {
    update('')
    if (!submitted) filters('', '')
    window.scrollTo(0, 0)
    input.current?.focus()
  }
  function go(n: number) {
    setPage(n)
    results.current?.focus({ preventScroll: true })
    results.current?.scrollIntoView()
  }
  function toggle(c: Company) {
    select((list) =>
      list.includes(c) ? list.filter((x) => x !== c) : [...list, c].slice(0, 3),
    )
  }
  const reportContext = { query, state, status, sort }
  function row(hit: Hit) {
    const { company: c, reason, alias } = hit
    const checked = selected.includes(c)
    return (
      <tr key={c.cin} className={checked ? 'chosen' : ''}>
        <td className="company">
          <label className="pick">
            <input
              type="checkbox"
              checked={checked}
              disabled={!checked && selected.length >= 3}
              aria-label={'Compare ' + c.name + ' ' + c.cin}
              onChange={() => toggle(c)}
            />
          </label>
          <div>
            <strong>{c.name}</strong>
            {c.old && (
              <div className={alias ? 'matched' : 'old'}>
                {alias && reason === 'Close former name'
                  ? 'Close former name match · '
                  : 'Formerly '}
                {c.old}
              </div>
            )}
            {reason && reason !== 'Name match' && !alias && (
              <div
                className={
                  reason === 'Possible CIN match' ? 'warning' : 'matched'
                }
              >
                {reason}
              </div>
            )}
            <div className="record-tools">
              <CopyNumber cin={c.cin} />
              <ReportButton {...reportContext} hits={[hit]} single />
            </div>
          </div>
        </td>
        <td>{c.state}</td>
        <td>
          <Status company={c} />
        </td>
        <td data-label="Incorporated">{date(c)}</td>
        <td data-label="Paid-up capital">{money.format(c.capital)}</td>
      </tr>
    )
  }
  return (
    <>
      <header>
        <div className="wrap between">
          <button className="brand" aria-label="FirmIndex home" onClick={clear}>
            <img
              src={import.meta.env.BASE_URL + 'mark.svg'}
              alt=""
              width="32"
              height="32"
            />
            FirmIndex
          </button>
          <div className="tools">
            {home ? (
              <a className="help" href="#guide">
                How it works
              </a>
            ) : (
              <button className="outline compare" onClick={() => show(true)}>
                <Icon name="compare" />
                Compare{selected.length ? ' (' + selected.length + ')' : ''}
              </button>
            )}
          </div>
        </div>
      </header>
      <main className={home ? 'home' : 'searching'}>
        <section className="hero">
          {home ? <Wave /> : <Skyline />}
          <div className={home ? 'wrap grid intro' : 'wrap'}>
            {home ? (
              <>
                <div className="eyebrow">
                  <span />
                  Indian company search
                </div>
                <h1>
                  Find the right <em>company.</em>
                </h1>
                <p className="subtitle">
                  Search by current name, former name or CIN.
                  <br />
                  Compare similar companies side by side.
                </p>
              </>
            ) : (
              <h1>Company search</h1>
            )}
            <form
              role="search"
              onSubmit={(e) => {
                e.preventDefault()
                run(query)
              }}
            >
              <i className="beam" aria-hidden="true" />
              <Icon name="search" size={23} />
              <input
                id="query"
                aria-keyshortcuts="/"
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    clear()
                  }
                }}
                aria-label="Company name, former name or CIN"
                type="search"
                ref={input}
                value={query}
                autoComplete="off"
                placeholder="Company name, former name or CIN"
                onChange={(e) => update(e.target.value)}
              />
              {!query && <kbd aria-hidden="true">/</kbd>}
              {query && (
                <button type="button" onClick={clear} aria-label="Clear search">
                  <Icon name="close" />
                </button>
              )}
              <button className="primary" aria-label="Search">
                <Icon name="search" />
                <span>Search</span>
              </button>
            </form>
            {home && (
              <>
                {emptyHint && (
                  <p className="emptyHint" role="status">
                    Enter a company name or CIN to start searching.
                  </p>
                )}
                {(state || status) && (
                  <button
                    className="link current"
                    onClick={() => filters('', '')}
                  >
                    Clear filters ·{' '}
                    {[state, status].filter(Boolean).join(' · ')}{' '}
                    <Icon name="close" />
                  </button>
                )}
                <div className="examples">
                  <span>Try</span>
                  {[
                    'Chandika Textiles',
                    'Everline Foods',
                    'Manthan Logistics',
                  ].map((name) => (
                    <button key={name} onClick={() => run(name)}>
                      <Icon name="rise" size={14} />
                      {name}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          {home && !failed && (
            <a
              className="explore"
              href="#guide"
              aria-label="Explore search examples"
            >
              <Icon name="down" size={21} />
            </a>
          )}
        </section>
        {home && !failed ? (
          <Guide run={run} />
        ) : (
          <div className="wrap results" ref={results} tabIndex={-1}>
            <div className="bar between">
              <div className="result-heading">
                <h2 aria-live="polite">
                  {failed
                    ? 'Directory unavailable'
                    : !rows.length
                      ? 'Loading companies…'
                      : message
                        ? 'Check your search'
                        : count + ' ' + (count === 1 ? 'company' : 'companies')}
                </h2>
                {count > 0 && (
                  <ReportButton
                    {...reportContext}
                    hits={ordered}
                    single={false}
                  />
                )}
              </div>
              <div className="tools">
                {(state || status) && (
                  <button
                    className="link reset"
                    onClick={() => filters('', '')}
                  >
                    Clear filters
                  </button>
                )}
                <Suspense
                  fallback={
                    <>
                      <span
                        className="filter filter-space"
                        aria-hidden="true"
                      />
                      <span
                        className="filter filter-space"
                        aria-hidden="true"
                      />
                      <span className="filter sort filter-space" role="status">
                        Loading filters…
                      </span>
                    </>
                  }
                >
                  <Filters
                    countMatches={(s, t) =>
                      search(index, query, s, t).hits.length
                    }
                    states={states}
                    statuses={statuses}
                    state={state}
                    status={status}
                    sort={sort}
                    apply={(s, t, order) => {
                      filters(s, t)
                      setSort(order)
                    }}
                  />
                </Suspense>
              </div>
            </div>
            {!!selected.length && (
              <div className="selection between">
                <button className="link" onClick={() => show(true)}>
                  Compare selected ({selected.length}/3)
                </button>
                <button className="link" onClick={() => select([])}>
                  Clear selection
                </button>
              </div>
            )}
            {failed ? (
              <div className="empty" role="alert">
                We couldn’t load the company list. Check your connection and try
                again.
                <button
                  className="outline"
                  onClick={() => {
                    fail(false)
                    retry(attempt + 1)
                  }}
                >
                  Retry
                </button>
              </div>
            ) : !rows.length ? null : !count ? (
              <div className="empty" role="status">
                <Icon name="search" size={30} />
                {message ||
                  (total
                    ? `${total} ${total === 1 ? 'company matches' : 'companies match'} outside these filters.`
                    : 'No matches found. Try fewer words, another spelling, a former name or a CIN.')}
                {total ? (
                  <button className="outline" onClick={() => filters('', '')}>
                    {total === 1
                      ? 'Show 1 matching company'
                      : 'Show all ' + total + ' matches'}
                  </button>
                ) : (
                  <button className="outline" onClick={clear}>
                    Clear search
                  </button>
                )}
              </div>
            ) : (
              <>
                {hits[0].reason === 'Possible CIN match' && (
                  <p className="warning" role="status">
                    No exact CIN found. Verify the number before using a
                    suggested company.
                  </p>
                )}
                <table aria-label="Company results">
                  <thead>
                    <tr>
                      {[
                        'Company name',
                        'State',
                        'Status',
                        'Incorporated',
                        'Paid-up capital',
                      ].map((h) => (
                        <th key={h} scope="col">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>{visible.map(row)}</tbody>
                </table>
                {last > 1 && (
                  <div className="result-pages">
                    <span aria-live="polite">
                      Page {page} of {last}
                    </span>
                    <Pagination page={page} totalPages={last} onChange={go} />
                  </div>
                )}
              </>
            )}
            <footer>
              Fictional company records for demonstration. No live registry or
              GST data.
            </footer>
          </div>
        )}
      </main>
      {open && (
        <Comparison
          selected={selected}
          toggle={toggle}
          close={() => show(false)}
        />
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
