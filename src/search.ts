import type { Company } from './data.ts'

// Optimal string alignment distance. One adjacent swap costs one edit.
export function distance(a: string, b: string, limit: number) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i),
    older = prev
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    let min = i
    for (let j = 1; j <= b.length; j++) {
      let value = Math.min(
        next[j - 1] + 1,
        prev[j] + 1,
        prev[j - 1] + Number(a[i - 1] !== b[j - 1]),
      )
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        value = Math.min(value, older[j - 2] + 1)
      min = Math.min(min, value)
      next.push(value)
    }
    if (min > limit) return limit + 1
    older = prev
    prev = next
  }
  return prev[b.length]
}

function key(text: string) {
  const literal = text
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
  const full = literal
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\bpvt\b/g, 'private')
    .replace(/\bltd\b/g, 'limited')
  const words = full
    .split(' ')
    .filter((w) => w && w !== 'private' && w !== 'limited')
  return {
    literal,
    full,
    words,
    original: literal.replaceAll(' ', ''),
    joined: words.join(''),
    compact: full.replaceAll(' ', ''),
  }
}
type Key = ReturnType<typeof key>
export function prepare(rows: Company[]) {
  return {
    byCin: new Map(rows.map((c) => [c.cin, c])),
    items: rows.map((company) => ({
      company,
      current: key(company.name),
      former: company.old ? key(company.old) : null,
    })),
  }
}
type Index = ReturnType<typeof prepare>
export type Hit = { company: Company; reason: string; alias: boolean }
type Result = { hits: Hit[]; total: number; message?: string }
type Evidence = {
  tier: number
  edits: number
  extra: number
  order: number
  reason: string
}
function compare(a: Evidence, b: Evidence) {
  return (
    a.tier - b.tier ||
    a.edits - b.edits ||
    a.extra - b.extra ||
    a.order - b.order
  )
}
const evidence = (
  tier: number,
  reason: string,
  edits = 0,
  extra = 0,
  order = 0,
) => ({
  tier,
  reason,
  edits,
  extra,
  order,
})

function matchName(
  q: Key,
  k: Key,
  alias: boolean,
  edit: (a: string, b: string, n: number) => number,
) {
  if (q.literal === k.literal)
    return evidence(alias ? 2 : 1, alias ? 'Former name' : 'Exact name')
  if (q.full === k.full || q.compact === k.compact)
    return evidence(3, alias ? 'Former name' : 'Name match')
  const legalMismatch =
    Number(q.full.includes('private') && !k.full.includes('private')) +
    Number(
      q.full.endsWith('limited') &&
        !q.full.includes('private') &&
        k.full.includes('private'),
    )
  if (
    q.joined === k.joined ||
    k.joined.startsWith(q.joined) ||
    (q.joined.length >= 4 && k.joined.includes(q.joined))
  )
    return evidence(
      4,
      alias ? 'Former name' : 'Name match',
      0,
      k.joined.length - q.joined.length + legalMismatch,
    )

  // Each query word needs its own match. Legal words alone provide no evidence.
  const used = new Set<number>()
  let edits = 0,
    order = 0,
    last = -1
  for (const w of q.words) {
    const tolerance = w.length < 4 ? 0 : w.length < 7 ? 1 : 2
    let best = Infinity,
      pos = -1
    for (const [i, word] of k.words.entries()) {
      if (used.has(i)) continue
      const cost = word.startsWith(w)
        ? 0
        : tolerance
          ? edit(w, word, tolerance)
          : Infinity
      if (cost <= tolerance && cost < best) {
        best = cost
        pos = i
      }
    }
    if (pos < 0) {
      // A joined name can also have one typo. Only compare complete distinctive names.
      if (
        q.words.length === 1 &&
        k.words.length > 1 &&
        q.joined.length >= 8 &&
        edit(q.joined, k.joined, 1) === 1
      )
        return evidence(5, alias ? 'Close former name' : 'Close name', 1)
      // A misspelled suffix should not hide an otherwise complete company.
      const d = Math.min(
        edit(q.original, k.original, 2),
        edit(q.compact, k.compact, 2),
      )
      if (d <= 2 && q.compact.length >= 7)
        return evidence(5, alias ? 'Close former name' : 'Close name', d)
      return null
    }
    used.add(pos)
    if (pos < last) order++
    last = pos
    edits += best
  }
  return evidence(
    edits ? 5 : 4,
    edits
      ? alias
        ? 'Close former name'
        : 'Close name'
      : alias
        ? 'Former name'
        : 'Name match',
    edits,
    k.words.length - used.size + legalMismatch,
    order,
  )
}

export function search(
  index: Index,
  input: string,
  state = '',
  status = '',
): Result {
  const hint = (message: string): Result => ({ hits: [], total: 0, message })
  if (input.length > 4096 || input.trim().length > 120)
    return hint(
      'Use 120 characters or fewer. Shorten your search and try again.',
    )
  const raw = input.trim().toUpperCase()
  if (/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(raw))
    return hint(
      'This looks like a GST number. This list doesn’t include GST details. Try a current name, former name or CIN.',
    )
  const q = key(raw)
  const code = raw.replace(/[\s-]/g, '')
  if (raw && !q.joined)
    return hint(
      'Enter a distinctive company name or CIN. Leave out punctuation or legal endings alone.',
    )
  const exact = index.byCin.get(code)
  const near =
    code.length >= 20 &&
    code.length <= 22 &&
    code.replace(/[A-Z0-9]/g, '').length <= 1 &&
    code.replace(/\D/g, '').length >= 12
  const fragment =
    /^[A-Z0-9]+$/.test(code) && /\d{2}/.test(code) && code.length >= 3
  const ranked: (Hit & { score: Evidence })[] = []
  // Cache repeated comparisons only within this search.
  const cache = new Map<string, number>()
  function edit(a: string, b: string, n: number) {
    if (Math.abs(a.length - b.length) > n) return n + 1
    const id = a + ' ' + b + ' ' + n
    if (!cache.has(id)) cache.set(id, distance(a, b, n))
    return cache.get(id)!
  }
  if (exact)
    ranked.push({
      company: exact,
      alias: false,
      reason: 'Exact CIN',
      score: evidence(0, 'Exact CIN'),
    })
  else
    for (const { company, current, former } of index.items) {
      let score: Evidence | null = null,
        alias = false
      if (!raw) score = evidence(0, '')
      else if (near) {
        if (distance(code, company.cin, 1) === 1)
          score = evidence(1, 'Possible CIN match')
      } else if (fragment && company.cin.includes(code))
        score = evidence(1, 'CIN match')
      else if (!/^\d+$/.test(code)) {
        score = matchName(q, current, false, edit)
        const old = former && matchName(q, former, true, edit)
        if (old && (!score || compare(old, score) < 0)) {
          score = old
          alias = true
        }
      }
      if (score) ranked.push({ company, score, alias, reason: score.reason })
    }
  const hits = ranked.filter(
    ({ company: c }) =>
      (!state || state === c.state) && (!status || status === c.status),
  )
  hits.sort(
    (a, b) =>
      compare(a.score, b.score) ||
      a.company.name.localeCompare(b.company.name, 'en') ||
      a.company.cin.localeCompare(b.company.cin),
  )
  return { hits, total: ranked.length }
}
