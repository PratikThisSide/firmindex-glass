import { useState } from 'react'
import type { Report } from './report'

export function ReportButton(props: Report) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const { hits, single } = props
  const label = single
    ? 'Download PDF for ' + hits[0].company.name + ' ' + hits[0].company.cin
    : 'Export all to PDF, ' +
      hits.length +
      (hits.length === 1 ? ' result' : ' results')
  async function save() {
    setBusy(true)
    setFailed(false)
    try {
      const { downloadReport } = await import('./report')
      await downloadReport(props)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className={single ? 'report-one' : 'report-all'}>
      <button
        type="button"
        disabled={busy}
        aria-busy={busy}
        title={label}
        aria-label={busy ? 'Preparing…' : label}
        onClick={save}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
        </svg>
        {busy ? 'Preparing…' : single ? 'PDF' : 'Export all to PDF'}
      </button>
      {failed && (
        <small role="alert">
          PDF unavailable. Check your connection and retry.
        </small>
      )}
    </div>
  )
}
