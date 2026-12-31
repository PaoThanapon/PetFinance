import { type ReactNode, memo } from 'react'
import type { PetKind } from '../domain/pet'
import { ROOM, petMarkup } from './art'

const Scenery = memo(() => <g dangerouslySetInnerHTML={{ __html: ROOM }} />)
const PetArt = memo(({ kind, level }: { kind: PetKind; level: number }) => (
  <g dangerouslySetInnerHTML={{ __html: petMarkup(kind, level) }} />
))

export function Room(props: {
  kind: PetKind
  level: number
  pose: string
  say: string
  onPat?: () => void
  children?: ReactNode
}) {
  return (
    <div id="room">
      {props.children && <div id="top">{props.children}</div>}
      <div id="say" role="status">
        {props.say}
      </div>
      <svg viewBox="30 -50 340 360" preserveAspectRatio="xMidYMax meet" aria-label="ห้องของน้อง">
        <Scenery />
        <g
          id="pet"
          className={props.pose}
          role="button"
          tabIndex={0}
          aria-label="ลูบหัวน้อง"
          onClick={props.onPat}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return
            e.preventDefault()
            props.onPat?.()
          }}
        >
          <PetArt kind={props.kind} level={props.level} />
        </g>
      </svg>
    </div>
  )
}
