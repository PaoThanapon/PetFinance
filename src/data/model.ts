import type { Day, Satang, Uid } from '../domain/bill'
import type { Pet } from '../domain/pet'

export interface Member {
  name: string
  lastDay: Day | null
}

export interface User {
  name: string
  groupId: string
  /** The cat this person was raising alone before joining someone else's group. */
  soloGroupId?: string
  pastGroupIds?: string[]
}

export interface Group {
  id: string
  memberIds: Uid[]
  members: Record<Uid, Member>
  pet: Pet
  closed: boolean
  closedBy?: Uid
  /** The one code that can still be used to join, with its expiry in epoch milliseconds. */
  invite: { code: string; expiresAt: number } | null
}

export interface Offset {
  id: string
  date: Day
  createdAt: number
  amount: Satang
  cuts: Record<string, Satang>
  labels: string[]
}

export interface Invite {
  code: string
  groupId: string
  from: string
  petName: string
  expiresAt: Date
}

export interface Me {
  uid: Uid
  user: User
  group: Group
}

export const partnerOf = ({ uid, group }: Me): (Member & { uid: Uid }) | null => {
  const id = group.memberIds.find((m) => m !== uid)
  return id ? { uid: id, ...group.members[id] } : null
}
