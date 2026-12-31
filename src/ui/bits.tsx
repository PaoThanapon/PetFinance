import { type ReactNode, useEffect, useRef, useState } from 'react'
import { isCode, normalizeCode } from '../data/groups'
import { CATEGORIES, type Entry, type SharedEntry, type Uid, baht, isOpen, remaining } from '../domain/bill'
import { dayLabel } from '../domain/day'

export const Icon = ({ name }: { name: string }) => (
  <svg className="i" aria-hidden="true">
    <use href={`#${name}`} />
  </svg>
)

export function Segmented<T extends string>(props: {
  label: string
  options: [T, string][]
  value: T
  onPick: (v: T) => void
}) {
  return (
    <div className="seg" role="group" aria-label={props.label}>
      {props.options.map(([v, text]) => (
        <button type="button" key={v} aria-pressed={v === props.value} onClick={() => props.onPick(v)}>
          {text}
        </button>
      ))}
    </div>
  )
}

/** The iOS keyboard covers a bottom sheet instead of resizing the page, and Safari then slides everything around. */
function keepAboveKeyboard(dialog: HTMLDialogElement) {
  const view = window.visualViewport
  if (!view) return
  const fit = () => {
    if (view.scale > 1.01) return
    const covered = Math.max(0, window.innerHeight - view.height - view.offsetTop)
    dialog.style.setProperty('--covered', `${covered}px`)
    dialog.style.setProperty('--visible', `${view.height}px`)
  }
  fit()
  view.addEventListener('resize', fit)
  view.addEventListener('scroll', fit)
  return () => {
    view.removeEventListener('resize', fit)
    view.removeEventListener('scroll', fit)
  }
}

export function Sheet(props: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    return keepAboveKeyboard(dialog)
  }, [])
  return (
    <dialog ref={ref} aria-label={props.title} onClose={props.onClose}>
      <div className="sheet">
        <div className="row">
          <h2>{props.title}</h2>
          <button type="button" className="text" onClick={() => ref.current?.close()}>
            ปิด
          </button>
        </div>
        {props.children}
      </div>
    </dialog>
  )
}

const SPLIT_LABEL = { half: 'หารครึ่ง', full: 'ออกให้ก่อน', treat: 'เลี้ยง', custom: 'กำหนดยอดเอง' }
export const splitLabel = (e: SharedEntry) =>
  e.split.type === 'items' ? `แยก ${e.split.items.length} รายการ` : SPLIT_LABEL[e.split.type]

export const titleOf = (e: Entry) => e.note || CATEGORIES[e.cat]

export interface Names {
  me: Uid
  of: (uid: Uid) => string
}

const Title = ({ entry: e }: { entry: Entry }) => (
  <b>
    {titleOf(e)}
    {e.memo && (
      <span className="hasmemo" role="img" aria-label="มีหมายเหตุ">
        <Icon name="lines" />
      </span>
    )}
  </b>
)

function Status({ entry: e }: { entry: SharedEntry }) {
  if (!e.owe) return null
  const text = isOpen(e) ? `ค้าง ${baht(remaining(e))}` : e.paid ? 'คืนแล้ว' : 'หักล้างแล้ว'
  return (
    <span className={isOpen(e) ? 'st un' : 'st'} style={{ display: 'block' }}>
      {text}
    </span>
  )
}

export function EntryRow(props: { entry: Entry; names: Names; onOpen?: () => void }) {
  const { entry: e, names } = props
  const detail =
    e.kind === 'own'
      ? 'ส่วนตัว'
      : e.split.type === 'treat'
        ? `${names.of(e.payer)}เลี้ยง`
        : `${names.of(e.payer)}จ่าย · ${splitLabel(e)}`
  return (
    <div className="it">
      <button type="button" onClick={props.onOpen} disabled={!props.onOpen} style={{ opacity: 1 }}>
        <span className="ic">
          <Icon name={e.cat} />
        </span>
        <span className="t">
          <Title entry={e} />
          <small>{detail}</small>
        </span>
        <span>
          <span className="num">{baht(e.amt)}</span>
          {e.kind === 'shared' && <Status entry={e} />}
        </span>
      </button>
    </div>
  )
}

export function PaidButtons(props: { entry: SharedEntry; onPaid: () => void; onUnpaid: () => void }) {
  return (
    <>
      {isOpen(props.entry) && (
        <button type="button" onClick={props.onPaid}>
          คืนแล้ว
        </button>
      )}
      {props.entry.paid > 0 && (
        <button type="button" onClick={props.onUnpaid}>
          เปลี่ยนเป็นยังไม่คืน
        </button>
      )}
    </>
  )
}

export function OpenRow(props: {
  entry: SharedEntry
  debtor: string
  today: string
  onOpen: () => void
  onPaid: () => void
  onUnpaid: () => void
}) {
  const { entry: e } = props
  return (
    <div className="it">
      <button type="button" onClick={props.onOpen}>
        <span className="ic">
          <Icon name={e.cat} />
        </span>
        <span className="t">
          <Title entry={e} />
          <small>
            {dayLabel(e.date, props.today)} · เต็ม {baht(e.amt)}
            {e.cut > 0 && ` · หักแล้ว ${baht(e.cut)}`}
          </small>
        </span>
        <span className="num">{baht(remaining(e))}</span>
      </button>
      <button type="button" className="ok" onClick={props.onPaid}>
        คืนแล้ว
      </button>
      {e.paid > 0 && (
        <div className="row partly">
          <small>
            ส่วนของ{props.debtor} {baht(e.owe)}
            {e.cut > 0 && ` − หักล้าง ${baht(e.cut)}`} − คืนไปแล้ว {baht(e.paid)}
          </small>
          <button type="button" className="text" onClick={props.onUnpaid}>
            เปลี่ยนเป็นยังไม่คืน
          </button>
        </div>
      )}
    </div>
  )
}

export function CodeEntry({ onCode }: { onCode: (code: string) => void }) {
  const [text, setText] = useState('')
  const code = normalizeCode(text)
  return (
    <div className="two" style={{ alignItems: 'end' }}>
      <label>
        มีรหัสชวนจากคนอื่น
        <input
          autoCapitalize="characters"
          autoComplete="off"
          placeholder="รหัส 8 ตัว"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <button type="button" disabled={!isCode(code)} onClick={() => onCode(code)}>
        ใช้รหัส
      </button>
    </div>
  )
}
