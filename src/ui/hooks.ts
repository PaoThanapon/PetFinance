import { onAuthStateChanged, type User as AuthUser } from 'firebase/auth'
import { useEffect, useState } from 'react'
import { watchOffsets, watchOpen, watchOwn, watchShared } from '../data/entries'
import { auth } from '../data/firebase'
import { moveOut, watchGroup, watchUser } from '../data/groups'
import type { Group, Offset, User } from '../data/model'
import { leaveAfterOtherTab } from '../data/session'
import { type Entry, type OwnEntry, type SharedEntry, type Uid, newestFirst } from '../domain/bill'
import { toDay } from '../domain/day'

export function useToday(): string {
  const [today, setToday] = useState(() => toDay(new Date()))
  useEffect(() => {
    const tick = () => setToday(toDay(new Date()))
    const timer = setInterval(tick, 30_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  return today
}

/** `undefined` while loading, `null` when signed out. */
export function useAuthUser(): AuthUser | null | undefined {
  const [user, setUser] = useState<AuthUser | null | undefined>()
  useEffect(() => {
    let wasSignedIn = false
    return onAuthStateChanged(auth, (next) => {
      if (wasSignedIn && !next) {
        setUser(undefined)
        return leaveAfterOtherTab()
      }
      wasSignedIn = next !== null
      setUser(next)
    })
  }, [])
  return user
}

type Fail = (e: unknown) => void

export function useAccount(uid: Uid, fail: Fail) {
  const [user, setUser] = useState<User | null | undefined>()
  const [group, setGroup] = useState<Group>()
  const groupId = user?.groupId
  useEffect(() => watchUser(uid, setUser, fail), [uid])
  useEffect(() => (groupId ? watchGroup(groupId, setGroup, fail) : undefined), [groupId])
  useEffect(() => {
    if (group?.closed && group.id === groupId) moveOut(uid, group).catch(fail)
  }, [uid, group?.closed, group?.id, groupId])
  return { user, group: group && group.id === groupId && !group.closed ? group : undefined }
}

export function useEntries(uid: Uid, groupId: string, from: string, fail: Fail) {
  const [own, setOwn] = useState<OwnEntry[]>([])
  const [shared, setShared] = useState<SharedEntry[]>([])
  const [open, setOpen] = useState<SharedEntry[]>([])
  const [offsets, setOffsets] = useState<Offset[]>([])
  useEffect(() => watchOwn(uid, from, setOwn, fail), [uid, from])
  useEffect(() => watchShared(groupId, from, setShared, fail), [groupId, from])
  useEffect(() => watchOpen(groupId, setOpen, fail), [groupId])
  useEffect(() => watchOffsets(groupId, setOffsets, fail), [groupId])
  const entries: Entry[] = [...own, ...shared].sort(newestFirst)
  return { entries, open: open.toSorted(newestFirst), offsets }
}
