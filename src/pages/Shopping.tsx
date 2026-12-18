import { useState, type FormEvent } from 'react'
import { AISLES, guessAisle, type AisleId } from '../aisles'
import { IconClose } from '../components/Icons'
import { groupByAisle, mergeShopping } from '../shopping'
import { useStore } from '../store'
import { useUi } from '../ui'

/** La liste de courses : rangée par rayon, remplie par les plats de la semaine ou à la main. */
export function Shopping() {
  const {
    shopping,
    shoppingStatus,
    addShoppingItem,
    setShoppingChecked,
    setShoppingAisle,
    removeShoppingItem,
    clearCheckedShopping,
  } = useStore()
  const ui = useUi()
  const [text, setText] = useState('')
  // Tant que le rayon n'a pas été touché, il suit ce qu'on tape.
  const [picked, setPicked] = useState<AisleId | ''>('')
  const aisle = picked || guessAisle(text)

  const failed = () => ui.toast('Enregistrement impossible. Réessaie.')
  const groups = groupByAisle(shopping).map((g) => ({ aisle: g.aisle, rows: mergeShopping(g.items) }))
  const checkedCount = shopping.filter((i) => i.checked).length

  function add(e: FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    addShoppingItem(text, aisle).catch(failed)
    setText('')
    setPicked('')
  }

  return (
    <div className="page">
      <header className="ideas-head">
        <h1 className="page-title">Courses</h1>
        <p className="muted">Les ingrédients des plats de la semaine arrivent ici tout seuls.</p>
      </header>

      {shoppingStatus === 'denied' ? (
        <p className="banner">
          La liste n’est pas encore autorisée dans Firebase : ajoute la règle « shopping » (voir le README), puis rouvre
          l’appli.
        </p>
      ) : shoppingStatus === 'error' ? (
        <p className="banner">Impossible de lire la liste pour le moment.</p>
      ) : null}

      <form className="shop-add" onSubmit={add}>
        <input
          type="text"
          className="input"
          value={text}
          placeholder="Ajouter un article…"
          aria-label="Article à ajouter"
          onChange={(e) => setText(e.target.value)}
        />
        <select className="shop-aisle" aria-label="Rayon de l’article" value={aisle} onChange={(e) => setPicked(e.target.value as AisleId)}>
          {AISLES.map((a) => (
            <option key={a.id} value={a.id}>
              {a.label}
            </option>
          ))}
        </select>
        <button type="submit" className="btn" disabled={!text.trim()}>
          Ajouter
        </button>
      </form>

      {groups.length === 0 ? (
        <div className="empty">
          <p>La liste est vide. Choisis des plats pour la semaine, ou ajoute un article à la main.</p>
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.aisle.id} className="block" aria-label={g.aisle.label}>
            <h2 className="block-title">{g.aisle.label}</h2>
            <ul className="shop-list">
              {g.rows.map((i) => (
                <li key={i.key} className={`shop-item${i.checked ? ' done' : ''}`}>
                  <label className="shop-main">
                    <input
                      type="checkbox"
                      checked={i.checked}
                      aria-label={i.text}
                      onChange={(e) => void Promise.all(i.ids.map((id) => setShoppingChecked(id, e.target.checked))).catch(failed)}
                    />
                    <span className="shop-text">
                      {i.text}
                      {i.recipeName ? <small>{i.recipeName}</small> : null}
                    </span>
                  </label>
                  <select
                    className="shop-aisle"
                    aria-label={`Rayon de ${i.text}`}
                    value={i.aisle}
                    onChange={(e) => void Promise.all(i.ids.map((id) => setShoppingAisle(id, e.target.value as AisleId))).catch(failed)}
                  >
                    {AISLES.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Supprimer ${i.text}`}
                    onClick={() => void Promise.all(i.ids.map((id) => removeShoppingItem(id))).catch(failed)}
                  >
                    <IconClose />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      {checkedCount > 0 ? (
        <button type="button" className="btn ghost more" onClick={() => void clearCheckedShopping().catch(failed)}>
          Vider ce qui est coché ({checkedCount})
        </button>
      ) : null}
    </div>
  )
}
