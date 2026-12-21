import type { AisleId } from '../aisles'
import { AISLE_ICONS } from './Icons'

/** La pastille ronde d'un article : la couleur et l'icône de son rayon. */
export function AisleDot({ aisle, muted }: { aisle: AisleId; muted?: boolean }) {
  return (
    <span className={`aisle-dot a-${aisle}${muted ? ' muted' : ''}`} aria-hidden="true">
      {AISLE_ICONS[aisle]}
    </span>
  )
}
