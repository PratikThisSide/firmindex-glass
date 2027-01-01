import { readFileSync } from 'node:fs'
import { parseCompanies } from '../src/data.ts'
import { prepare, search } from '../src/search.ts'
import os from 'node:os'
const rows = parseCompanies(readFileSync('public/data/companies.csv', 'utf8'))
const index = prepare(rows)
const fixtures = new Map<string, Set<string>>()
for (const c of rows) {
  for (const value of [c.name, c.old, c.cin]) {
    if (!value) continue
    if (!fixtures.has(value)) fixtures.set(value, new Set())
    fixtures.get(value)!.add(c.cin)
  }
}
const negatives = [
  'zzzzzzzz',
  'Moonbeam Laboratories',
  'U63241UP2023PTC999999',
  '!!!!',
  '999999999999999',
  'asdjkh Limited',
  'Private Limited',
  'Bangalore Rocket Industries',
  'Qqqqq Foods Pvt Ltd',
  '27ABCDE1234F1Z5',
]
const queries: string[] = []
let recall = 0,
  found = 0,
  large = 0
const failures: string[] = []
for (const [value, relevant] of fixtures) {
  const cin = !value.includes(' ')
  const first = value.indexOf(' ')
  const positions = cin ? [0, 7, 14, 19] : [1, first + 1, Math.max(0, first - 2), value.length - 2]
  positions.forEach((i, n) => {
    const a = value.slice(0, i),
      b = value.slice(i)
    const typo = [a + 'z' + b, a + b.slice(1), a + 'z' + b.slice(1), a + b[1] + b[0] + b.slice(2)][
      n
    ]
    if (typo === value) return
    queries.push(typo)
    const top = search(index, typo)
      .hits.slice(0, 5)
      .filter((h) => relevant.has(h.company.cin))
    recall += top.length / relevant.size
    found += Number(top.length > 0)
    large += Number(relevant.size > 5)
    if (top.length < relevant.size) failures.push(typo)
  })
}
const times = [...queries, ...negatives, '', 'Chandika', 'Agro', 'U63241UP2023PTC100000']
  .map((q) => {
    const start = performance.now()
    search(index, q)
    return performance.now() - start
  })
  .sort((a, b) => a - b)
console.log({
  node: process.version,
  cpu: os.cpus()[0].model,
  queries: queries.length,
  recall: recall / queries.length,
  found,
  large,
  missed: failures.length,
  examples: failures.slice(0, 10),
  negativeCount: negatives.length,
  falsePositives: negatives.filter((q) => search(index, q).total),
  timed: times.length,
  p95: times[Math.ceil(times.length * 0.95) - 1],
})
