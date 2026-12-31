import { type FormEvent, useState } from 'react'
import { newEntryId } from '../data/entries'
import {
  type BillItem,
  CATEGORIES,
  type Category,
  type Entry,
  type Split,
  type Uid,
  baht,
  itemsTotal,
  owedBy,
  parseBaht,
} from '../domain/bill'
import { Icon, PaidButtons, Segmented, Sheet } from './bits'

export interface People {
  me: { uid: Uid; name: string }
  partner: { uid: Uid; name: string } | null
}
interface DraftItem {
  key: string
  name: string
  amt: string
  for: BillItem['for']
}
type SplitType = Split['type']

const plain = (satang: number) => String(satang / 100)
const blankItem = (who: BillItem['for']): DraftItem => ({ key: newEntryId(), name: '', amt: '', for: who })
const isBlank = (i: DraftItem) => !i.name.trim() && !i.amt.trim()

export function EntryForm(props: {
  entry?: Entry
  people: People
  petName: string
  today: string
  onSave: (e: Entry) => void
  onDelete: () => void
  onPaid: () => void
  onUnpaid: () => void
  onClose: () => void
}) {
  const { entry, today } = props
  const { me, partner } = props.people
  const old = entry?.kind === 'shared' ? entry : undefined

  const [amount, setAmount] = useState(entry ? plain(entry.amt) : '')
  const [cat, setCat] = useState<Category>(entry?.cat ?? 'food')
  const [note, setNote] = useState(entry?.note ?? '')
  const [memo, setMemo] = useState(entry?.memo ?? '')
  const [memoOpen, setMemoOpen] = useState(Boolean(entry?.memo))
  const [pickedDate, setPickedDate] = useState(entry?.date)
  const [withPartner, setWithPartner] = useState(Boolean(old))
  const [payer, setPayer] = useState<Uid>(old?.payer ?? me.uid)
  const [splitType, setSplitType] = useState<SplitType>(old?.split.type ?? 'half')
  const [custom, setCustom] = useState(old?.split.type === 'custom' ? plain(old.split.owe) : '')
  const [items, setItems] = useState<DraftItem[]>(
    old?.split.type === 'items'
      ? old.split.items.map((i) => ({ ...i, key: newEntryId(), amt: plain(i.amt) }))
      : [blankItem(me.uid), blankItem(partner?.uid ?? 'both')],
  )
  const [error, setError] = useState('')

  const date = pickedDate ?? today
  const billItems: BillItem[] = items
    .filter((i) => !isBlank(i))
    .map((i) => ({ name: i.name.trim(), amt: parseBaht(i.amt) ?? 0, for: i.for }))
  const usesItems = withPartner && splitType === 'items'
  const amt = usesItems && !amount.trim() ? itemsTotal(billItems) : (parseBaht(amount) ?? 0)
  const debtor = payer === me.uid ? partner : me
  const creditor = payer === me.uid ? me : partner

  const treater = payer === me.uid ? 'คุณ' : partner?.name

  const split: Split =
    splitType === 'items'
      ? { type: 'items', items: billItems }
      : splitType === 'custom'
        ? { type: 'custom', owe: parseBaht(custom) ?? 0 }
        : { type: splitType }
  const owe = withPartner && debtor ? owedBy(debtor.uid, amt, split) : 0

  function problem(): string {
    if (usesItems) {
      if (!billItems.length) return 'ใส่อย่างน้อย 1 รายการก่อนนะ'
      const bad = items.findIndex((i) => !isBlank(i) && !parseBaht(i.amt))
      if (bad >= 0) return `ใส่ราคารายการที่ ${bad + 1} เป็นตัวเลขก่อนนะ`
    }
    if (amt <= 0) return 'ใส่จำนวนเงินเป็นตัวเลขก่อนนะ'
    if (withPartner && splitType === 'custom' && (owe <= 0 || owe > amt))
      return 'ยอดที่ต้องคืนต้องมากกว่า 0 และไม่เกินยอดจ่าย'
    if (date > today) return 'เลือกวันที่ไม่เกินวันนี้'
    return ''
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const found = problem()
    if (found) return setError(found)
    const bill = {
      id: entry?.id ?? newEntryId(),
      date,
      cat,
      note: note.trim(),
      ...(memo.trim() && { memo: memo.trim() }),
      amt,
      createdAt: entry?.createdAt ?? Date.now(),
    }
    props.onSave(
      withPartner
        ? {
            ...bill,
            kind: 'shared',
            payer,
            by: old?.by ?? me.uid,
            split,
            owe,
            cut: old?.cut ?? 0,
            paid: old?.paid ?? 0,
            offsetIds: old?.offsetIds ?? [],
          }
        : { ...bill, kind: 'own' },
    )
  }

  const editItem = (key: string, change: Partial<DraftItem>) => {
    setError('')
    setItems((all) => all.map((i) => (i.key === key ? { ...i, ...change } : i)))
  }
  const gap = amt - itemsTotal(billItems)

  return (
    <Sheet title={entry ? 'แก้ไขรายการ' : 'จดรายจ่าย'} onClose={props.onClose}>
      <form style={{ padding: 0 }} noValidate onSubmit={submit}>
        <div className="amt">
          <span>฿</span>
          <input
            id="amt"
            aria-label="จำนวนเงิน"
            inputMode="decimal"
            autoComplete="off"
            placeholder={usesItems ? baht(itemsTotal(billItems)).slice(1) : '0'}
            aria-describedby={usesItems ? 'amthint' : undefined}
            autoFocus
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value)
              setError('')
            }}
          />
        </div>
        {usesItems && <small id="amthint">รวมให้อัตโนมัติ ใส่เองเฉพาะเมื่อมี VAT หรือส่วนลด</small>}
        <div className="cats" role="group" aria-label="หมวด">
          {(Object.keys(CATEGORIES) as Category[]).map((c) => (
            <button type="button" key={c} aria-pressed={c === cat} onClick={() => setCat(c)}>
              <Icon name={c} />
              {CATEGORIES[c]}
            </button>
          ))}
        </div>
        <div className="two">
          <label>
            จดว่า
            <input
              maxLength={60}
              placeholder="ไม่ใส่ก็ได้"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <label>
            วันที่
            <input
              type="date"
              max={today}
              value={date}
              onChange={(e) => setPickedDate(e.target.value || undefined)}
            />
          </label>
        </div>

        {memoOpen ? (
          <label>
            หมายเหตุ
            <textarea
              rows={3}
              maxLength={300}
              placeholder="เช่น จริงๆ 473 แต่หารแค่ 400 เพราะฉันกินเยอะกว่า"
              autoFocus={!entry?.memo}
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
            />
            {withPartner && partner && <small>{partner.name}จะเห็นหมายเหตุนี้ด้วย</small>}
          </label>
        ) : (
          <button type="button" className="text start" onClick={() => setMemoOpen(true)}>
            เพิ่มหมายเหตุ
          </button>
        )}

        {partner && (
          <label id="sw">
            <input
              type="checkbox"
              checked={withPartner}
              disabled={old !== undefined && old.payer !== me.uid}
              onChange={(e) => {
                setWithPartner(e.target.checked)
                setPayer(me.uid)
                setError('')
              }}
            />
            <span>เพิ่ม{partner.name}ในรายการนี้</span>
          </label>
        )}
        {withPartner && partner && debtor && creditor && (
          <div id="shared">
            <div>
              <label>ใครจ่ายเงินไป</label>
              <Segmented
                label="ใครจ่ายเงินไป"
                options={[
                  [me.uid, `${me.name} (คุณ)`],
                  [partner.uid, partner.name],
                ]}
                value={payer}
                onPick={setPayer}
              />
            </div>
            <div>
              <label>จ่ายค่าของใคร</label>
              <div className="opts" role="group" aria-label="จ่ายค่าของใคร">
                {(
                  [
                    ['half', 'หารครึ่ง'],
                    ['treat', `${treater}เลี้ยง`],
                    ['full', `ออกให้${debtor.name}ก่อน ต้องคืน`],
                    ['items', 'แยกตามรายการ กินไม่เหมือนกัน'],
                    ['custom', 'ใส่ยอดเอง'],
                  ] as [SplitType, string][]
                ).map(([type, text]) => (
                  <button
                    type="button"
                    key={type}
                    data-split={type === 'custom' ? 'cust' : type}
                    aria-pressed={type === splitType}
                    onClick={() => {
                      setSplitType(type)
                      setError('')
                    }}
                  >
                    {text}
                  </button>
                ))}
              </div>
            </div>
            {splitType === 'custom' && (
              <label>
                ยอดที่{debtor.name}ต้องคืน
                <input
                  inputMode="decimal"
                  autoComplete="off"
                  value={custom}
                  onChange={(e) => setCustom(e.target.value)}
                />
              </label>
            )}
            {splitType === 'items' && (
              <div>
                <div id="items">
                  {items.map((item, n) => (
                    <div key={item.key}>
                      <input
                        aria-label={`ชื่อรายการที่ ${n + 1}`}
                        placeholder={`รายการที่ ${n + 1}`}
                        maxLength={40}
                        value={item.name}
                        onChange={(e) => editItem(item.key, { name: e.target.value })}
                      />
                      <input
                        aria-label={`ราคารายการที่ ${n + 1}`}
                        placeholder="ราคา"
                        inputMode="decimal"
                        autoComplete="off"
                        value={item.amt}
                        onChange={(e) => editItem(item.key, { amt: e.target.value })}
                      />
                      <button
                        type="button"
                        className="del"
                        aria-label={`ลบรายการที่ ${n + 1}`}
                        disabled={items.length === 1}
                        onClick={() => setItems(items.filter((i) => i.key !== item.key))}
                      >
                        ลบ
                      </button>
                      <Segmented
                        label={`รายการที่ ${n + 1} ของใคร`}
                        options={[
                          [me.uid, me.name],
                          [partner.uid, partner.name],
                          ['both', 'หารกัน'],
                        ]}
                        value={item.for}
                        onPick={(who) => editItem(item.key, { for: who })}
                      />
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className="text"
                  disabled={items.length >= 60}
                  onClick={() => setItems([...items, blankItem('both')])}
                >
                  เพิ่มอีกรายการ
                </button>
              </div>
            )}
          </div>
        )}
        {partner && (
          <p id="pre" role="status">
            {!withPartner && `รายจ่ายส่วนตัว ${partner.name}จะไม่เห็นรายการนี้`}
            {withPartner && splitType === 'treat' && `${treater}เลี้ยง ${debtor?.name}ไม่ต้องคืน`}
            {withPartner && splitType !== 'treat' && `${debtor?.name}ต้องคืน${creditor?.name} ${baht(owe)}`}
            {usesItems &&
              billItems.length > 0 &&
              gap !== 0 &&
              `\nบิล${gap > 0 ? 'มากกว่า' : 'น้อยกว่า'}รายการรวมอยู่ ${baht(Math.abs(gap))} เฉลี่ย${gap > 0 ? ' VAT และเซอร์วิส' : 'ส่วนลด'}ให้ตามสัดส่วนแล้ว ถ้าใส่รายการไม่ครบให้เพิ่มก่อน`}
          </p>
        )}
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        <button className="main">{entry ? 'บันทึกการแก้ไข' : `บันทึก แล้วให้ข้าว${props.petName}`}</button>
        {old && old.paid > 0 && <small>คืนไปแล้ว {baht(old.paid)}</small>}
        {entry && (
          <div className="row actions">
            {old && <PaidButtons entry={old} onPaid={props.onPaid} onUnpaid={props.onUnpaid} />}
            <button type="button" className="del" onClick={props.onDelete}>
              ลบรายการ
            </button>
          </div>
        )}
      </form>
    </Sheet>
  )
}
