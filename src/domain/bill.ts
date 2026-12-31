export type Uid = string
export type Satang = number
export type Day = string

export const CATEGORIES = {
  food: 'อาหาร',
  cafe: 'กาแฟ ขนม',
  go: 'เดินทาง',
  bill: 'ค่าบ้าน บิล',
  shop: 'ของใช้',
  fun: 'เที่ยว เล่น',
  med: 'สุขภาพ',
  etc: 'อื่นๆ',
} as const
export type Category = keyof typeof CATEGORIES

export interface BillItem {
  name: string
  amt: Satang
  for: Uid | 'both'
}

export type Split =
  | { type: 'half' }
  | { type: 'full' }
  /** The payer treats, so nobody owes anything. */
  | { type: 'treat' }
  | { type: 'custom'; owe: Satang } | { type: 'items'; items: BillItem[] }

interface Bill {
  id: string
  date: Day
  cat: Category
  note: string
  /** A longer remark. Left out when empty. */
  memo?: string
  amt: Satang
  createdAt: number
}

export interface OwnEntry extends Bill {
  kind: 'own'
}

/** `owe` is what the non-payer owes the payer. `cut` was settled by offsets, `paid` by money. */
export interface SharedEntry extends Bill {
  kind: 'shared'
  payer: Uid
  by: Uid
  split: Split
  owe: Satang
  cut: Satang
  paid: Satang
  offsetIds: string[]
}

export type Entry = OwnEntry | SharedEntry

/** Only whoever recorded a bill may change or delete it. Either person may settle it. firestore.rules enforces the same. */
export const canEdit = (uid: Uid, e: Entry): boolean => e.kind === 'own' || e.by === uid

export const itemsTotal = (items: BillItem[]): Satang => items.reduce((sum, i) => sum + i.amt, 0)

/** The gap between the bill and its items (VAT, service, discount) is spread in proportion to what each ate. */
export function owedBy(debtor: Uid, amt: Satang, split: Split): Satang {
  switch (split.type) {
    case 'treat':
      return 0
    case 'half':
      return Math.round(amt / 2)
    case 'full':
      return amt
    case 'custom':
      return split.owe
    case 'items': {
      const total = itemsTotal(split.items)
      if (!total) return 0
      const share = split.items.reduce(
        (sum, i) => sum + (i.for === debtor ? i.amt : i.for === 'both' ? i.amt / 2 : 0),
        0,
      )
      return Math.round((amt * share) / total)
    }
  }
}

export const remaining = (e: SharedEntry): Satang => e.owe - e.cut - e.paid
export const isOpen = (e: SharedEntry): boolean => remaining(e) > 0
export const totalRemaining = (entries: SharedEntry[]): Satang =>
  entries.reduce((sum, e) => sum + remaining(e), 0)

export const shareOf = (uid: Uid, e: Entry): Satang =>
  e.kind === 'own' ? e.amt : e.payer === uid ? e.amt - e.owe : e.owe

/** Positive when the partner owes `uid`. */
export const netFor = (uid: Uid, entries: SharedEntry[]): Satang =>
  entries.reduce((sum, e) => sum + (e.payer === uid ? remaining(e) : -remaining(e)), 0)

export const newestFirst = (a: Entry, b: Entry): number =>
  a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1

export interface OffsetPlan {
  amount: Satang
  cuts: Record<string, Satang>
  /** Positive when the partner still owes `uid` on the chosen entries. */
  left: Satang
}

/** Cuts the same amount from both sides, oldest entry first. */
export function planOffset(uid: Uid, chosen: SharedEntry[]): OffsetPlan {
  const oldestFirst = chosen.filter(isOpen).sort((a, b) => newestFirst(b, a))
  const mine = oldestFirst.filter((e) => e.payer === uid)
  const theirs = oldestFirst.filter((e) => e.payer !== uid)
  const amount = Math.min(totalRemaining(mine), totalRemaining(theirs))
  const cuts: Record<string, Satang> = {}
  for (const side of [mine, theirs]) {
    let left = amount
    for (const e of side) {
      const cut = Math.min(left, remaining(e))
      if (cut) cuts[e.id] = cut
      left -= cut
    }
  }
  return { amount, cuts, left: totalRemaining(mine) - totalRemaining(theirs) }
}

export function parseBaht(text: string): Satang | null {
  const clean = text.replace(/[,\s฿]/g, '')
  if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(clean)) return null
  const satang = Math.round(Number(clean) * 100)
  return satang <= MAX_AMOUNT ? satang : null
}
export const MAX_AMOUNT: Satang = 10_000_000_00

export const baht = (s: Satang): string =>
  '฿' +
  (s / 100).toLocaleString('th-TH', {
    minimumFractionDigits: s % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  })
