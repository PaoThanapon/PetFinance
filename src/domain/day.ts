import type { Day } from './bill'

export const toDay = (d: Date): Day =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function addDays(day: Day, n: number): Day {
  const d = new Date(`${day}T12:00`)
  d.setDate(d.getDate() + n)
  return toDay(d)
}

export function monthStart(day: Day, monthsBack = 0): Day {
  const [y, m] = day.split('-').map(Number)
  return toDay(new Date(y, m - 1 - monthsBack, 1))
}

export const monthLabel = (day: Day): string =>
  new Date(`${day}T12:00`).toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })

export function dayLabel(day: Day, today: Day): string {
  if (day === today) return 'วันนี้'
  if (day === addDays(today, -1)) return 'เมื่อวาน'
  return new Date(`${day}T12:00`).toLocaleDateString('th-TH', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(day.slice(0, 4) !== today.slice(0, 4) && { year: '2-digit' }),
  })
}
