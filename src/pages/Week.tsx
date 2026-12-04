import { useStore } from '../store'
import type { Recipe } from '../types'
import { useUi } from '../ui'
import { todayStr } from '../util'
import { IconClose } from '../components/Icons'

/** L’onglet « Semaine » : le rond marque un plat comme fait, la croix le retire sans rien noter. */
export function Week() {
  const { recipes, loaded, patch, patchMany, logMade } = useStore()
  const ui = useUi()
  const chosen = recipes.filter((r) => r.weekAt > 0).sort((a, b) => a.weekAt - b.weekAt)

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

  const n = chosen.length

  return (
    <section className="page" aria-labelledby="week-title">
      <h1 id="week-title" className="page-title">
        Cette semaine
      </h1>
      {!loaded ? (
        <p className="muted pad">Chargement des recettes…</p>
      ) : !n ? (
        <div className="empty">
          <h2>Aucun plat choisi</h2>
          <p>Touche l’icône calendrier sur une recette (onglets Idées, Recettes ou À tester) pour l’ajouter ici.</p>
        </div>
      ) : (
        <>
          <div className="results-bar">
            <span className="muted">
              {n} plat{n > 1 ? 's' : ''} choisi{n > 1 ? 's' : ''}
            </span>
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
        </>
      )}
    </section>
  )
}
