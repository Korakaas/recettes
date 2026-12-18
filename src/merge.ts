/**
 * Import « recettes déjà classées » : une recette dont le nom est exactement celui d'une recette
 * du carnet ne crée pas de doublon, elle complète la recette existante.
 * Règle : seuls les champs VIDES de la recette existante sont remplis, rien n'est jamais écrasé.
 * La note, le journal, « à tester », la liste de la semaine et le nombre de personnes ne sont pas touchés.
 */
import type { RecipeData } from './backend/types'
import type { Recipe, RecipeDraft } from './types'
import { norm } from './util'

type Draft = Partial<RecipeDraft> & { name: string }

/** Les champs qui peuvent être complétés, avec le nom affiché dans l'aperçu. */
const FIELDS: { key: keyof RecipeDraft; label: string; classification: boolean }[] = [
  { key: 'kind', label: 'type', classification: true },
  { key: 'veg', label: 'végétarien', classification: true },
  { key: 'time', label: 'durée', classification: true },
  { key: 'seasons', label: 'saisons', classification: true },
  { key: 'cuisine', label: 'cuisine', classification: true },
  { key: 'main', label: 'ingrédient principal', classification: true },
  { key: 'budget', label: 'budget', classification: true },
  { key: 'difficulty', label: 'difficulté', classification: true },
  { key: 'tags', label: 'étiquettes', classification: false },
  { key: 'source', label: 'source', classification: false },
  { key: 'ingredients', label: 'ingrédients', classification: false },
  { key: 'steps', label: 'étapes', classification: false },
  { key: 'notes', label: 'notes', classification: false },
]

function isEmpty(v: unknown): boolean {
  if (Array.isArray(v)) return v.length === 0
  if (typeof v === 'string') return v.trim() === ''
  return !v
}

export interface UpdatePlan {
  id: string
  name: string
  patch: Partial<RecipeData>
  /** Noms affichables des champs qui seront remplis. */
  filled: string[]
}

/** La recette du carnet qui porte exactement ce nom (hors majuscules, accents, espaces), s'il y en a une. */
export function findExact(name: string, recipes: Recipe[]): Recipe | undefined {
  const k = norm(name)
  return k ? recipes.find((r) => norm(r.name) === k) : undefined
}

/** Ce que `draft` apporterait à `existing`, ou null s'il n'apporte rien. */
export function planUpdate(existing: Recipe, draft: Draft): UpdatePlan | null {
  const patch: Record<string, unknown> = {}
  const filled: string[] = []
  let classification = false
  for (const f of FIELDS) {
    const incoming = draft[f.key]
    if (isEmpty(incoming) || !isEmpty(existing[f.key])) continue
    patch[f.key] = incoming
    filled.push(f.label)
    if (f.classification) classification = true
  }
  if (!filled.length) return null
  // Un classement complété est à relire : l'appli affichera « Classement proposé ».
  if (classification) patch.auto = true
  return { id: existing.id, name: existing.name, patch: patch as Partial<RecipeData>, filled }
}
