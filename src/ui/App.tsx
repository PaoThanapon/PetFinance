import { useEffect, useRef, useState } from 'react'
import * as data from '../data/entries'
import { changePet, closeGroup, isCode, normalizeCode, rename } from '../data/groups'
import { type Me, partnerOf } from '../data/model'
import { signOut } from '../data/session'
import { type Entry, type SharedEntry, type Uid, baht, canEdit, netFor, remaining } from '../domain/bill'
import { monthStart } from '../domain/day'
import { XP_PER_MEAL, levelOf, levelProgress, moodOf } from '../domain/pet'
import { EntryForm } from './EntryForm'
import { Room } from './Room'
import { Join, SignIn, SignUp } from './Welcome'
import { Icon, type Names } from './bits'
import { explain } from './errors'
import { useAccount, useAuthUser, useEntries, useToday } from './hooks'
import { Home, List, Owe, periodsFor } from './pages'
import { AccountSheet, BillSheet, InviteSheet, OffsetSheet } from './sheets'

const PENDING_INVITE = 'pendingInvite'

function takeInviteFromUrl(): string | null {
  const params = new URLSearchParams(location.search)
  const code = normalizeCode(params.get('join') ?? '')
  if (isCode(code)) {
    localStorage.setItem(PENDING_INVITE, code)
    history.replaceState(null, '', location.pathname)
  }
  return localStorage.getItem(PENDING_INVITE)
}

const Loading = () => <Room kind="cat" level={2} pose="happy" say="รอหนูแป๊บนึงนะ" />

export function App() {
  const authUser = useAuthUser()
  const [code, setCode] = useState(takeInviteFromUrl)
  if (authUser === undefined) return <Loading />
  if (!authUser) return <SignIn code={code} />
  return (
    <Account
      key={authUser.uid}
      uid={authUser.uid}
      googleName={(authUser.displayName ?? '').split(' ')[0].slice(0, 20)}
      code={code}
      onCode={(entered) => {
        localStorage.setItem(PENDING_INVITE, entered)
        setCode(entered)
      }}
      onCodeUsed={() => {
        localStorage.removeItem(PENDING_INVITE)
        setCode(null)
      }}
    />
  )
}

function Account(props: {
  uid: Uid
  googleName: string
  code: string | null
  onCode: (code: string) => void
  onCodeUsed: () => void
}) {
  const { uid } = props
  const [error, setError] = useState('')
  const { user, group } = useAccount(uid, (e) => setError(explain(e)))
  if (error)
    return (
      <main className="pg">
        <h1>{error}</h1>
        <button type="button" className="main" onClick={() => location.reload()}>
          ลองใหม่
        </button>
      </main>
    )
  if (user === undefined) return <Loading />
  if (props.code)
    return (
      <Join
        uid={uid}
        code={props.code}
        suggestedName={user?.name ?? props.googleName}
        onDone={props.onCodeUsed}
      />
    )
  if (user === null) return <SignUp uid={uid} suggestedName={props.googleName} onCode={props.onCode} />
  if (!group) return <Loading />
  return <Main key={group.id} me={{ uid, user, group }} onCode={props.onCode} />
}

type Tab = 'home' | 'owe' | 'list'
type Open = { sheet: 'none' } | { sheet: 'entry'; entry?: Entry } | { sheet: 'offset' | 'invite' | 'account' }

function Main({ me, onCode }: { me: Me; onCode: (code: string) => void }) {
  const today = useToday()
  const [tab, setTab] = useState<Tab>('home')
  const [openSheet, setOpenSheet] = useState<Open>({ sheet: 'none' })
  const [periodKey, setPeriodKey] = useState('week')
  const [pose, setPose] = useState<{ name: 'eat' | 'love'; say: string } | null>(null)
  const [toast, setToast] = useState<{ text: string; undo?: () => Promise<unknown> } | null>(null)
  const poseTimer = useRef(0)
  const toastTimer = useRef(0)

  const latest = useRef(me)
  latest.current = me
  const { pet } = me.group
  const partner = partnerOf(me)
  const level = levelOf(pet.xp)
  const mood = moodOf(pet, today)
  const names: Names = { me: me.uid, of: (u) => (u === me.uid ? 'คุณ' : (me.group.members[u]?.name ?? '')) }

  const periods = periodsFor(today)
  const period = periods.find((p) => p.key === periodKey)!
  const recentFrom = monthStart(today, 1)
  const from = period.from < recentFrom ? period.from : recentFrom
  const { entries, open, offsets } = useEntries(me.uid, me.group.id, from, (e) => say(explain(e)))

  function say(text: string, undo?: () => Promise<unknown>) {
    clearTimeout(toastTimer.current)
    setToast({ text, undo })
    toastTimer.current = window.setTimeout(setToast, 7000, null)
  }
  function strike(name: 'eat' | 'love', text: string, ms: number, then?: () => void) {
    clearTimeout(poseTimer.current)
    setPose({ name, say: text })
    poseTimer.current = window.setTimeout(then ?? (() => setPose(null)), ms)
  }
  const failed = (e: unknown) => say(explain(e))

  /** Plain writes show at once and reach the server later, so an offline write still counts as saved. */
  function write(job: Promise<unknown>, text: string, undo?: () => Promise<unknown>) {
    say(text, undo)
    job.catch(failed)
  }
  const close = () => setOpenSheet({ sheet: 'none' })
  const go = (to: Tab) => {
    setTab(to)
    scrollTo(0, 0)
  }

  useEffect(
    () => () => {
      clearTimeout(poseTimer.current)
      clearTimeout(toastTimer.current)
    },
    [],
  )
  const hadPartner = useRef(partner !== null)
  useEffect(() => {
    if (partner && !hadPartner.current) {
      close()
      strike('love', `${partner.name}มาเลี้ยงหนูด้วยกันแล้ว`, 4000)
    }
    hadPartner.current = partner !== null
  }, [partner?.uid])

  function celebrateMeal() {
    go('home')
    const next = levelOf(pet.xp + XP_PER_MEAL)
    const gift = next === 4 ? ' ได้ผ้าพันคอด้วย' : next === 6 ? ' ได้มงกุฎด้วย' : ''
    const after = next > level ? `โตขึ้นเป็นเลเวล ${next} แล้ว${gift}` : `อิ่มจัง +${XP_PER_MEAL}`
    strike('eat', `ง่ำๆ อร่อย ขอบคุณนะ${me.user.name}`, 2300, () => strike('love', after, 3200))
  }

  function saveEntry(next: Entry, prev?: Entry) {
    close()
    if (!prev) {
      write(data.addEntry(me, next, today), `จด ${baht(next.amt)} แล้ว`, () =>
        data.undoAdd(me, latest.current, next, today),
      )
      celebrateMeal()
      return
    }
    const hadOffsets = prev.kind === 'shared' && prev.offsetIds.length > 0
    const job = data.editEntry(me, prev, next)
    if (hadOffsets) job.then(() => say('บันทึกแล้ว'), failed)
    else write(job, 'บันทึกแล้ว', () => data.restoreEntry(me, prev, next))
  }

  function deleteEntry(e: Entry) {
    close()
    if (e.kind === 'shared' && e.offsetIds.length)
      data.removeEntry(me, e).then(() => say('ลบแล้ว และยกเลิกการหักล้างที่เกี่ยวข้อง'), failed)
    else write(data.removeEntry(me, e), 'ลบรายการแล้ว', () => data.restoreEntry(me, e))
  }

  function markPaid(list: SharedEntry[], text: string) {
    const before = list.map((entry) => ({ entry, paid: entry.paid }))
    write(data.setPaid(me, list.map(data.fullyPaid)), text, () => data.setPaid(me, before))
  }

  function pay(e: SharedEntry) {
    close()
    markPaid([e], `คืนแล้ว ${baht(remaining(e))}`)
  }
  function unpay(e: SharedEntry) {
    close()
    write(data.setPaid(me, [{ entry: e, paid: 0 }]), 'เปลี่ยนเป็นยังไม่คืนแล้ว', () =>
      data.setPaid(me, [{ entry: e, paid: e.paid }]),
    )
  }
  function cancelOffset(id: string) {
    data
      .cancelOffset(me, id)
      .then(
        (paid) => say(paid ? `ยกเลิกการหักล้างแล้ว แต่ยังนับว่าคืนไป ${baht(paid)}` : 'ยกเลิกการหักล้างแล้ว'),
        failed,
      )
  }

  const viewed = openSheet.sheet === 'entry' ? openSheet.entry : undefined
  const current = entries.find((e) => e.id === viewed?.id) ?? viewed
  const readOnly = current?.kind === 'shared' && !canEdit(me.uid, current) ? current : null

  const page = {
    me,
    names,
    today,
    entries,
    open,
    offsets,
    onOpenEntry: (entry: Entry) => setOpenSheet({ sheet: 'entry', entry }),
    onInvite: () => setOpenSheet({ sheet: 'invite' }),
  }
  const moodText = {
    happy: pet.streak > 1 ? `อิ่มแล้ว จดต่อกันมา ${pet.streak} วัน` : 'อิ่มแล้ว ขอบคุณนะ',
    hungry: 'วันนี้ยังไม่ได้กินข้าวเลย จดให้หน่อยนะ',
    sleepy: 'คิดถึงนะ จดสักรายการแล้วมาเล่นกัน',
  }[mood]

  return (
    <>
      {tab === 'home' && (
        <Room
          kind={pet.kind}
          level={level}
          pose={pose?.name ?? mood}
          say={pose?.say ?? moodText}
          onPat={() => strike('love', 'ชอบให้ลูบหัวที่สุด', 1800)}
        >
          <div id="who">
            <b id="myname">{me.user.name}</b>
            <button type="button" className="text" onClick={() => setOpenSheet({ sheet: 'account' })}>
              บัญชี
            </button>
          </div>
          <div className="lv">
            <div className="row">
              <b>{pet.name}</b>
              <span>เลเวล {level}</span>
            </div>
            <div className="bar">
              <i style={{ width: `${levelProgress(pet.xp)}%` }} />
            </div>
          </div>
        </Room>
      )}
      <main>
        {tab === 'home' && (
          <Home
            {...page}
            onGo={go}
            onNoSpend={() => {
              write(data.feedPet(me, today).commit(), 'บันทึกว่าวันนี้ไม่ได้ใช้เงิน', () =>
                data.undoMeal(me, latest.current, today),
              )
              celebrateMeal()
            }}
          />
        )}
        {tab === 'owe' && (
          <Owe
            {...page}
            onPaid={pay}
            onUnpaid={unpay}
            onPaidAll={() => markPaid(open, 'เคลียร์ครบทุกรายการแล้ว')}
            onOffset={() => setOpenSheet({ sheet: 'offset' })}
            onCancelOffset={(o) => cancelOffset(o.id)}
          />
        )}
        {tab === 'list' && <List {...page} period={period} onPeriod={setPeriodKey} />}
      </main>
      <nav aria-label="เมนูหลัก">
        <div>
          <NavButton icon="house" text="บ้านน้อง" on={tab === 'home'} go={() => go('home')} />
          <NavButton icon="swap" text="เคลียร์เงิน" on={tab === 'owe'} go={() => go('owe')} />
          <button type="button" id="add" onClick={() => setOpenSheet({ sheet: 'entry' })}>
            <Icon name="plus" />
            จดรายจ่าย
          </button>
          <NavButton icon="lines" text="รายการ" on={tab === 'list'} go={() => go('list')} />
        </div>
      </nav>

      {readOnly && (
        <BillSheet
          me={me}
          entry={readOnly}
          today={today}
          onPaid={() => pay(readOnly)}
          onUnpaid={() => unpay(readOnly)}
          onClose={close}
        />
      )}
      {openSheet.sheet === 'entry' && !readOnly && (
        <EntryForm
          entry={openSheet.entry}
          people={{ me: { uid: me.uid, name: me.user.name }, partner }}
          petName={pet.name}
          today={today}
          onSave={(e) => saveEntry(e, openSheet.entry)}
          onDelete={() => deleteEntry(openSheet.entry!)}
          onPaid={() => pay(openSheet.entry as SharedEntry)}
          onUnpaid={() => unpay(openSheet.entry as SharedEntry)}
          onClose={close}
        />
      )}
      {openSheet.sheet === 'offset' && partner && (
        <OffsetSheet
          me={me}
          open={open}
          today={today}
          onClose={close}
          onSave={(chosen) => {
            close()
            data
              .addOffset(me, chosen, today)
              .then((o) => say(`หักล้างกัน ${baht(o.amount)} แล้ว`, () => data.cancelOffset(me, o.id)), failed)
          }}
        />
      )}
      {openSheet.sheet === 'invite' && !partner && <InviteSheet me={me} onError={failed} onClose={close} />}
      {openSheet.sheet === 'account' && (
        <AccountSheet
          me={me}
          debt={netFor(me.uid, open)}
          onClose={close}
          onRename={(name) => write(rename(me, name), 'เปลี่ยนชื่อแล้ว')}
          onPet={(change) => write(changePet(me, change), 'บันทึกแล้ว')}
          onCode={onCode}
          onLeave={() => {
            close()
            closeGroup(me).catch(failed)
          }}
          onSignOut={() => {
            close()
            signOut().catch(failed)
          }}
        />
      )}
      {toast && (
        <div id="toast" role="status">
          <span>{toast.text}</span>
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                toast.undo!().catch(failed)
                setToast(null)
              }}
            >
              เลิกทำ
            </button>
          )}
        </div>
      )}
    </>
  )
}

const NavButton = (props: { icon: string; text: string; on: boolean; go: () => void }) => (
  <button type="button" aria-current={props.on ? 'page' : undefined} onClick={props.go}>
    <Icon name={props.icon} />
    {props.text}
  </button>
)
