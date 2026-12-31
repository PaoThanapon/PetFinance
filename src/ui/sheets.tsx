import { useEffect, useState } from 'react'
import { cancelInvite, createInvite, liveInvite } from '../data/groups'
import { type Me, type Offset, partnerOf } from '../data/model'
import { CATEGORIES, type SharedEntry, baht, isOpen, planOffset, remaining, shareOf } from '../domain/bill'
import { dayLabel } from '../domain/day'
import { PET_KINDS, type PetKind } from '../domain/pet'
import { CodeEntry, Segmented, Sheet, splitLabel, titleOf } from './bits'
import { explain } from './errors'

/** What the partner recorded: readable and payable, but not editable. */
export function BillSheet(props: {
  me: Me
  entry: SharedEntry
  today: string
  onTogglePaid: () => void
  onClose: () => void
}) {
  const { me, entry: e, today } = props
  const nameOf = (uid: string) => me.group.members[uid]?.name ?? ''
  const debtor = me.group.memberIds.find((uid) => uid !== e.payer) ?? ''
  const rows: [string, string][] = [
    ['วันที่', dayLabel(e.date, today)],
    ['หมวด', CATEGORIES[e.cat]],
    ['คนจ่าย', nameOf(e.payer)],
    ['การหาร', splitLabel(e)],
    ...me.group.memberIds.map((uid): [string, string] => [`ส่วนของ${nameOf(uid)}`, baht(shareOf(uid, e))]),
    ...(e.cut > 0 ? [['หักล้างแล้ว', baht(e.cut)] as [string, string]] : []),
    ...(e.paid > 0 ? [['คืนแล้ว', baht(e.paid)] as [string, string]] : []),
    [`${nameOf(debtor)}ยังค้าง${nameOf(e.payer)}`, baht(remaining(e))],
  ]
  return (
    <Sheet title={titleOf(e)} onClose={props.onClose}>
      <p className="big num">{baht(e.amt)}</p>
      <dl className="facts">
        {rows.map(([label, value], n) => (
          <div className="row" key={n}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {e.split.type === 'items' && (
        <dl className="facts">
          {e.split.items.map((i, n) => (
            <div className="row" key={n}>
              <dt>
                {i.name || `รายการที่ ${n + 1}`} · {i.for === 'both' ? 'หารกัน' : nameOf(i.for)}
              </dt>
              <dd>{baht(i.amt)}</dd>
            </div>
          ))}
        </dl>
      )}
      {e.memo && (
        <p className="memo">
          <small>หมายเหตุ</small>
          {e.memo}
        </p>
      )}
      <p>
        <small>{nameOf(e.by)}เป็นคนจด แก้ไขได้แค่คนจด</small>
      </p>
      {(isOpen(e) || e.paid > 0) && (
        <button type="button" onClick={props.onTogglePaid}>
          {isOpen(e) ? 'คืนแล้ว' : 'เปลี่ยนเป็นยังไม่คืน'}
        </button>
      )}
    </Sheet>
  )
}

export function OffsetSheet(props: {
  me: Me
  open: SharedEntry[]
  today: string
  onSave: (chosen: SharedEntry[]) => void
  onClose: () => void
}) {
  const { me, open, today } = props
  const partner = partnerOf(me)!
  const [picked, setPicked] = useState<string[]>([])
  const chosen = open.filter((e) => picked.includes(e.id))
  const { amount, left } = planOffset(me.uid, chosen)
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const outcome = !amount
    ? 'เลือกอย่างน้อยฝั่งละ 1 รายการ'
    : left === 0
      ? `หักกัน ${baht(amount)} แล้วหมดพอดี ไม่มีใครค้างในรายการที่เลือก`
      : `หักกัน ${baht(amount)} แล้ว${left > 0 ? partner.name : 'คุณ'}ยังต้องคืน${left > 0 ? 'คุณ' : partner.name}อีก ${baht(Math.abs(left))} จากรายการที่เลือก`
  return (
    <Sheet title="หักล้างกัน" onClose={props.onClose}>
      <p>
        <small>ติ๊กรายการของทั้งสองฝั่งที่จะเอามาหักกัน ถ้ายอดไม่เท่ากัน ส่วนที่เกินจะยังค้างอยู่</small>
      </p>
      <div id="opick">
        {[
          { uid: me.uid, name: 'คุณ' },
          { uid: partner.uid, name: partner.name },
        ].map((side) => (
          <div key={side.uid}>
            <h3>{side.name}จ่ายไว้</h3>
            {open
              .filter((e) => e.payer === side.uid)
              .map((e) => (
                <label key={e.id}>
                  <input type="checkbox" checked={picked.includes(e.id)} onChange={() => toggle(e.id)} />
                  <span>
                    {titleOf(e)}
                    <small>{dayLabel(e.date, today)}</small>
                  </span>
                  <b className="num">{baht(remaining(e))}</b>
                </label>
              ))}
          </div>
        ))}
      </div>
      <p id="opre" role="status">
        {outcome}
      </p>
      <button type="button" className="main" disabled={!amount} onClick={() => props.onSave(chosen)}>
        หักล้างกัน
      </button>
    </Sheet>
  )
}

export const offsetTitle = (o: Offset) =>
  o.labels.map((l) => CATEGORIES[l as keyof typeof CATEGORIES] ?? l).join(' กับ ')

export function InviteSheet(props: { me: Me; onError: (e: unknown) => void; onClose: () => void }) {
  const { me, onError, onClose } = props
  const invite = liveInvite(me.group)
  const [note, setNote] = useState('')
  const guard = (p: Promise<unknown>) => p.catch((e) => setNote(explain(e)))
  const create = () => guard(createInvite(me))
  useEffect(() => {
    if (!invite) create()
  }, [])

  if (!invite)
    return (
      <Sheet title="ชวนมาช่วยเลี้ยง" onClose={onClose}>
        <p role="status">{note || 'กำลังสร้างลิงก์ชวน'}</p>
        {note && (
          <button type="button" className="main" onClick={create}>
            สร้างลิงก์ชวน
          </button>
        )}
      </Sheet>
    )

  const link = `${location.origin}/?join=${invite.code}&openExternalBrowser=1`
  const message = `${me.user.name}ชวนมาช่วยเลี้ยง${me.group.pet.name} จดเงินและหารบิลด้วยกัน\n${link}`
  const share = () =>
    navigator.share({ text: message }).catch((e: Error) => {
      if (e.name !== 'AbortError') setNote(explain(e))
    })
  const copy = () =>
    navigator.clipboard.writeText(message).then(
      () => setNote('คัดลอกแล้ว วางในแชตได้เลย'),
      () => setNote('คัดลอกไม่ได้ กดค้างที่ลิงก์เพื่อคัดลอกแทน'),
    )
  const cancel = () => {
    onClose()
    cancelInvite(me).catch(onError)
  }
  return (
    <Sheet title="ชวนมาช่วยเลี้ยง" onClose={onClose}>
      <div className="debt">
        <p>รหัสชวน</p>
        <p className="big num code">{invite.code}</p>
        <small>
          ใช้ได้ครั้งเดียว ถึง {new Date(invite.expiresAt).toLocaleDateString('th-TH', { dateStyle: 'medium' })}
        </small>
        <p className="gap" style={{ overflowWrap: 'anywhere' }}>
          {link}
        </p>
      </div>
      <a
        className="button"
        href={`https://line.me/R/share?text=${encodeURIComponent(message)}`}
        target="_blank"
        rel="noreferrer"
      >
        ส่งทาง LINE
      </a>
      {'share' in navigator && (
        <button type="button" onClick={share}>
          ส่งทางแอปอื่น
        </button>
      )}
      <button type="button" onClick={copy}>
        คัดลอกลิงก์
      </button>
      <p role="status">{note}</p>
      <button type="button" className="del" onClick={cancel}>
        ยกเลิกคำชวน
      </button>
    </Sheet>
  )
}

export function AccountSheet(props: {
  me: Me
  debt: number
  onRename: (name: string) => void
  onPet: (change: { name: string } | { kind: PetKind }) => void
  onLeave: () => void
  onCode: (code: string) => void
  onSignOut: () => void
  onClose: () => void
}) {
  const { me } = props
  const partner = partnerOf(me)
  const [name, setName] = useState(me.user.name)
  const [petName, setPetName] = useState(me.group.pet.name)
  const [leaving, setLeaving] = useState(false)
  const saveName = () => {
    if (name.trim() && name.trim() !== me.user.name) props.onRename(name.trim())
  }
  const savePetName = () => {
    if (petName.trim() && petName.trim() !== me.group.pet.name) props.onPet({ name: petName.trim() })
  }
  return (
    <Sheet title="บัญชีและน้อง" onClose={props.onClose}>
      <label>
        ชื่อของคุณ
        <input maxLength={20} value={name} onChange={(e) => setName(e.target.value)} onBlur={saveName} />
      </label>
      <label>
        ชื่อน้อง
        <input
          maxLength={20}
          value={petName}
          onChange={(e) => setPetName(e.target.value)}
          onBlur={savePetName}
        />
      </label>
      <Segmented
        label="น้องเป็นตัวอะไร"
        options={Object.entries(PET_KINDS) as [PetKind, string][]}
        value={me.group.pet.kind}
        onPick={(kind) => props.onPet({ kind })}
      />
      <button type="button" onClick={props.onSignOut}>
        ออกจากระบบ
      </button>
      {!partner && <CodeEntry onCode={props.onCode} />}
      {partner && !leaving && (
        <button type="button" className="del" onClick={() => setLeaving(true)}>
          เลิกเลี้ยงกับ{partner.name}
        </button>
      )}
      {partner && leaving && (
        <div className="debt">
          <b>เลิกเลี้ยงกับ{partner.name}ใช่ไหม</b>
          <p>
            {props.debt !== 0 && `ยังค้างกันอยู่ ${baht(Math.abs(props.debt))} `}
            แต่ละคนจะได้รายจ่ายส่วนตัวและแมวของตัวเองไป บิลที่เคยหารกันเปิดดูได้ แต่แก้ไม่ได้อีก และย้อนกลับไม่ได้
          </p>
          <div className="row gap">
            <button type="button" onClick={() => setLeaving(false)}>
              ไม่เลิก
            </button>
            <button type="button" className="del" onClick={props.onLeave}>
              ยืนยันเลิกเลี้ยงด้วยกัน
            </button>
          </div>
        </div>
      )}
    </Sheet>
  )
}
