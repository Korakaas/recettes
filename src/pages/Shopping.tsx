import { useState, type FormEvent } from 'react'
import { AisleDot } from '../components/AisleDot'
import { IconAddCircle, IconMore, IconSearch } from '../components/Icons'
import { splitShopping } from '../shopping'
import { useStore } from '../store'
import { useUi } from '../ui'

/** La liste de courses : une barre d'ajout, les articles rangés par rayon, les cochés à part. */
export function Shopping() {
  const { shopping, shoppingStatus, addShoppingItem, setShoppingChecked, clearCheckedShopping } = useStore()
  const ui = useUi()
  const [text, setText] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)

  const failed = () => ui.toast('Enregistrement impossible. Réessaie.')
  const { todo, done } = splitShopping(shopping)

  const setRow = (ids: string[], checked: boolean) =>
    void Promise.all(ids.map((id) => setShoppingChecked(id, checked))).catch(failed)

  function add(e: FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    addShoppingItem(text).catch(failed)
    setText('')
  }

  return (
    <div className="page">
      {shoppingStatus === 'denied' ? (
        <p className="banner">
          La liste n’est pas encore autorisée dans Firebase : ajoute la règle « shopping » (voir le README), puis rouvre
          l’appli.
        </p>
      ) : shoppingStatus === 'error' ? (
        <p className="banner">Impossible de lire la liste pour le moment.</p>
      ) : null}

      <form className="shop-bar" onSubmit={add}>
        <IconSearch />
        <input
          type="text"
          className="input"
          value={text}
          placeholder="p. ex. 3 L de lait"
          aria-label="Article à ajouter"
          enterKeyHint="done"
          autoComplete="off"
          onChange={(e) => setText(e.target.value)}
        />
      </form>

      {todo.length === 0 && done.length === 0 ? (
        <div className="empty">
          <p>La liste est vide. Choisis des plats pour la semaine, ou ajoute un article.</p>
        </div>
      ) : null}
      {todo.length === 0 && done.length > 0 ? <p className="muted">Rien à acheter pour l’instant.</p> : null}

      {todo.length > 0 ? (
        <ul className="shop-list" aria-label="À acheter">
          {todo.map((r) => (
            <li key={r.key} className="shop-row">
              <button
                type="button"
                className="shop-dot-btn"
                aria-label={`Rayon de ${r.text}`}
                onClick={() => ui.open({ t: 'shopitem', ids: r.ids, text: r.text })}
              >
                <AisleDot aisle={r.aisle} />
              </button>
              <span className="shop-text">{r.text}</span>
              <label className="shop-check">
                <input
                  type="checkbox"
                  checked={false}
                  aria-label={r.text}
                  onChange={() => setRow(r.ids, true)}
                />
              </label>
            </li>
          ))}
        </ul>
      ) : null}

      {done.length > 0 ? (
        <section aria-label="Coché récemment">
          <div className="shop-done-head">
            <h2>coché récemment</h2>
            <button
              type="button"
              className="icon-btn"
              aria-label="Menu des articles cochés"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
            >
              <IconMore />
            </button>
            {menuOpen ? (
              <>
                <button
                  type="button"
                  className="shop-menu-backdrop"
                  tabIndex={-1}
                  aria-label="Fermer le menu"
                  onClick={() => setMenuOpen(false)}
                />
                <div className="shop-menu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    className="btn ghost"
                    onClick={() => {
                      setMenuOpen(false)
                      void clearCheckedShopping().catch(failed)
                    }}
                  >
                    Vider ce qui est coché ({done.reduce((n, r) => n + r.ids.length, 0)})
                  </button>
                </div>
              </>
            ) : null}
          </div>
          <ul className="shop-list">
            {done.map((r) => (
              <li key={r.key} className="shop-row done">
                <AisleDot aisle={r.aisle} muted />
                <span className="shop-text">{r.text}</span>
                <button
                  type="button"
                  className="shop-add-back"
                  aria-label={`Remettre ${r.text} dans la liste`}
                  onClick={() => setRow(r.ids, false)}
                >
                  <IconAddCircle />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
