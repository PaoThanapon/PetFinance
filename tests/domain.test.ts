import { describe, expect, it } from 'vitest'
import { type SharedEntry, canEdit, netFor, owedBy, parseBaht, planOffset, shareOf } from '../src/domain/bill'
import { addDays, monthStart } from '../src/domain/day'
import { type Pet, levelOf, moodOf, streakAfterMeal } from '../src/domain/pet'

const shared = (over: Partial<SharedEntry>): SharedEntry => ({
  id: 'x',
  kind: 'shared',
  date: '2026-12-30',
  cat: 'food',
  note: '',
  amt: 10000,
  createdAt: 1,
  payer: 'ton',
  by: 'ton',
  split: { type: 'full' },
  owe: 10000,
  cut: 0,
  paid: 0,
  offsetIds: [],
  ...over,
})

describe('splitting a bill', () => {
  it('spreads VAT and service in proportion to what each person ate', () => {
    const items = [
      { name: 'สเต๊ก', amt: 60000, for: 'ton' },
      { name: 'สลัด', amt: 20000, for: 'fon' },
      { name: 'พิซซ่า', amt: 20000, for: 'both' as const },
    ]
    expect(owedBy('fon', 117700, { type: 'items', items })).toBe(35310)
    expect(owedBy('ton', 117700, { type: 'items', items })).toBe(82390)
  })
  it('leaves nothing owed when the payer treats, and counts it all as their spending', () => {
    expect(owedBy('fon', 30000, { type: 'treat' })).toBe(0)
    const e = shared({ amt: 30000, owe: 0, split: { type: 'treat' } })
    expect([shareOf('ton', e), shareOf('fon', e), netFor('ton', [e])]).toEqual([30000, 0, 0])
  })
  it('counts only my part of a shared bill as my spending', () => {
    const e = shared({ amt: 30000, owe: 10000 })
    expect(shareOf('ton', e)).toBe(20000)
    expect(shareOf('fon', e)).toBe(10000)
  })
})

describe('changing an entry', () => {
  it('is for whoever recorded it, not whoever paid', () => {
    const e = shared({ payer: 'ton', by: 'fon' })
    expect(canEdit('fon', e)).toBe(true)
    expect(canEdit('ton', e)).toBe(false)
  })
})

describe('reading an amount', () => {
  it.each([
    ['1,177', 117700],
    ['125.25', 12525],
    ['฿ 50', 5000],
    ['.5', 50],
  ])('%s', (t, v) => expect(parseBaht(t)).toBe(v))
  it.each(['', 'abc', '1.234', '-5', '99999999999'])('refuses %j', (t) => expect(parseBaht(t)).toBeNull())
})

describe('offsetting', () => {
  const shabu = shared({ id: 'shabu', owe: 42574 })
  const parking = shared({ id: 'park', payer: 'fon', owe: 6000 })
  it('cuts both sides by the same amount and leaves the rest owed', () => {
    expect(planOffset('ton', [shabu, parking])).toEqual({
      amount: 6000,
      cuts: { shabu: 6000, park: 6000 },
      left: 36574,
    })
  })
  it('settles older entries first', () => {
    const older = shared({ id: 'older', date: '2026-12-01', owe: 5000 })
    expect(planOffset('fon', [shabu, older, parking]).cuts).toEqual({ older: 5000, shabu: 1000, park: 6000 })
  })
  it('does nothing with one side only', () => expect(planOffset('ton', [shabu]).amount).toBe(0))
  it('keeps the net the same', () => {
    const after = [
      { ...shabu, cut: 6000 },
      { ...parking, cut: 6000 },
    ]
    expect(netFor('ton', after)).toBe(netFor('ton', [shabu, parking]))
    expect(netFor('fon', after)).toBe(-36574)
  })
})

describe('dates', () => {
  it('crosses years', () => {
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
    expect(monthStart('2027-01-15', 1)).toBe('2026-12-01')
  })
})

describe('the pet', () => {
  const pet: Pet = { name: 'โมจิ', kind: 'cat', xp: 190, streak: 4, lastDay: '2026-12-30' }
  it('extends the streak once a day and restarts it after a gap', () => {
    expect(streakAfterMeal(pet, '2026-12-31')).toBe(5)
    expect(streakAfterMeal(pet, '2026-12-30')).toBe(4)
    expect(streakAfterMeal(pet, '2027-01-01')).toBe(1)
  })
  it('gets hungry, then sleepy', () => {
    expect(moodOf(pet, '2026-12-30')).toBe('happy')
    expect(moodOf(pet, '2027-01-01')).toBe('hungry')
    expect(moodOf(pet, '2027-01-02')).toBe('sleepy')
    expect(moodOf({ ...pet, lastDay: null }, '2026-12-31')).toBe('hungry')
  })
  it('levels up every 100 xp', () => {
    expect(levelOf(190)).toBe(2)
    expect(levelOf(200)).toBe(3)
  })
})
