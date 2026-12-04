import { useStore } from '../store'
import type { Recipe } from '../types'
import { useUi } from '../ui'
import { todayStr } from '../util'
import { IconClose } from './Icons'

/** Les plats choisis pour la semaine : le rond marque comme fait, la croix retire sans rien noter. */
export function WeekList() {
  const { recipes, patch, patchMany, logMade } = useStore()
  const ui = useUi()
  const chosen = recipes.filter((r) => r.weekAt > 0).sort((a, b) => a.weekAt - b.weekAt)
  if (!chosen.length) return null

  const failed = () => ui.toast('Enregistrement impossible. Réessaie.')

  // Les écritures ne sont pas attendues : hors ligne, elles ne sont confirmées qu'au retour du réseau.
  function done(r: Recipe) {
    const before = { journal: r.journal, rating: r.rating, toTry: r.toTry, weekAt: r.weekAt }
    logMade(r.id, { date: todayStr() }).catch(failed)
    ui.toast(`${r.name} : ajoutée au journal.`, {
      label: 'Annuler',
      run: () => void patch(r.id, before).catch(failed),
    })
  }

  function clear() {
    const before = chosen.map((r) => ({ id: r.id, patch: { weekAt: r.weekAt } }))
    patchMany(chosen.map((r) => ({ id: r.id, patch: { weekAt: 0 } }))).catch(failed)
    ui.toast('Liste de la semaine vidée.', { label: 'Annuler', run: () => void patchMany(before).catch(failed) })
  }

  return (
    <section className="week" aria-labelledby="week-title">
      <div className="block-head">
        <h2 id="week-title" className="block-title">
          Cette semaine ({chosen.length})
        </h2>
        <button type="button" className="btn ghost small" onClick={clear}>
          Tout vider
        </button>
      </div>
      <ul className="week-list">
        {chosen.map((r) => (
          <li key={r.id}>
            <button type="button" className="week-check" aria-label={`Marquer ${r.name} comme faite`} onClick={() => done(r)} />
            <button type="button" className="week-name" onClick={() => ui.open({ t: 'detail', id: r.id })}>
              {r.name}
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label={`Retirer ${r.name} de la semaine`}
              onClick={() => void patch(r.id, { weekAt: 0 }).catch(failed)}
            >
              <IconClose />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
