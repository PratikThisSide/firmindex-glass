import { readFileSync } from 'node:fs'
import { describe, test, expect } from 'vitest'
import { parseCompanies } from '../src/data.ts'
import { prepare, search } from '../src/search.ts'

const raw = readFileSync('public/data/companies.csv', 'utf8')
const rows = parseCompanies(raw)
const index = prepare(rows)
const ids = (q: string, state = '', status = '') =>
  search(index, q, state, status).hits.map((h) => h.company.cin)
const chand = [
  'U48131KA2018PTC181652',
  'U63241UP2023PTC100000',
  'U64234WB1998PTC181515',
  'U39395MH1999PTC101781',
  'U70567UP2022PTC176720',
]

test('reject corrupt snapshots, accept BOM, blank lines and quoted commas', () => {
  expect(
    parseCompanies(
      '\uFEFF' +
        raw
          .replace('Chandika Textiles Private Limited', '"Chandika, Textiles"')
          .replace(/\r?\n/g, '\r\n') +
        '\r\n',
    )[0].name,
  ).toBe('Chandika, Textiles')
  for (const bad of [
    raw.slice(1),
    raw.trim().split('\n').slice(0, -1).join('\n'),
    raw.replace(rows[0].cin, rows[1].cin),
    raw.replace('2023-07-22', '2023-02-31'),
    raw.replace('14200000', '-1'),
  ])
    expect(() => parseCompanies(bad)).toThrow()
})
test('all exact lookups preserve the entity', () => {
  expect(rows).toHaveLength(600)
  for (const row of rows) {
    expect(ids(row.cin)).toEqual([row.cin])
    expect(ids(row.name)).toContain(row.cin)
    if (row.old) expect(ids(row.old)).toContain(row.cin)
  }
})
test.each([
  'Chandkia Textiles Pvt Ltd',
  'Chand1ka Textiles',
  'ChandikaTextiles',
  'Textiles Chandika',
  '  cHaNdIkA   tEXtiles  ',
  'Chandika Textiles Private Limited',
])('%s ranks closer names first', (q) => expect(ids(q)).toEqual(chand))
test('aliases and close CINs', () => {
  expect(ids('Harbourly Electricals Private Limited').slice(0, 3)).toEqual([
    'U78609RJ2019PTC145210',
    'U16488TG1997PTC100685',
    'U80635KL2019PTC169733',
  ])
  expect(ids('Manthan Logistics Private Limited').slice(0, 5).sort()).toEqual(
    rows
      .filter((c) => c.name === 'Manthan Logistics Private Limited')
      .map((c) => c.cin)
      .sort(),
  )
  expect(ids('Everlien Foods Pvt Ltd')[0]).toBe('U91543WB1991PTC100411')
  expect(ids('181652')).toEqual([chand[0]])
  expect(ids('u63241 up 2023 ptc 100000')).toEqual([chand[1]])
  expect(search(index, 'U63241UP2023PTC100001').hits[0]).toMatchObject({
    company: { cin: chand[1] },
    reason: 'Possible CIN match',
  })
})
test('state and status together and independently', () => {
  for (const s of new Set(['', ...rows.map((c) => c.state)]))
    for (const t of new Set(['', ...rows.map((c) => c.status)]))
      expect(ids('', s, t).sort()).toEqual(
        rows
          .filter((c) => (!s || c.state === s) && (!t || c.status === t))
          .map((c) => c.cin)
          .sort(),
      )
  expect(ids('Chandika Textiles', 'Karnataka', 'Active')).toEqual([chand[0]])
  expect(search(index, 'Chandika Textiles', 'Karnataka', 'Strike Off')).toMatchObject({
    hits: [],
    total: 5,
  })
})
describe('guardrails', () => {
  test.each([
    'zzzzzzzz',
    '!!!',
    'a'.repeat(5000),
    'Private Limited',
    '27ABCDE1234F1Z5',
    'U63241UP2023PTC999999',
  ])('no guesses for %.25s', (q) => expect(ids(q)).toEqual([]))
  test('CIN prefix is searchable', () => expect(ids(chand[0].slice(0, 15))).toContain(chand[0]))
})
test('insert, delete, substitute and swap on all lookup types', () => {
  for (const row of rows.filter((c) => c.old).slice(0, 12)) {
    for (const value of [row.name, row.old!, row.cin]) {
      const i = value === row.cin ? 8 : 2
      const a = value.slice(0, i),
        b = value.slice(i)
      for (const typo of [
        a + 'x' + b,
        a + b.slice(1),
        a + 'x' + b.slice(1),
        a + b[1] + b[0] + b.slice(2),
      ])
        expect(ids(typo), typo).toContain(row.cin)
    }
  }
})
test('misspelled abbreviations still find the original former name', () => {
  expect(ids('Everline Foods Pvt Ldt')[0]).toBe('U91543WB1991PTC100411')
})

test.each([
  ['girnar infra india ltd', 'U75355DL2019PLC103562'],
  ['Packagin Indrayani India', 'U89691DL2001PTC106302'],
  ['Orchidlae Trading (India) Pvt. Ltd.', 'U94768MH1999PTC106713'],
  ['Yashodep Infra', 'U72868GJ2008PLC181926'],
  ['Bluepaek Chemiclas', 'U17006TN2015PTC180967'],
  ['Logistics Rangoliya', 'U80286UP1986PTC179186'],
  ['Nilgirica Packging', 'U56181UP1985PTC179871'],
  ['U49503GJ2005PTC17836', 'U49503GJ2005PTC178364'],
  ['U96869UP1985PCT178638', 'U96869UP1985PTC178638'],
  ['U25671UP2001PTC1181378', 'U25671UP2001PTC181378'],
])('manual challenge %s includes the intended CIN in five', (query, id) => {
  expect(ids(query).slice(0, 5)).toContain(id)
})

test('a missing space and swapped letters still find current and former names', () => {
  expect(ids('ChandkiaTextiles').slice(0, 3)).toEqual(chand.slice(0, 3))
  expect(search(index, 'EverlienFoods').hits[0]).toMatchObject({
    company: { cin: 'U91543WB1991PTC100411' },
    alias: true,
    reason: 'Close former name',
  })
})
test('one punctuation typo in a full CIN stays a suggestion', () => {
  expect(search(index, 'U63241UP2023PTC10000!').hits[0]).toMatchObject({
    company: { cin: chand[1] },
    reason: 'Possible CIN match',
  })
})
