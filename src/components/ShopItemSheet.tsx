import { useEffect, useRef } from 'react'
import { AISLES } from '../aisles'
import { useStore } from '../store'
import { useUi } from '../ui'
import { AisleDot } from './AisleDot'
import { Sheet } from './Sheet'

/** L'écran d'un article : changer son rayon ou le supprimer (tous les articles identiques fusionnés à la fois). */
export function ShopItemSheet({ ids, text }: { ids: string[]; text: string }) {
  const { shopping, setShoppingAisle, removeShoppingItem } = useStore()
  const ui = useUi()
  const lines = shopping.filter((i) => ids.includes(i.id))
  const current = lines[0]?.aisle
  const gone = lines.length === 0
  // `ui.close()` recule dans l'historique : un second appel avant la fermeture sortirait de l'appli.
  const closing = useRef(false)
  const close = () => {
    if (closing.current) return
    closing.current = true
    ui.close()
  }

  // L'autre téléphone a pu supprimer la ligne entre-temps.
  useEffect(() => {
    if (gone) close()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gone])

  const failed = () => ui.toast('Enregistrement impossible. Réessaie.')

  function pick(aisle: (typeof AISLES)[number]['id']) {
    void Promise.all(lines.map((l) => setShoppingAisle(l.id, aisle))).catch(failed)
    close()
  }

  function remove() {
    void Promise.all(lines.map((l) => removeShoppingItem(l.id))).catch(failed)
    close()
  }

  return (
    <Sheet
      title={text}
      footer={
        <button type="button" className="btn ghost danger grow" onClick={remove}>
          Supprimer
        </button>
      }
    >
      <div role="group" aria-label="Rayon">
        {AISLES.map((a) => (
          <button key={a.id} type="button" className="aisle-pick" aria-pressed={a.id === current} onClick={() => pick(a.id)}>
            <AisleDot aisle={a.id} />
            <span>{a.label}</span>
            {a.id === current ? (
              <span className="tick" aria-hidden="true">
                ✓
              </span>
            ) : null}
          </button>
        ))}
      </div>
    </Sheet>
  )
}
