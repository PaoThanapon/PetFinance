import {
  Timestamp,
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  runTransaction,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import type { SharedEntry, Uid } from '../domain/bill'
import type { Pet, PetKind } from '../domain/pet'
import { db } from './firebase'
import type { Group, Invite, Me, User } from './model'

const userRef = (uid: Uid) => doc(db, 'users', uid)
const groupRef = (gid: string) => doc(db, 'groups', gid)
const inviteRef = (code: string) => doc(db, 'invites', code)

const newPet = (name: string): Pet => ({ name, kind: 'cat', xp: 0, streak: 0, lastDay: null })
const soloGroup = (uid: Uid, name: string, pet: Pet): Omit<Group, 'id'> => ({
  memberIds: [uid],
  members: { [uid]: { name, lastDay: null } },
  pet,
  closed: false,
  invite: null,
})

type Fail = (e: Error) => void

/** `null` means the server confirmed this person has not signed up. */
export const watchUser = (uid: Uid, next: (u: User | null) => void, fail: Fail) =>
  onSnapshot(
    userRef(uid),
    { includeMetadataChanges: true },
    (s) => {
      if (s.exists()) next(s.data() as User)
      else if (!s.metadata.fromCache) next(null)
    },
    fail,
  )

export const watchGroup = (gid: string, next: (g: Group) => void, fail: Fail) =>
  onSnapshot(
    groupRef(gid),
    (s) => {
      if (s.exists()) next({ ...(s.data() as Omit<Group, 'id'>), id: gid })
    },
    fail,
  )

export async function signUp(uid: Uid, name: string, petName: string): Promise<void> {
  const group = doc(collection(db, 'groups'))
  await runTransaction(db, async (tx) => {
    if ((await tx.get(userRef(uid))).exists()) return
    tx.set(group, soloGroup(uid, name, newPet(petName)))
    tx.set(userRef(uid), { name, groupId: group.id })
  })
}

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const CODE_LENGTH = 8
const INVITE_DAYS = 7

function randomCode(): string {
  let code = ''
  while (code.length < CODE_LENGTH) {
    const n = crypto.getRandomValues(new Uint8Array(1))[0]
    if (n < 256 - (256 % ALPHABET.length)) code += ALPHABET[n % ALPHABET.length]
  }
  return code
}

export const normalizeCode = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '')
export const isCode = (code: string) => code.length === CODE_LENGTH

export async function createInvite({ user, group }: Me): Promise<Invite> {
  const code = randomCode()
  const expiresAt = new Date(Date.now() + INVITE_DAYS * 86_400_000)
  const data = { groupId: group.id, from: user.name, petName: group.pet.name }
  const batch = writeBatch(db)
  if (group.invite) batch.delete(inviteRef(group.invite.code))
  await batch
    .set(inviteRef(code), { ...data, expiresAt: Timestamp.fromDate(expiresAt) })
    .update(groupRef(group.id), { invite: { code, expiresAt: expiresAt.getTime() } })
    .commit()
  return { ...data, code, expiresAt }
}

export const cancelInvite = ({ group }: Me) =>
  writeBatch(db).delete(inviteRef(group.invite!.code)).update(groupRef(group.id), { invite: null }).commit()

export const liveInvite = ({ invite }: Group) => (invite && invite.expiresAt > Date.now() ? invite : null)

export async function readInvite(code: string): Promise<Invite | null> {
  const s = await getDoc(inviteRef(code))
  if (!s.exists()) return null
  const d = s.data()
  const invite = { ...d, code, expiresAt: (d.expiresAt as Timestamp).toDate() } as Invite
  return invite.expiresAt > new Date() ? invite : null
}

export class AlreadyPaired extends Error {}

export async function acceptInvite(uid: Uid, name: string, invite: Invite): Promise<void> {
  await runTransaction(db, async (tx) => {
    const user = (await tx.get(userRef(uid))).data() as User | undefined
    if (user?.groupId === invite.groupId) return
    if (user) {
      const current = (await tx.get(groupRef(user.groupId))).data() as Group
      if (current.memberIds.length > 1 && !current.closed) throw new AlreadyPaired()
      if (current.invite && !current.closed) {
        tx.delete(inviteRef(current.invite.code))
        tx.update(groupRef(user.groupId), { invite: null })
      }
    }
    tx.update(groupRef(invite.groupId), {
      memberIds: arrayUnion(uid),
      [`members.${uid}`]: { name, lastDay: null },
      joinCode: invite.code,
      invite: null,
    })
    tx.set(userRef(uid), {
      name,
      groupId: invite.groupId,
      pastGroupIds: user?.pastGroupIds ?? [],
      ...(user && { soloGroupId: user.groupId }),
    })
    tx.delete(inviteRef(invite.code))
  })
}

export const closeGroup = ({ uid, group }: Me) =>
  updateDoc(groupRef(group.id), { closed: true, closedBy: uid })

/** Runs for both people once a group closes. Each returns to the cat they had before, or keeps a copy of this one. */
export async function moveOut(uid: Uid, closed: Group): Promise<void> {
  const fresh = doc(collection(db, 'groups'))
  await runTransaction(db, async (tx) => {
    const user = (await tx.get(userRef(uid))).data() as User
    if (user.groupId !== closed.id) return
    const back = user.soloGroupId
    if (!back) tx.set(fresh, soloGroup(uid, user.name, closed.pet))
    tx.update(userRef(uid), {
      groupId: back ?? fresh.id,
      pastGroupIds: arrayUnion(closed.id),
      soloGroupId: deleteField(),
    })
  })
}

export async function readPastGroup(gid: string): Promise<{ group: Group; entries: SharedEntry[] }> {
  const [g, e] = await Promise.all([getDoc(groupRef(gid)), getDocs(collection(db, 'groups', gid, 'entries'))])
  return {
    group: { ...(g.data() as Group), id: gid },
    entries: e.docs.map((d) => ({
      ...(d.data() as Omit<SharedEntry, 'id' | 'kind'>),
      id: d.id,
      kind: 'shared',
    })),
  }
}

export async function rename({ uid, group }: Me, name: string): Promise<void> {
  await writeBatch(db)
    .update(userRef(uid), { name })
    .update(groupRef(group.id), { [`members.${uid}.name`]: name })
    .commit()
}

export const changePet = ({ group }: Me, change: { name: string } | { kind: PetKind }) =>
  updateDoc(groupRef(group.id), Object.fromEntries(Object.entries(change).map(([k, v]) => [`pet.${k}`, v])))
