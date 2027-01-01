import { PDFDocument, StandardFonts, rgb, type PDFPage } from 'pdf-lib'
import type { Hit } from '../search'
import { sorting } from '../sorting'

export type Report = {
  hits: Hit[]
  query: string
  state: string
  status: string
  sort: string
  single: boolean
}

const ink = rgb(0.05, 0.15, 0.18)
const teal = rgb(0.01, 0.38, 0.34)
const muted = rgb(0.27, 0.37, 0.4)
const line = rgb(0.79, 0.88, 0.87)
const paper = rgb(0.94, 0.98, 0.97)
const warning = rgb(0.62, 0.29, 0.04)
const date = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})
const amount = new Intl.NumberFormat('en-IN')

export async function createReport({
  hits,
  query,
  state,
  status,
  sort,
  single,
}: Report) {
  const pdf = await PDFDocument.create()
  const regular = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const title = single ? 'Company profile' : 'Search results'
  pdf.setTitle('FirmIndex | ' + title)
  pdf.setAuthor('FirmIndex')
  const today = date.format(new Date())
  const pages = Math.ceil(hits.length / 4)
  const order = sorting.find((option) => option.value === sort)?.label
  let page: PDFPage
  function text(
    value: string,
    x: number,
    top: number,
    size = 11,
    color = ink,
    font = regular,
    width = 555 - x,
  ) {
    const fit = Math.min(
      size,
      (size * width) / font.widthOfTextAtSize(value, size),
    )
    page.drawText(value, { x, y: 842 - top, size: fit, font, color })
  }
  function rule(top: number) {
    page.drawLine({
      start: { x: 40, y: 842 - top },
      end: { x: 555, y: 842 - top },
      color: line,
      thickness: 0.7,
    })
  }
  function field(
    label: string,
    value: string,
    x: number,
    top: number,
    width: number,
  ) {
    text(label, x, top, 9, muted, bold, width)
    text(value, x, top + 18, 12, ink, regular, width)
  }
  // Standard PDF fonts support WinAnsi. Preserve unsupported query characters as code points.
  const supported = new Set(regular.getCharacterSet())
  const search = Array.from(query.trim().replace(/\s+/g, ' '), (c) => {
    const code = c.codePointAt(0)!
    return supported.has(code)
      ? c
      : '[U+' + code.toString(16).toUpperCase() + ']'
  }).join('')
  for (let p = 0; p < pages; p++) {
    page = pdf.addPage([595, 842])
    text('FirmIndex', 40, 44, 18, teal, bold)
    text('Generated ' + today + ' UTC', 420, 43, 10, muted)
    rule(60)
    text(title, 40, 96, 26, ink, bold)
    if (!single)
      text(
        hits.length + (hits.length === 1 ? ' company' : ' companies'),
        435,
        94,
        13,
        teal,
        bold,
      )
    const context = 'Search: ' + search
    const lines: string[] = []
    let part = ''
    for (const c of context) {
      if (regular.widthOfTextAtSize(part + c, 11) > 510) {
        lines.push(part)
        part = ''
      }
      part += c
    }
    lines.push(part)
    lines
      .slice(0, 3)
      .forEach((s, i) =>
        text(i === 2 ? lines.slice(2).join('') : s, 40, 119 + i * 14),
      )
    const top = 119 + 14 * (Math.min(3, lines.length) - 1)
    text(
      [state || 'All states', status || 'All statuses', order].join(
        '    /    ',
      ),
      40,
      top + 18,
      10,
      muted,
    )
    hits.slice(p * 4, p * 4 + 4).forEach(({ company: c, reason }, i) => {
      const y = top + 35 + i * 151
      const accent = reason === 'Possible CIN match' ? warning : teal
      if (single) {
        page.drawRectangle({
          x: 40,
          y: 842 - y - 106,
          width: 515,
          height: 106,
          color: paper,
        })
        text(reason.toUpperCase(), 56, y + 24, 10, accent, bold)
        text(c.name, 56, y + 54, 19, ink, bold, 482)
        text('CIN   ' + c.cin, 56, y + 81, 12, teal, bold)
        field('FORMER NAME', c.old || 'None listed', 40, y + 150, 515)
        rule(y + 190)
        field('STATE', c.state, 40, y + 223, 230)
        field('STATUS', c.status, 303, y + 223, 248)
        rule(y + 263)
        field('INCORPORATED', date.format(new Date(c.date)), 40, y + 296, 230)
        field(
          'PAID-UP CAPITAL',
          'INR ' + amount.format(c.capital),
          303,
          y + 296,
          248,
        )
        rule(y + 336)
        if (reason === 'Possible CIN match')
          text(
            'The CIN differs from the search. Verify the number before relying on this result.',
            40,
            y + 372,
            11,
            warning,
            bold,
          )
      } else {
        page.drawRectangle({
          x: 40,
          y: 842 - y - 31,
          width: 515,
          height: 31,
          color: paper,
        })
        text(
          String(p * 4 + i + 1).padStart(2, '0'),
          49,
          y + 20,
          10,
          teal,
          bold,
          24,
        )
        text(c.name, 80, y + 21, 13, ink, bold, 460)
        text('CIN   ' + c.cin, 48, y + 51, 11, ink, bold)
        text(reason, 385, y + 51, 10, accent, bold)
        text('Former name: ' + (c.old || 'None listed'), 48, y + 71, 11, muted)
        field('STATE', c.state, 48, y + 98, 127)
        field('STATUS', c.status, 185, y + 98, 120)
        field('INCORPORATED', date.format(new Date(c.date)), 315, y + 98, 105)
        field(
          'PAID-UP CAPITAL',
          'INR ' + amount.format(c.capital),
          429,
          y + 98,
          123,
        )
      }
    })
    rule(792)
    text(
      'Fictional records from the supplied CSV. No live registry or GST verification.',
      40,
      812,
      9,
      muted,
    )
    text('Page ' + (p + 1) + ' of ' + pages, 481, 812, 10, teal, bold)
  }
  return pdf.save()
}

export async function downloadReport(report: Report) {
  const bytes = await createReport(report)
  const url = URL.createObjectURL(
    new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download =
    'FirmIndex-' +
    (report.single
      ? report.hits[0].company.cin
      : 'results-' + report.hits.length) +
    '.pdf'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
