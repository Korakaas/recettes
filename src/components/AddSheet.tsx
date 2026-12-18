import { useState, type ReactNode } from 'react'
import {
  AiError,
  importFromImage,
  importFromText,
  importFromUrl,
  photoToBase64,
  type Extracted,
} from '../ai'
import { classifyRecipes } from '../autoclass'
import { KINDS, labelOf } from '../constants'
import { describeSimilar, flagBatch, type Named } from '../duplicates'
import { findExact, planUpdate, type UpdatePlan } from '../merge'
import { useSettings } from '../settings'
import { useStore } from '../store'
import { emptyDraft, normalizeRecipe, type Recipe, type RecipeDraft } from '../types'
import { useUi } from '../ui'
import { norm } from '../util'
import { Field } from './Bits'
import { Sheet } from './Sheet'

type Mode = 'menu' | 'url' | 'text' | 'list' | 'photo' | 'coded'
type Draft = Partial<RecipeDraft> & { name: string }

export interface NameLine {
  name: string
  source: string
}

/**
 * Une ligne par plat ; les puces et numéros en début de ligne sont retirés.
 * « Nom | où trouver la recette » : ce qui suit la barre verticale va dans la fiche (livre, page, classeur, lien…).
 */
export function parseNames(text: string): NameLine[] {
  const seen = new Set<string>()
  const out: NameLine[] = []
  for (const line of text.split('\n')) {
    const clean = line.replace(/^\s*(?:[-–—•*·]+|\d+[.)])\s*/, '')
    const bar = clean.indexOf('|')
    const name = (bar >= 0 ? clean.slice(0, bar) : clean).trim()
    const source = bar >= 0 ? clean.slice(bar + 1).trim() : ''
    if (name && !seen.has(norm(name))) {
      seen.add(norm(name))
      out.push({ name, source })
    }
  }
  return out
}

/** Recettes déjà classées, collées en JSON (tableau d'objets). Aucun appel à l'API. */
export function parseCoded(text: string): Draft[] {
  const cleaned = text.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim()
  let data: unknown
  try {
    data = JSON.parse(cleaned)
  } catch {
    throw new Error('Ce texte n’est pas lisible. Copie le bloc en entier, du « [ » au « ] ».')
  }
  const list = Array.isArray(data) ? data : (data as { recipes?: unknown })?.recipes
  if (!Array.isArray(list)) throw new Error('Je ne trouve pas de liste de recettes dans ce texte.')
  const seen = new Set<string>()
  const out: Draft[] = []
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue
    const r = normalizeRecipe('', raw as Record<string, unknown>)
    const { id: _id, createdAt: _c, updatedAt: _u, ...draft } = r
    void _id
    void _c
    void _u
    if (!draft.name || draft.name === 'Sans nom' || seen.has(norm(draft.name))) continue
    seen.add(norm(draft.name))
    out.push(draft)
  }
  if (!out.length) throw new Error('Aucune recette trouvée dans ce texte.')
  return out
}

export function AddSheet() {
  const store = useStore()
  const { settings } = useSettings()
  const ui = useUi()
  const [mode, setMode] = useState<Mode>('menu')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [url, setUrl] = useState('')
  const [text, setText] = useState('')
  const [listText, setListText] = useState('')
  const [codedText, setCodedText] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [toTry, setToTry] = useState(false)
  const [classify, setClassify] = useState(true)
  /** `similar[i]` : ce qui ressemble à la ligne i. Calculé à l'ouverture, pour ne pas bouger pendant l'ajout. */
  const [preview, setPreview] = useState<{
    drafts: Draft[]
    similar: Named[][]
    fromList: boolean
    /** Import « déjà classées » : recettes du carnet que le lot complète (même nom). */
    updates: UpdatePlan[]
    /** Recettes du lot qui existent déjà et n'apportent rien. */
    unchanged: number
  } | null>(null)
  const [picked, setPicked] = useState<Record<number, boolean>>({})
  const [pickedUp, setPickedUp] = useState<Record<number, boolean>>({})

  const hasKey = !!settings.apiKey

  function go(m: Mode) {
    setMode(m)
    setError('')
    setPreview(null)
    setToTry(m === 'url')
  }

  /** Liste à cocher avant l'ajout. Les recettes qui ressemblent à une autre sont décochées. */
  function showPreview(drafts: Draft[], fromList = false, updates: UpdatePlan[] = [], unchanged = 0) {
    const similar = flagBatch(drafts, store.recipes)
    setPreview({ drafts, similar, fromList, updates, unchanged })
    setPicked(Object.fromEntries(drafts.map((_, i) => [i, !similar[i].length])))
    setPickedUp(Object.fromEntries(updates.map((_, i) => [i, true])))
  }

  /** Une seule recette lue : on l'ouvre dans le formulaire pour la relire. Plusieurs : on les liste. */
  function handleExtracted(res: Extracted) {
    if (!res.found) {
      setError(res.message || 'Aucune recette lisible trouvée.')
      return
    }
    if (res.drafts.length === 1) {
      const d = res.drafts[0]
      ui.replace({ t: 'edit', draft: { ...d, toTry, auto: true } })
      return
    }
    showPreview(res.drafts)
  }

  async function runAi(fn: () => Promise<Extracted>, label: string) {
    setError('')
    setBusy(label)
    try {
      handleExtracted(await fn())
    } catch (e) {
      setError(e instanceof AiError ? e.message : 'L’import a échoué. Réessaie.')
    } finally {
      setBusy('')
    }
  }

  function submitUrl() {
    const u = url.trim()
    if (!/^https?:\/\/\S+$/i.test(u)) {
      setError('Colle une adresse qui commence par https://')
      return
    }
    void runAi(() => importFromUrl(settings, u), 'Claude lit la page…')
  }

  function submitText() {
    if (text.trim().length < 20) {
      setError('Colle le texte complet de la recette.')
      return
    }
    void runAi(() => importFromText(settings, text), 'Claude lit le texte…')
  }

  function submitPhotos() {
    if (!files.length) {
      setError('Choisis au moins une photo.')
      return
    }
    void runAi(async () => {
      const all: Extracted = { found: false, message: '', drafts: [] }
      for (let i = 0; i < files.length; i++) {
        setBusy(`Claude lit la photo ${i + 1}/${files.length}…`)
        const res = await importFromImage(settings, await photoToBase64(files[i]))
        all.drafts.push(...res.drafts)
        if (res.message) all.message = res.message
      }
      // Les doublons entre photos (même plat sur deux pages) sont retirés.
      const seen = new Set<string>()
      all.drafts = all.drafts.filter((d) => {
        const k = norm(d.name ?? '')
        if (!k || seen.has(k)) return false
        seen.add(k)
        return true
      })
      all.found = all.drafts.length > 0
      return all
    }, 'Claude lit la photo…')
  }

  async function saveMany(drafts: Draft[], withClassify: boolean, extra = '') {
    setError('')
    setBusy('Ajout en cours…')
    try {
      const payload = drafts.map((d) => ({ ...d, toTry: toTry || d.toTry === true }))
      const ids = await store.addMany(payload)
      let note = ''
      if (withClassify && hasKey) {
        const now = Date.now()
        const made: Recipe[] = ids.map((id, i) => ({
          ...emptyDraft(),
          ...payload[i],
          id,
          createdAt: now,
          updatedAt: now,
        }))
        const todo = made.filter((r) => !r.kind || !r.time || !r.seasons.length)
        if (todo.length) {
          try {
            await classifyRecipes(settings, store, todo, (d, t) => setBusy(`Classement… ${d}/${t}`))
          } catch (e) {
            note = ` Le classement s’est arrêté : ${e instanceof AiError ? e.message : 'erreur'} Relance-le depuis « Recettes ».`
          }
        }
      }
      ui.close()
      ui.toast(
        `${ids.length} recette${ids.length > 1 ? 's ajoutées' : ' ajoutée'}.${extra}${note}`,
      )
    } catch {
      setBusy('')
      setError('Ajout impossible. Vérifie ta connexion et réessaie.')
    }
  }

  function submitCoded() {
    setError('')
    try {
      // Même nom qu'une recette du carnet : on la complète au lieu de l'ajouter une seconde fois.
      const fresh: Draft[] = []
      const updates: UpdatePlan[] = []
      let unchanged = 0
      for (const d of parseCoded(codedText)) {
        const existing = findExact(d.name, store.recipes)
        if (!existing) fresh.push(d)
        else {
          const plan = planUpdate(existing, d)
          if (plan) updates.push(plan)
          else unchanged++
        }
      }
      if (!fresh.length && !updates.length) {
        setError(`Rien à ajouter ni à compléter : ${unchanged} recette${unchanged > 1 ? 's sont déjà à jour' : ' est déjà à jour'}.`)
        return
      }
      showPreview(fresh, false, updates, unchanged)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lecture impossible.')
    }
  }

  async function loadCodedFile(f: File | undefined) {
    if (f) setCodedText(await f.text())
  }

  /** Aperçu validé : complète les recettes cochées, puis ajoute les nouvelles cochées. */
  async function confirmPreview() {
    if (!preview) return
    const newOnes = preview.drafts.filter((_, i) => picked[i])
    const chosen = preview.updates.filter((_, i) => pickedUp[i])
    const extra = chosen.length ? ` ${chosen.length} recette${chosen.length > 1 ? 's complétées' : ' complétée'}.` : ''
    if (chosen.length) {
      setError('')
      setBusy('Mise à jour en cours…')
      try {
        await store.patchMany(chosen.map((u) => ({ id: u.id, patch: u.patch })))
      } catch {
        setBusy('')
        setError('Mise à jour impossible. Vérifie ta connexion et réessaie.')
        return
      }
    }
    if (newOnes.length) {
      await saveMany(
        preview.fromList ? newOnes : newOnes.map((d) => ({ ...d, auto: !!d.kind })),
        preview.fromList ? classify : false,
        extra,
      )
    } else {
      ui.close()
      ui.toast(extra.trim())
    }
  }

  const names = parseNames(listText)

  /** Liste de noms : ajout direct, sauf si un plat ressemble à un autre. */
  function submitList() {
    if (flagBatch(names, store.recipes).some((s) => s.length)) showPreview(names, true)
    else void saveMany(names, classify)
  }

  let body: ReactNode
  if (preview) {
    const { drafts, similar, updates, unchanged } = preview
    const selected = drafts.filter((_, i) => picked[i])
    const selectedUp = updates.filter((_, i) => pickedUp[i])
    const flagged = similar.filter((s) => s.length).length
    const parts = [
      selected.length ? `Ajouter ${selected.length} recette${selected.length > 1 ? 's' : ''}` : '',
      selectedUp.length ? `Compléter ${selectedUp.length} recette${selectedUp.length > 1 ? 's' : ''}` : '',
    ].filter(Boolean)
    body = (
      <>
        {updates.length ? (
          <>
            <p className="muted">
              {updates.length} recette{updates.length > 1 ? 's' : ''} du carnet {updates.length > 1 ? 'seront complétées' : 'sera complétée'}.
              Seuls les champs vides sont remplis : rien de ce que tu as écrit n’est modifié.
            </p>
            <ul className="checklist big">
              {updates.map((u, i) => (
                <li key={u.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={!!pickedUp[i]}
                      onChange={(e) => setPickedUp({ ...pickedUp, [i]: e.target.checked })}
                    />
                    <span>
                      {u.name}
                      <small className="muted"> · ajoute : {u.filled.join(', ')}</small>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {unchanged ? (
          <p className="muted">
            {unchanged} recette{unchanged > 1 ? 's' : ''} déjà à jour (rien à ajouter).
          </p>
        ) : null}
        {drafts.length ? (
          <p className="muted">
            {updates.length ? 'Nouvelles recettes : ' : ''}
            {drafts.length} recette{drafts.length > 1 ? 's' : ''} trouvée{drafts.length > 1 ? 's' : ''}. Décoche celles à ne pas garder.
          </p>
        ) : null}
        {flagged ? (
          <div className="notice plain">
            {flagged > 1
              ? `${flagged} recettes ressemblent à d’autres : elles sont décochées. Coche celles à ajouter quand même.`
              : '1 recette ressemble à une autre : elle est décochée. Coche-la pour l’ajouter quand même.'}
          </div>
        ) : null}
        <ul className="checklist big">
          {drafts.map((d, i) => (
            <li key={i}>
              <label>
                <input
                  type="checkbox"
                  checked={!!picked[i]}
                  onChange={(e) => setPicked({ ...picked, [i]: e.target.checked })}
                />
                <span>
                  {d.name}
                  {d.kind ? <small className="muted"> · {labelOf(KINDS, d.kind)}</small> : null}
                  {similar[i].length ? <small className="similar">Ressemble à {describeSimilar(similar[i])}</small> : null}
                </span>
              </label>
            </li>
          ))}
        </ul>
        <label className="check">
          <input type="checkbox" checked={toTry} onChange={(e) => setToTry(e.target.checked)} />
          <span>Ce sont des recettes à tester</span>
        </label>
        {error ? <p className="error">{error}</p> : null}
        <div className="row">
          <button
            type="button"
            className="btn"
            disabled={(!selected.length && !selectedUp.length) || !!busy}
            onClick={() => void confirmPreview()}
          >
            {busy || (parts.length ? parts.join(' et ') : 'Ajouter')}
          </button>
          <button type="button" className="btn ghost" onClick={() => setPreview(null)}>
            Retour
          </button>
        </div>
      </>
    )
  } else if (mode === 'menu') {
    body = (
      <div className="choices">
        <button type="button" className="choice" onClick={() => ui.replace({ t: 'edit' })}>
          <strong>Une recette</strong>
          <span>Saisir le nom, puis les détails si tu veux.</span>
        </button>
        <button type="button" className="choice" onClick={() => go('url')}>
          <strong>Un lien</strong>
          <span>Un site de recettes ou une vidéo : Claude lit la page.</span>
        </button>
        <button type="button" className="choice" onClick={() => go('list')}>
          <strong>Une liste de noms</strong>
          <span>Colle les plats déjà faits, un par ligne. Idéal pour démarrer.</span>
        </button>
        <button type="button" className="choice" onClick={() => go('photo')}>
          <strong>Une photo</strong>
          <span>Une page du carnet ou d’un livre de cuisine.</span>
        </button>
        <button type="button" className="choice" onClick={() => go('text')}>
          <strong>Du texte copié</strong>
          <span>La recette copiée depuis un site ou la description d’une vidéo.</span>
        </button>
        <button type="button" className="choice" onClick={() => go('coded')}>
          <strong>Des recettes déjà classées</strong>
          <span>Un lot préparé à l’avance (type, saison, durée…), sans appel à l’API.</span>
        </button>
      </div>
    )
  } else {
    const needKey = mode !== 'list' && mode !== 'coded' && !hasKey
    body = (
      <>
        <button type="button" className="link back" onClick={() => go('menu')}>
          ← Autres façons d’ajouter
        </button>
        {needKey ? (
          <div className="notice">
            <p>Pour lire un lien, un texte ou une photo, il faut ta clé API Claude.</p>
            <div className="notice-actions">
              <button type="button" className="btn small" onClick={() => ui.open({ t: 'settings' })}>
                Ouvrir les réglages
              </button>
            </div>
          </div>
        ) : null}

        {mode === 'url' ? (
          <>
            <Field
              label="Adresse de la recette"
              htmlFor="add-url"
              hint="Site de recettes, blog ou vidéo. Pour Instagram et TikTok, la lecture échoue souvent : colle alors la légende en « Du texte copié »."
            >
              <input
                id="add-url"
                className="input"
                type="url"
                inputMode="url"
                value={url}
                placeholder="https://"
                onChange={(e) => setUrl(e.target.value)}
              />
            </Field>
            <label className="check">
              <input type="checkbox" checked={toTry} onChange={(e) => setToTry(e.target.checked)} />
              <span>À tester (pas encore faite)</span>
            </label>
            <div className="row">
              <button type="button" className="btn" disabled={!!busy || needKey} onClick={submitUrl}>
                {busy || 'Importer'}
              </button>
              <button type="button" className="btn ghost" onClick={() => go('text')}>
                Coller le texte à la place
              </button>
            </div>
          </>
        ) : null}

        {mode === 'text' ? (
          <>
            <Field label="Texte de la recette" htmlFor="add-text" hint="Ingrédients et étapes, copiés tels quels.">
              <textarea
                id="add-text"
                className="input"
                rows={10}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </Field>
            <label className="check">
              <input type="checkbox" checked={toTry} onChange={(e) => setToTry(e.target.checked)} />
              <span>À tester (pas encore faite)</span>
            </label>
            <div className="row">
              <button type="button" className="btn" disabled={!!busy || needKey} onClick={submitText}>
                {busy || 'Lire la recette'}
              </button>
            </div>
          </>
        ) : null}

        {mode === 'coded' ? (
          <>
            <Field
              label="Recettes au format JSON"
              htmlFor="add-coded"
              hint="Colle le bloc reçu (de « [ » à « ] »), ou choisis le fichier. Une recette qui a déjà le même nom dans le carnet est complétée (champs vides seulement), pas ajoutée en double. Tu pourras tout décocher avant de valider."
            >
              <textarea
                id="add-coded"
                className="input"
                rows={10}
                value={codedText}
                onChange={(e) => setCodedText(e.target.value)}
              />
            </Field>
            <input
              className="input"
              type="file"
              accept=".json,application/json,text/plain"
              aria-label="Choisir un fichier"
              onChange={(e) => void loadCodedFile(e.target.files?.[0])}
            />
            <div className="row">
              <button type="button" className="btn" disabled={!codedText.trim()} onClick={submitCoded}>
                Voir les recettes
              </button>
            </div>
          </>
        ) : null}

        {mode === 'photo' ? (
          <>
            <Field
              label="Photos"
              htmlFor="add-photo"
              hint="Jusqu’à 6 photos : pages du carnet (liste de plats) ou recette détaillée."
            >
              <input
                id="add-photo"
                className="input"
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, 6))}
              />
            </Field>
            {files.length ? <p className="muted">{files.length} photo{files.length > 1 ? 's' : ''} choisie{files.length > 1 ? 's' : ''}.</p> : null}
            <label className="check">
              <input type="checkbox" checked={toTry} onChange={(e) => setToTry(e.target.checked)} />
              <span>À tester (pas encore faites)</span>
            </label>
            <div className="row">
              <button type="button" className="btn" disabled={!!busy || needKey} onClick={submitPhotos}>
                {busy || 'Lire les photos'}
              </button>
            </div>
          </>
        ) : null}

        {mode === 'list' ? (
          <>
            <Field label="Un plat par ligne" htmlFor="add-list" hint="Les puces et les numéros en début de ligne sont ignorés. Pour noter où est la recette, ajoute une barre | puis la référence (ex. Lasagne | livre orange p450).">
              <textarea
                id="add-list"
                className="input"
                rows={12}
                value={listText}
                placeholder={'Gratin dauphinois\nCurry de pois chiches | livre vert p279\nTarte aux pommes | classeur'}
                onChange={(e) => setListText(e.target.value)}
              />
            </Field>
            <label className="check">
              <input type="checkbox" checked={toTry} onChange={(e) => setToTry(e.target.checked)} />
              <span>Ce sont des recettes à tester</span>
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={classify && hasKey}
                disabled={!hasKey}
                onChange={(e) => setClassify(e.target.checked)}
              />
              <span>
                Classer avec Claude après l’ajout{hasKey ? '' : ' (clé API manquante)'}
              </span>
            </label>
            <div className="row">
              <button
                type="button"
                className="btn"
                disabled={!names.length || !!busy}
                onClick={submitList}
              >
                {busy ||
                  (names.length ? `Ajouter ${names.length} recette${names.length > 1 ? 's' : ''}` : 'Ajouter')}
              </button>
            </div>
          </>
        ) : null}

        {error ? <p className="error">{error}</p> : null}
      </>
    )
  }

  return <Sheet title="Ajouter des recettes">{body}</Sheet>
}
