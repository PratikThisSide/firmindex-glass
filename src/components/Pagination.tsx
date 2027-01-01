type Props = {
  page: number
  totalPages: number
  onChange: (page: number) => void
}

export function Pagination({ page, totalPages, onChange }: Props) {
  // Keep the first, last and active page available even on small screens.
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (n) => n === 1 || n === totalPages || Math.abs(page - n) <= 1,
  )
  return (
    <nav aria-label="Results pages">
      <button
        aria-label="Previous"
        disabled={page === 1}
        onClick={() => onChange(page - 1)}
      >
        <span aria-hidden="true">‹</span>
        <span>Previous</span>
      </button>
      <ul>
        {pages.map((n, i) => (
          <li
            key={n}
            className={
              n !== 1 && n !== totalPages && n !== page ? 'neighbor' : ''
            }
          >
            {n > pages[i - 1] + 1 && <span aria-hidden="true">…</span>}
            <button
              aria-label={'Go to page ' + n}
              aria-current={page === n ? 'page' : undefined}
              onClick={() => onChange(n)}
            >
              {n}
            </button>
          </li>
        ))}
      </ul>
      <button
        aria-label="Next"
        disabled={page === totalPages}
        onClick={() => onChange(page + 1)}
      >
        <span>Next</span>
        <span aria-hidden="true">›</span>
      </button>
    </nav>
  )
}
