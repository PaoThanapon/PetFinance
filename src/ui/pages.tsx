import { useState } from 'react'
import { liveInvite, readPastGroup } from '../data/groups'
import { type Me, type Offset, partnerOf } from '../data/model'
import {
  CATEGORIES,
  type Category,
  type Entry,
  type SharedEntry,
  baht,
  netFor,
  newestFirst,
  shareOf,
  totalRemaining,
} from '../domain/bill'
import { addDays, dayLabel, monthLabel, monthStart } from '../domain/day'
import { EntryRow, Icon, type Names, OpenRow, titleOf } from './bits'
import { explain } from './errors'
import { offsetTitle } from './sheets'

export interface PageProps {
  me: Me
  names: Names
  today: string
  entries: Entry[]
  open: SharedEntry[]
  offsets: Offset[]
  onOpenEntry: (e: Entry) => void
  onInvite: () => void
}

const debtTitle = (net: number, partner: string) =>
  net > 0 ? `${partner}ต้องคืนคุณ` : net < 0 ? `คุณต้องคืน${partner}` : 'หักลบกันพอดี ไม่ต้องโอน'

export function Home(props: PageProps & { onNoSpend: () => void; onGo: (tab: 'owe' | 'list') => void }) {
  const { me, names, today, open } = props
  const partner = partnerOf(me)
  const net = netFor(me.uid, open)
  const waiting = !partner && liveInvite(me.group) !== null
  const loggedToday = (uid: string) => me.group.members[uid].lastDay === today
  return (
    <div id="home">
      <section className="debt" id="net">
        {!partner && (
          <>
            <p className="num" style={{ fontSize: 22 }}>
              {waiting ? 'รออีกคนตอบรับคำชวน' : `ชวนแฟนมาช่วยเลี้ยง${me.group.pet.name}`}
            </p>
            <div className="row gap">
              <small>{waiting ? 'ระหว่างนี้จดคนเดียวได้ตามปกติ' : 'หารบิลและดูยอดค้างกันได้ด้วย'}</small>
              <button type="button" className="main" onClick={props.onInvite}>
                {waiting ? 'ดูคำชวน' : 'ชวนเลย'}
              </button>
            </div>
          </>
        )}
        {partner && open.length > 0 && (
          <>
            <p>{debtTitle(net, partner.name)}</p>
            <p className="big num">{baht(Math.abs(net))}</p>
            <div className="row">
              <small>ยังไม่เคลียร์ {open.length} รายการ</small>
              <button type="button" className="main" onClick={() => props.onGo('owe')}>
                ดูที่มาของยอด
              </button>
            </div>
          </>
        )}
        {partner && !open.length && (
          <p className="num" style={{ fontSize: 24 }}>
            ไม่มีใครค้างใคร
          </p>
        )}
      </section>
      <section>
        <h2>วันนี้ใครจดแล้วบ้าง</h2>
        <div className="today">
          {[me.uid, ...(partner ? [partner.uid] : [])].map((uid) => (
            <div key={uid}>
              <span className={loggedToday(uid) ? 'dot on' : 'dot'}>
                {loggedToday(uid) && <Icon name="tick" />}
              </span>
              <span>
                {me.group.members[uid].name}
                <small>{loggedToday(uid) ? 'จดแล้ว' : 'ยังไม่ได้จด'}</small>
              </span>
            </div>
          ))}
        </div>
        {!loggedToday(me.uid) && (
          <button type="button" onClick={props.onNoSpend}>
            วันนี้ไม่ได้ใช้เงิน
          </button>
        )}
      </section>
      <section>
        <div className="row">
          <h2>จดล่าสุด</h2>
          <button type="button" className="text" onClick={() => props.onGo('list')}>
            ดูทั้งหมด
          </button>
        </div>
        <div id="recent">
          {props.entries.slice(0, 5).map((e) => (
            <EntryRow key={e.id} entry={e} names={names} onOpen={() => props.onOpenEntry(e)} />
          ))}
          {!props.entries.length && <p className="empty">ยังไม่มีรายการ กดจดรายจ่ายเพื่อเริ่ม</p>}
        </div>
      </section>
    </div>
  )
}

function PastGroup({ id, me, today }: { id: string; me: Me; today: string }) {
  const [past, setPast] = useState<Awaited<ReturnType<typeof readPastGroup>>>()
  const [error, setError] = useState('')
  if (!past)
    return (
      <>
        <button type="button" onClick={() => readPastGroup(id).then(setPast, (e) => setError(explain(e)))}>
          เปิดดูบิลเก่า
        </button>
        <p className="err">{error}</p>
      </>
    )
  const { group, entries } = past
  const other = group.memberIds.find((m) => m !== me.uid)!
  const names: Names = { me: me.uid, of: (u) => (u === me.uid ? 'คุณ' : group.members[u].name) }
  return (
    <>
      <p>เคยเลี้ยงกับ{group.members[other].name}</p>
      {entries.sort(newestFirst).map((e) => (
        <div key={e.id}>
          <small>{dayLabel(e.date, today)}</small>
          <EntryRow entry={e} names={names} />
        </div>
      ))}
      {!entries.length && <p className="empty">ไม่มีบิลที่หารกัน</p>}
    </>
  )
}

export function Owe(
  props: PageProps & {
    onPaid: (e: SharedEntry) => void
    onUnpaid: (e: SharedEntry) => void
    onPaidAll: () => void
    onOffset: () => void
    onCancelOffset: (o: Offset) => void
  },
) {
  const { me, today, open, offsets } = props
  const [confirming, setConfirming] = useState(false)
  const partner = partnerOf(me)
  const past = me.user.pastGroupIds ?? []
  const history = past.length > 0 && (
    <section>
      <h2>บิลจากกลุ่มเก่า</h2>
      {past.map((id) => (
        <PastGroup key={id} id={id} me={me} today={today} />
      ))}
    </section>
  )
  if (!partner)
    return (
      <div id="owe">
        <div className="stack">
          <h1>ยังเลี้ยงคนเดียวอยู่</h1>
          <p>ชวนอีกคนมาก่อน แล้วจะหารบิลและดูได้ว่าใครค้างใคร</p>
          <button type="button" className="main" onClick={props.onInvite}>
            ชวนมาเลี้ยงด้วยกัน
          </button>
        </div>
        {history}
      </div>
    )

  const net = netFor(me.uid, open)
  const sides = [
    {
      title: `${partner.name}ยังไม่คืนคุณ`,
      sum: `ส่วนของ${partner.name}ที่คุณออกให้`,
      debtor: partner.name,
      entries: open.filter((e) => e.payer === me.uid),
    },
    {
      title: `คุณยังไม่คืน${partner.name}`,
      sum: `ส่วนของคุณที่${partner.name}ออกให้`,
      debtor: 'คุณ',
      entries: open.filter((e) => e.payer !== me.uid),
    },
  ]
  const bothOwe = sides.every((s) => s.entries.length)
  const [more, less] = net > 0 ? sides : sides.toReversed()
  const amount = baht(Math.abs(net))
  const settle =
    net < 0 ? `โอน ${amount} แล้ว เคลียร์ทั้งหมด` : net > 0 ? `ได้รับ ${amount} แล้ว เคลียร์ทั้งหมด` : 'เคลียร์ทั้งหมด'
  return (
    <div id="owe">
      <h1>
        {open.length ? `${debtTitle(net, partner.name)} ${net ? baht(Math.abs(net)) : ''}` : 'ไม่มีใครค้างใคร'}
      </h1>
      {open.length > 0 && (
        <div className="stack">
          {bothOwe && (
            <dl className="facts sum">
              <div className="row">
                <dt>{more.sum}</dt>
                <dd>{baht(totalRemaining(more.entries))}</dd>
              </div>
              <div className="row">
                <dt>{less.sum}</dt>
                <dd>−{baht(totalRemaining(less.entries))}</dd>
              </div>
              <div className="row">
                <dt>
                  {net < 0 ? `คุณโอนให้${partner.name}` : net > 0 ? `${partner.name}โอนให้คุณ` : 'เหลือต้องโอน'}
                </dt>
                <dd>{amount}</dd>
              </div>
            </dl>
          )}
          {confirming ? (
            <div className="row">
              <button
                type="button"
                className="main"
                onClick={() => {
                  setConfirming(false)
                  props.onPaidAll()
                }}
              >
                ยืนยัน เคลียร์ {open.length} รายการ
              </button>
              <button type="button" onClick={() => setConfirming(false)}>
                ยังก่อน
              </button>
            </div>
          ) : (
            <button type="button" className="main" onClick={() => setConfirming(true)}>
              {settle}
            </button>
          )}
        </div>
      )}
      {sides.map((s) => (
        <section key={s.title}>
          <div className="row">
            <h2>{s.title}</h2>
            <span className="num" style={{ fontSize: 20 }}>
              {baht(totalRemaining(s.entries))}
            </span>
          </div>
          {s.entries.map((e) => (
            <OpenRow
              key={e.id}
              entry={e}
              debtor={s.debtor}
              today={today}
              onOpen={() => props.onOpenEntry(e)}
              onPaid={() => props.onPaid(e)}
              onUnpaid={() => props.onUnpaid(e)}
            />
          ))}
          {!s.entries.length && <p className="empty">ไม่มีรายการค้าง</p>}
        </section>
      ))}
      {bothOwe && (
        <button type="button" className="text start gap" onClick={props.onOffset}>
          เลือกบางรายการมาหักล้างกัน
        </button>
      )}
      {offsets.length > 0 && (
        <section>
          <h2>หักล้างไปแล้ว</h2>
          {offsets.map((o) => (
            <div className="it" key={o.id}>
              <span className="t">
                <b>{offsetTitle(o)}</b>
                <small>
                  {dayLabel(o.date, today)} · หักกัน {baht(o.amount)}
                </small>
              </span>
              <button type="button" className="ok" onClick={() => props.onCancelOffset(o)}>
                ยกเลิก
              </button>
            </div>
          ))}
        </section>
      )}
      {history}
    </div>
  )
}

const MONTHS_BACK = 12
export interface Period {
  key: string
  label: string
  from: string
  to: string
}
export function periodsFor(today: string): Period[] {
  const months = Array.from({ length: MONTHS_BACK }, (_, n) => ({
    key: `m${n}`,
    label: n === 0 ? 'เดือนนี้' : n === 1 ? 'เดือนก่อน' : monthLabel(monthStart(today, n)),
    from: monthStart(today, n),
    to: addDays(monthStart(today, n - 1), -1),
  }))
  return [
    { key: 'week', label: '7 วันล่าสุด', from: addDays(today, -6), to: today },
    ...months,
    { key: 'all', label: 'ทั้งหมด', from: '0000-01-01', to: '9999-12-31' },
  ]
}

type Scope = 'all' | 'own' | 'shared'

export function List(props: PageProps & { period: Period; onPeriod: (key: string) => void }) {
  const { me, period, today } = props
  const [scope, setScope] = useState<Scope>('all')
  const [search, setSearch] = useState('')
  const partner = partnerOf(me)
  const words = search.trim().toLowerCase()
  const shown = props.entries.filter(
    (e) =>
      e.date >= period.from &&
      e.date <= period.to &&
      (scope === 'all' || e.kind === scope) &&
      (!words || `${titleOf(e)} ${CATEGORIES[e.cat]}`.toLowerCase().includes(words)),
  )
  const byCat = new Map<Category, number>()
  for (const e of shown) byCat.set(e.cat, (byCat.get(e.cat) ?? 0) + shareOf(me.uid, e))
  const cats = [...byCat].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  const total = cats.reduce((sum, [, v]) => sum + v, 0)
  const days = [...new Set(shown.map((e) => e.date))]

  return (
    <div id="list">
      <h1>รายการใช้จ่าย</h1>
      <div className="f">
        <label>
          ช่วงเวลา
          <select value={period.key} onChange={(e) => props.onPeriod(e.target.value)}>
            {periodsFor(today).map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        {partner && (
          <label>
            แสดง
            <select value={scope} onChange={(e) => setScope(e.target.value as Scope)}>
              <option value="all">ทุกรายการ</option>
              <option value="own">ส่วนตัว</option>
              <option value="shared">ที่มี{partner.name}ด้วย</option>
            </select>
          </label>
        )}
        <label className="w">
          ค้นหา
          <input
            type="search"
            placeholder="เช่น ชาบู"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>
      {shown.length > 0 && (
        <section id="sum">
          <p>ค่าใช้จ่ายของคุณ</p>
          <p className="num" style={{ fontSize: 36, lineHeight: 1.3 }}>
            {baht(total)}
          </p>
          {partner && (
            <p>
              <small>บิลที่หารกันนับเฉพาะส่วนของคุณ</small>
            </p>
          )}
          {cats.map(([c, v]) => (
            <div className="cat" key={c}>
              <span>{CATEGORIES[c]}</span>
              <span className="bar">
                <i style={{ width: `${(v / cats[0][1]) * 100}%` }} />
              </span>
              <span className="num">{baht(v)}</span>
            </div>
          ))}
        </section>
      )}
      <div id="rows">
        {days.map((day) => (
          <div key={day}>
            <h3>{dayLabel(day, today)}</h3>
            {shown
              .filter((e) => e.date === day)
              .map((e) => (
                <EntryRow key={e.id} entry={e} names={props.names} onOpen={() => props.onOpenEntry(e)} />
              ))}
          </div>
        ))}
        {!shown.length && <p className="empty">ไม่พบรายการในช่วงนี้</p>}
      </div>
    </div>
  )
}
