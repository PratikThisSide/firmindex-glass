import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from './Art.tsx'
import { WheelPicker } from './components/motion/wheel-picker'
import { Switch } from './components/motion/switch'
import './styles/beui.css'
import './styles/filters.css'

const sorting = [
  { label: 'Best match', value: '' },
  { label: 'Name A–Z', value: 'name' },
  { label: 'Name Z–A', value: '-name' },
  { label: 'Newest first', value: '-date' },
  { label: 'Oldest first', value: 'date' },
  { label: 'Highest capital', value: '-capital' },
  { label: 'Lowest capital', value: 'capital' },
]
const titles = ['State', 'Status', 'Sort by']
const icons = ['location', 'status', 'sort'] as const
type Props = {
  states: string[]
  statuses: string[]
  state: string
  status: string
  sort: string
  apply: (state: string, status: string, sort: string) => void
}
export default function Filters({ states, statuses, state, status, sort, apply }: Props) {
  const [active, setActive] = useState<number | null>(null)
  const [sound, setSound] = useState(false)
  const [region, setRegion] = useState(state)
  const [condition, setCondition] = useState(status)
  const [order, setOrder] = useState(sort)
  const dialog = useRef<HTMLDialogElement>(null)
  const options = useMemo(
    () => [
      [{ label: 'All states', value: '' }, ...states.map((value) => ({ label: value, value }))],
      [{ label: 'All statuses', value: '' }, ...statuses.map((value) => ({ label: value, value }))],
      sorting,
    ],
    [states, statuses],
  )
  const draft = [region, condition, order]
  const change = [setRegion, setCondition, setOrder]
  const applied = [state, status, sort]
  useEffect(() => {
    if (active === null) return
    const el = dialog.current!
    el.showModal()
    el.querySelectorAll<HTMLElement>('[role=spinbutton]')[active]?.focus({ preventScroll: true })
  }, [active])
  function step(i: number, delta: number) {
    const list = options[i]
    const idx = list.findIndex((item) => item.value === draft[i])
    const next = list[idx + delta]
    if (next) change[i](next.value)
  }
  function open(i: number) {
    setRegion(state)
    setCondition(status)
    setOrder(sort)
    setActive(i)
  }
  return (
    <>
      {titles.map((label, i) => {
        const current = options[i].find((o) => o.value === applied[i])?.label
        return (
          <button
            key={label}
            aria-label={label + ' · ' + current}
            aria-haspopup="dialog"
            className={
              'filter wheel-trigger ' + (i === 2 ? 'sort ' : '') + (applied[i] ? 'applied' : '')
            }
            onClick={() => open(i)}
          >
            <Icon name={icons[i]} size={17} />
            {current}
            <Icon name="down" size={16} />
          </button>
        )
      })}
      {active !== null && (
        <dialog
          ref={dialog}
          className="picker"
          aria-labelledby="picker-title"
          onClose={() => setActive(null)}
          onClick={(e) => {
            if (e.target === dialog.current && e.target instanceof HTMLDialogElement) {
              const b = e.target.getBoundingClientRect()
              if (
                e.clientX < b.left ||
                e.clientX > b.right ||
                e.clientY < b.top ||
                e.clientY > b.bottom
              )
                e.target.close()
            }
          }}
        >
          <div className="picker-title">
            <h2 id="picker-title">
              <Icon name="sliders" size={21} />
              Filter and sort
            </h2>
            <button aria-label="Close filters" onClick={() => dialog.current?.close()}>
              <Icon name="close" size={22} />
            </button>
          </div>
          <div className="drums">
            {titles.map((title, i) => (
              <div key={title}>
                <div className="wheel-label">{title}</div>
                <button
                  className="wheel-step prev"
                  aria-label={'Previous ' + title}
                  disabled={draft[i] === options[i][0].value}
                  onClick={() => step(i, -1)}
                >
                  <Icon name="down" size={17} />
                </button>
                <WheelPicker
                  className="drum"
                  aria-label={title}
                  options={options[i]}
                  value={draft[i]}
                  onValueChange={change[i]}
                  itemHeight={44}
                  visibleCount={5}
                  sound={sound}
                />
                <button
                  className="wheel-step next"
                  aria-label={'Next ' + title}
                  disabled={draft[i] === options[i].at(-1)?.value}
                  onClick={() => step(i, 1)}
                >
                  <Icon name="down" size={17} />
                </button>
              </div>
            ))}
          </div>
          <p className="wheel-hint" id="wheel-help">
            Scroll or tap to choose a value.
          </p>
          <div className="picker-actions">
            <Switch checked={sound} onCheckedChange={setSound} label="Tick sound" />
            <button
              className="picker-reset"
              onClick={() => {
                setRegion('')
                setCondition('')
                setOrder('')
              }}
            >
              <Icon name="reset" size={16} /> Reset
            </button>
            <button
              className="primary"
              onClick={() => {
                apply(region, condition, order)
                dialog.current?.close()
              }}
            >
              <Icon name="check" size={18} /> Apply
            </button>
          </div>
        </dialog>
      )}
    </>
  )
}
