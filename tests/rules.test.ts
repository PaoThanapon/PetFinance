import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import {
  Timestamp,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

const env = await initializeTestEnvironment({
  projectId: 'demo-rules',
  firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: 'localhost', port: 8080 },
})
const as = (uid: string) => env.authenticatedContext(uid).firestore()
const pet = { name: 'โมจิ', kind: 'cat', xp: 0, streak: 0, lastDay: null }
const member = (name: string) => ({ name, lastDay: null })
const pair = {
  memberIds: ['ton', 'fon'],
  members: { ton: member('ต้น'), fon: member('ฝน') },
  pet,
  closed: false,
  invite: null,
}
const solo = {
  memberIds: ['ton'],
  members: { ton: member('ต้น') },
  pet,
  closed: false,
  invite: { code: 'ABCDEFGH', expiresAt: 1 },
}
const own = { date: '2026-12-31', cat: 'food', note: 'ลับ', amt: 5000, createdAt: 1 }
const shared = {
  ...own,
  payer: 'ton',
  by: 'ton',
  split: { type: 'half' },
  owe: 2500,
  cut: 0,
  paid: 0,
  offsetIds: [],
  open: true,
}
const invite = (ms = 86_400_000) => ({
  groupId: 'solo',
  from: 'ต้น',
  petName: 'โมจิ',
  expiresAt: Timestamp.fromMillis(Date.now() + ms),
})
const seed = (docs: Record<string, object>) =>
  env.withSecurityRulesDisabled(async (c) => {
    for (const [path, data] of Object.entries(docs)) await setDoc(doc(c.firestore(), path), data)
  })
const join = (uid: string, code = 'ABCDEFGH') =>
  updateDoc(doc(as(uid), 'groups/solo'), {
    memberIds: arrayUnion(uid),
    [`members.${uid}`]: member('ฝน'),
    joinCode: code,
    invite: null,
  })

beforeAll(() => env.clearFirestore())
beforeEach(async () => {
  await env.clearFirestore()
  await seed({
    'groups/pair': pair,
    'groups/solo': solo,
    'users/ton': { name: 'ต้น', groupId: 'pair' },
    'users/ton/entries/a': own,
    'groups/pair/entries/s': shared,
  })
})
afterAll(() => env.cleanup())

describe('own entries', () => {
  it('are readable by their owner only', async () => {
    await assertSucceeds(getDocs(collection(as('ton'), 'users/ton/entries')))
    await assertFails(getDocs(collection(as('fon'), 'users/ton/entries')))
    await assertFails(getDoc(doc(as('fon'), 'users/ton/entries/a')))
    await assertFails(getDoc(doc(as('fon'), 'users/ton')))
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'users/ton/entries/a')))
  })
  it('may carry a memo of up to 300 characters', async () => {
    const ref = doc(as('ton'), 'users/ton/entries/b')
    await assertSucceeds(setDoc(ref, { ...own, memo: 'ก'.repeat(300) }))
    await assertFails(setDoc(ref, { ...own, memo: 'ก'.repeat(301) }))
    await assertFails(setDoc(ref, { ...own, memo: 1 }))
  })
  it('refuse a bad amount', async () => {
    await assertSucceeds(setDoc(doc(as('ton'), 'users/ton/entries/b'), own))
    await assertFails(setDoc(doc(as('ton'), 'users/ton/entries/b'), { ...own, amt: -1 }))
    await assertFails(setDoc(doc(as('ton'), 'users/ton/entries/b'), { ...own, amt: 1.5 }))
  })
})

describe('shared entries', () => {
  it('belong to the two members only', async () => {
    await assertSucceeds(getDocs(collection(as('fon'), 'groups/pair/entries')))
    await assertFails(getDocs(collection(as('eve'), 'groups/pair/entries')))
    await assertFails(setDoc(doc(as('eve'), 'groups/pair/entries/x'), shared))
  })
  it('cannot be settled beyond the debt or lie about being open', async () => {
    const ref = doc(as('fon'), 'groups/pair/entries/s')
    await assertSucceeds(updateDoc(ref, { paid: 2500, open: false }))
    await assertFails(updateDoc(ref, { cut: 100, open: false }))
    await assertFails(updateDoc(ref, { paid: 0, open: false }))
  })
  it('can be changed or deleted only by whoever recorded them', async () => {
    const partner = doc(as('fon'), 'groups/pair/entries/s')
    for (const change of [
      { note: 'x' },
      { memo: 'x' },
      { amt: 6000 },
      { owe: 100 },
      { payer: 'fon' },
      { split: { type: 'full' } },
      { by: 'fon' },
      { note: 'x', paid: 100 },
    ])
      await assertFails(updateDoc(partner, change))
    await assertFails(deleteDoc(partner))
    const recorder = doc(as('ton'), 'groups/pair/entries/s')
    await assertFails(updateDoc(recorder, { by: 'fon' }))
    await assertSucceeds(updateDoc(recorder, { note: 'x', amt: 6000, owe: 3000 }))
    await assertSucceeds(deleteDoc(recorder))
  })
  it('may carry a memo of up to 300 characters', async () => {
    const ref = doc(as('ton'), 'groups/pair/entries/s')
    await assertSucceeds(updateDoc(ref, { memo: 'ก'.repeat(300) }))
    await assertSucceeds(updateDoc(doc(as('fon'), 'groups/pair/entries/s'), { paid: 100 }))
    await assertFails(updateDoc(ref, { memo: 'ก'.repeat(301) }))
  })
  it('owe nothing when the payer treats', async () => {
    const ref = doc(as('ton'), 'groups/pair/entries/x')
    const treat = { ...shared, split: { type: 'treat' } }
    await assertSucceeds(setDoc(ref, { ...treat, owe: 0, open: false }))
    await assertFails(setDoc(ref, treat))
  })
  it('cannot be recorded in the other person’s name', async () => {
    await assertFails(setDoc(doc(as('fon'), 'groups/pair/entries/x'), shared))
    await assertSucceeds(setDoc(doc(as('fon'), 'groups/pair/entries/x'), { ...shared, by: 'fon' }))
  })
  it('can be paid and unpaid by the partner', async () => {
    const ref = doc(as('fon'), 'groups/pair/entries/s')
    await assertSucceeds(updateDoc(ref, { paid: 2500, open: false }))
    await assertSucceeds(updateDoc(ref, { paid: 0, open: true }))
  })
  it('need a partner', () => assertFails(setDoc(doc(as('ton'), 'groups/solo/entries/x'), shared)))
  it('become read-only when the group closes', async () => {
    await assertSucceeds(updateDoc(doc(as('fon'), 'groups/pair'), { closed: true, closedBy: 'fon' }))
    await assertSucceeds(getDoc(doc(as('ton'), 'groups/pair/entries/s')))
    await assertFails(deleteDoc(doc(as('ton'), 'groups/pair/entries/s')))
    await assertFails(updateDoc(doc(as('ton'), 'groups/pair'), { closed: false }))
  })
})

describe('offsets', () => {
  const offset = { date: '2026-12-31', createdAt: 1, amount: 100, cuts: { s: 100 }, labels: ['a'] }
  it('must be complete', async () => {
    await assertSucceeds(setDoc(doc(as('fon'), 'groups/pair/offsets/o'), offset))
    const broken: Partial<typeof offset> = { ...offset }
    delete broken.labels
    await assertFails(setDoc(doc(as('fon'), 'groups/pair/offsets/p'), broken))
  })
  it('can be made and cancelled by someone who did not record the bill', async () => {
    const db = as('fon')
    const entry = doc(db, 'groups/pair/entries/s')
    const made = doc(db, 'groups/pair/offsets/o')
    await assertSucceeds(
      writeBatch(db).set(made, offset).update(entry, { cut: 100, offsetIds: arrayUnion('o') }).commit(),
    )
    await assertSucceeds(
      writeBatch(db).delete(made).update(entry, { cut: 0, offsetIds: arrayRemove('o') }).commit(),
    )
  })
  it('cannot lose one side while the other stays cut', async () => {
    await seed({
      'groups/pair/offsets/o': offset,
      'groups/pair/entries/s': { ...shared, cut: 100, offsetIds: ['o'] },
    })
    const db = as('ton')
    const entry = doc(db, 'groups/pair/entries/s')
    await assertFails(deleteDoc(entry))
    await assertFails(setDoc(entry, shared))
    await assertSucceeds(writeBatch(db).delete(entry).delete(doc(db, 'groups/pair/offsets/o')).commit())
  })
})

describe('inviting', () => {
  it('refuses a code the group no longer offers', async () => {
    await seed({ 'invites/ABCDEFGH': invite(), 'groups/solo': { ...solo, invite: null } })
    await assertFails(join('fon'))
  })
  it('lets one invited person join', async () => {
    await assertSucceeds(setDoc(doc(as('ton'), 'invites/ABCDEFGH'), invite()))
    await assertSucceeds(join('fon'))
    await assertFails(join('eve'))
  })
  it('refuses a missing, expired, foreign or cancelled invite', async () => {
    await assertFails(join('fon'))
    await seed({ 'invites/ABCDEFGH': invite(-1000), 'invites/HGFEDCBA': { ...invite(), groupId: 'pair' } })
    await assertFails(join('fon'))
    await assertFails(join('fon', 'HGFEDCBA'))
    await seed({ 'invites/ABCDEFGH': invite() })
    await assertSucceeds(deleteDoc(doc(as('ton'), 'invites/ABCDEFGH')))
    await assertFails(join('fon'))
  })
  it('cannot be made or listed by an outsider', async () => {
    await assertFails(setDoc(doc(as('eve'), 'invites/ABCDEFGH'), invite()))
    await assertFails(getDocs(collection(as('eve'), 'invites')))
  })
  it('does not let a joiner touch the pet or the other member', async () => {
    await seed({ 'invites/ABCDEFGH': invite() })
    await assertFails(
      updateDoc(doc(as('fon'), 'groups/solo'), {
        memberIds: arrayUnion('fon'),
        'members.fon': member('ฝน'),
        'members.ton.name': 'x',
        joinCode: 'ABCDEFGH',
        invite: null,
      }),
    )
  })
})

describe('accounts', () => {
  it('start with their own group and cannot point at someone else’s', async () => {
    const db = as('eve')
    const batch = writeBatch(db)
    batch.set(doc(db, 'groups/new'), {
      memberIds: ['eve'],
      members: { eve: member('อีฟ') },
      pet,
      closed: false,
      invite: null,
    })
    batch.set(doc(db, 'users/eve'), { name: 'อีฟ', groupId: 'new' })
    await assertSucceeds(batch.commit())
    await assertFails(updateDoc(doc(db, 'users/eve'), { groupId: 'pair' }))
    await assertFails(getDoc(doc(db, 'groups/pair')))
  })
  it('cannot add someone to a group without their consent', () =>
    assertFails(
      updateDoc(doc(as('ton'), 'groups/solo'), {
        memberIds: arrayUnion('fon'),
        'members.fon': member('ฝน'),
      }),
    ))
})
