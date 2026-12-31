import type { Day } from './bill'
import { addDays } from './day'

export const PET_KINDS = { cat: 'แมว', dog: 'หมา', rabbit: 'กระต่าย' } as const
export type PetKind = keyof typeof PET_KINDS

export interface Pet {
  name: string
  kind: PetKind
  xp: number
  streak: number
  lastDay: Day | null
}

export type Mood = 'happy' | 'hungry' | 'sleepy'

export const XP_PER_MEAL = 10
const XP_PER_LEVEL = 100

export const levelOf = (xp: number): number => Math.floor(Math.max(0, xp) / XP_PER_LEVEL) + 1
export const levelProgress = (xp: number): number => Math.max(0, xp) % XP_PER_LEVEL

export function moodOf(pet: Pet, today: Day): Mood {
  if (pet.lastDay === null) return 'hungry'
  if (pet.lastDay >= today) return 'happy'
  return pet.lastDay >= addDays(today, -2) ? 'hungry' : 'sleepy'
}

export const streakAfterMeal = (pet: Pet, today: Day): number =>
  pet.lastDay === today ? pet.streak : pet.lastDay === addDays(today, -1) ? pet.streak + 1 : 1
