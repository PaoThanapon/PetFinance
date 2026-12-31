import {
  type DocumentReference,
  type Transaction,
  WriteBatch,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  increment,
  onSnapshot,
  orderBy,
  limit,
  query,
  runTransaction,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import {
  type Entry,
  type OwnEntry,
  type Satang,
  type SharedEntry,
  type Uid,
  isOpen,
  planOffset,
  remaining,
} from '../domain/bill'
import type { Day } from '../domain/bill'
import { XP_PER_MEAL, streakAfterMeal } from '../domain/pet'
import { db } from './firebase'
import { type Me, type Offset, partnerOf } from './model'

const ownCol = (uid: Uid) => collection(db, 'users', uid, 'entries')
const sharedCol = (gid: string) => collection(db, 'groups', gid, 'entries')
const offsetCol = (gid: string) => collection(db, 'groups', gid, 'offsets')
const groupRef = (gid: string) => doc(db, 'groups', gid)

const refOf = (me: Me, e: Entry): DocumentReference =>
  doc(e.kind === 'own' ? ownCol(me.uid) : sharedCol(me.group.id), e.id)

function toDoc(e: Entry) {
  const { id: _id, kind, ...data } = e
  return kind === 'own' ? data : { ...data, open: isOpen(e as SharedEntry) }
}
function toShared(id: string, data: object): SharedEntry {
  const { open: _open, ...rest } = data as Omit<SharedEntry, 'id' | 'kind'> & { open: boolean }
  return { ...rest, id, kind: 'shared' }
}

export const newEntryId = () => doc(collection(db, 'ids')).id

type Fail = (e: Error) => void

export const watchOwn = (uid: Uid, from: Day, next: (e: OwnEntry[]) => void, fail: Fail) =>
  onSnapshot(
    query(ownCol(uid), where('date', '>=', from)),
    (s) =>
      next(s.docs.map((d) => ({ ...(d.data() as Omit<OwnEntry, 'id' | 'kind'>), id: d.id, kind: 'own' }))),
    fail,
  )

export const watchShared = (gid: string, from: Day, next: (e: SharedEntry[]) => void, fail: Fail) =>
  onSnapshot(
    query(sharedCol(gid), where('date', '>=', from)),
    (s) => next(s.docs.map((d) => toShared(d.id, d.data()))),
    fail,
  )

export const watchOpen = (gid: string, next: (e: SharedEntry[]) => void, fail: Fail) =>
  onSnapshot(
    query(sharedCol(gid), where('open', '==', true)),
    (s) => next(s.docs.map((d) => toShared(d.id, d.data()))),
    fail,
  )

export const watchOffsets = (gid: string, next: (o: Offset[]) => void, fail: Fail) =>
  onSnapshot(
    query(offsetCol(gid), orderBy('createdAt', 'desc'), limit(30)),
    (s) => next(s.docs.map((d) => ({ ...(d.data() as Omit<Offset, 'id'>), id: d.id }))),
    fail,
  )

export function feedPet(me: Me, today: Day, batch: WriteBatch = writeBatch(db)): WriteBatch {
  return batch.update(groupRef(me.group.id), {
    'pet.xp': increment(XP_PER_MEAL),
    'pet.streak': streakAfterMeal(me.group.pet, today),
    'pet.lastDay': today,
    [`members.${me.uid}.lastDay`]: today,
  })
}

/** Takes back one meal. The pet still counts as fed today when the partner logged too. */
export function unfeedPet(before: Me, now: Me, today: Day, batch: WriteBatch | Transaction): void {
  const partnerFedToday = partnerOf(now)?.lastDay === today
  const change = {
    'pet.xp': increment(-XP_PER_MEAL),
    [`members.${before.uid}.lastDay`]: before.group.members[before.uid].lastDay,
    ...(!partnerFedToday && {
      'pet.streak': before.group.pet.streak,
      'pet.lastDay': before.group.pet.lastDay,
    }),
  }
  const ref = groupRef(before.group.id)
  if (batch instanceof WriteBatch) batch.update(ref, change)
  else batch.update(ref, change)
}

export function undoMeal(before: Me, now: Me, today: Day): Promise<void> {
  const batch = writeBatch(db)
  unfeedPet(before, now, today, batch)
  return batch.commit()
}

/** An own entry is saved apart from the meal, so it survives even if the group has closed meanwhile. */
export function addEntry(me: Me, e: Entry, today: Day): Promise<void> {
  if (e.kind === 'shared') return feedPet(me, today, writeBatch(db).set(refOf(me, e), toDoc(e))).commit()
  feedPet(me, today)
    .commit()
    .catch(() => {})
  return setDoc(refOf(me, e), toDoc(e))
}

export async function undoAdd(before: Me, now: Me, e: Entry, today: Day): Promise<void> {
  if (e.kind === 'own') {
    undoMeal(before, now, today).catch(() => {})
    return deleteDoc(refOf(before, e))
  }
  await changeShared(before, e, (tx) => {
    unfeedPet(before, now, today, tx)
    tx.delete(refOf(before, e))
  })
}

/** Puts an entry back exactly as it was, in place of what an edit turned it into. */
export function restoreEntry(me: Me, e: Entry, replaced: Entry = e): Promise<void> {
  const batch = writeBatch(db)
  if (replaced.kind !== e.kind) batch.delete(refOf(me, replaced))
  return batch.set(refOf(me, e), toDoc(e)).commit()
}

/** Reads everything first, because a transaction cannot read after it writes. */
async function planUnwind(tx: Transaction, me: Me, offsetIds: string[]) {
  const gid = me.group.id
  const offsets = await Promise.all(offsetIds.map((id) => tx.get(doc(offsetCol(gid), id))))
  const back = new Map<string, { amount: number; offsetIds: string[] }>()
  for (const o of offsets) {
    if (!o.exists()) continue
    for (const [entryId, cut] of Object.entries((o.data() as Offset).cuts)) {
      const sum = back.get(entryId) ?? { amount: 0, offsetIds: [] }
      back.set(entryId, { amount: sum.amount + cut, offsetIds: [...sum.offsetIds, o.id] })
    }
  }
  const touched = await Promise.all([...back.keys()].map((id) => tx.get(doc(sharedCol(gid), id))))
  return (skipId?: string) => {
    let stillPaid = 0
    for (const o of offsets) if (o.exists()) tx.delete(o.ref)
    for (const snap of touched) {
      if (!snap.exists() || snap.id === skipId) continue
      const { amount, offsetIds: ids } = back.get(snap.id)!
      const e = toShared(snap.id, snap.data())
      const cut = e.cut - amount
      stillPaid += e.paid
      tx.update(snap.ref, { cut, offsetIds: arrayRemove(...ids), open: isOpen({ ...e, cut }) })
    }
    return stillPaid
  }
}

const sameDebt = (a: SharedEntry, b: Entry) => b.kind === 'shared' && a.owe === b.owe && a.payer === b.payer

export class EntryGone extends Error {}

type Writer = Transaction | WriteBatch

/**
 * Online, works from the entry as the server has it, because the partner may have offset or paid it since
 * this screen loaded. Offline, writes blind; firestore.rules refuses the write if it would orphan an offset.
 */
async function changeShared(
  me: Me,
  seen: SharedEntry,
  write: (to: Writer, current: SharedEntry) => void,
  keepsOffsets: (current: SharedEntry) => boolean = () => false,
): Promise<void> {
  if (!navigator.onLine) {
    const batch = writeBatch(db)
    write(batch, seen)
    return batch.commit()
  }
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(refOf(me, seen))
    if (!snap.exists()) throw new EntryGone()
    const current = toShared(snap.id, snap.data())
    const unwind = keepsOffsets(current) ? null : await planUnwind(tx, me, current.offsetIds)
    unwind?.(current.id)
    write(tx, current)
  })
}

/** A changed debt drops its old payments and offsets. */
export async function editEntry(me: Me, prev: Entry, next: Entry): Promise<void> {
  const put = (to: Writer, e: Entry) => {
    if (prev.kind !== next.kind) to.delete(refOf(me, prev))
    if (to instanceof WriteBatch) to.set(refOf(me, e), toDoc(e))
    else to.set(refOf(me, e), toDoc(e))
  }
  if (prev.kind === 'own') {
    const batch = writeBatch(db)
    put(batch, next)
    return batch.commit()
  }
  await changeShared(
    me,
    prev,
    (to, current) => {
      if (next.kind === 'own') return put(to, next)
      const { cut, paid, offsetIds } = sameDebt(current, next) ? current : { cut: 0, paid: 0, offsetIds: [] }
      put(to, { ...next, cut, paid, offsetIds })
    },
    (current) => sameDebt(current, next),
  )
}

export async function removeEntry(me: Me, e: Entry): Promise<void> {
  if (e.kind === 'own') return deleteDoc(refOf(me, e))
  await changeShared(me, e, (to) => {
    to.delete(refOf(me, e))
  })
}

const MAX_BATCH = 400

/** `paid` is the exact amount to store, so undo can put back what was there. */
export async function setPaid(me: Me, changes: { entry: SharedEntry; paid: number }[]): Promise<void> {
  for (let i = 0; i < changes.length; i += MAX_BATCH) {
    const batch = writeBatch(db)
    for (const { entry, paid } of changes.slice(i, i + MAX_BATCH))
      batch.update(refOf(me, entry), { paid, open: isOpen({ ...entry, paid }) })
    await batch.commit()
  }
}
export const fullyPaid = (entry: SharedEntry) => ({ entry, paid: entry.paid + remaining(entry) })

export class NothingToOffset extends Error {}

export async function addOffset(me: Me, chosen: SharedEntry[], today: Day): Promise<Offset> {
  const ref = doc(offsetCol(me.group.id))
  return runTransaction(db, async (tx) => {
    const snaps = await Promise.all(chosen.map((e) => tx.get(refOf(me, e))))
    const fresh = snaps.filter((s) => s.exists()).map((s) => toShared(s.id, s.data()!))
    const plan = planOffset(me.uid, fresh)
    if (!plan.amount) throw new NothingToOffset()
    const used = fresh.filter((e) => plan.cuts[e.id])
    const offset = {
      date: today,
      createdAt: Date.now(),
      amount: plan.amount,
      cuts: plan.cuts,
      labels: used.map((e) => e.note || e.cat),
    }
    tx.set(ref, offset)
    for (const e of used) {
      const cut = e.cut + plan.cuts[e.id]
      tx.update(refOf(me, e), { cut, offsetIds: arrayUnion(ref.id), open: isOpen({ ...e, cut }) })
    }
    return { ...offset, id: ref.id }
  })
}

/** Returns what stays marked as paid on the reopened bills, because cancelling an offset does not undo payments. */
export async function cancelOffset(me: Me, offsetId: string): Promise<Satang> {
  return runTransaction(db, async (tx) => (await planUnwind(tx, me, [offsetId]))())
}
