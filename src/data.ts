import Papa from 'papaparse'

export type Company = {
  cin: string
  name: string
  old: string | null
  state: string
  date: string
  status: string
  capital: number
}

export function parseCompanies(text: string): Company[] {
  const { data, errors } = Papa.parse<string[]>(text, { skipEmptyLines: 'greedy' })
  const header = data.shift()
  if (
    errors.length ||
    header?.join(',') !==
      'company_number,name,old_name,state,incorporated,status,paid_up_capital_inr' ||
    data.length !== 600
  )
    throw Error('Unexpected company file')
  const seen = new Set<string>()
  return data.map((fields, i) => {
    const [cin, name, old, state, date, status, amount] = fields
    if (
      fields.length !== 7 ||
      ![name, state, status].every((x) => x.trim()) ||
      !/^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/.test(cin) ||
      seen.has(cin) ||
      !/^\d{4}-\d\d-\d\d$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date ||
      !/^\d+$/.test(amount) ||
      !Number.isSafeInteger(+amount)
    )
      throw Error('Invalid company at row ' + (i + 2))
    seen.add(cin)
    return { cin, name, old: old.trim() ? old : null, state, date, status, capital: +amount }
  })
}
