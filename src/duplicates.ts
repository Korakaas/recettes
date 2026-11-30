/**
 * Repère les recettes « équivalentes » d'après leur nom, sans appel à l'API.
 * On ignore les majuscules, accents, pluriels, petits mots et l'ordre des mots.
 */
import { norm } from './util'

/** « same » : mêmes mots (une faute de frappe tolérée). « included » : un nom est contenu dans l'autre. */
export type Similarity = 'same' | 'included'

export interface Named {
  name: string
  source?: string
}

/** « sans » n'y est pas : il change le plat. */
const SMALL_WORDS = new Set(['a', 'au', 'aux', 'avec', 'd', 'de', 'des', 'du', 'en', 'et', 'l', 'la', 'le', 'les', 'un', 'une'])

/** En dessous, une lettre d'écart donne souvent un autre mot (crème, crêpe). */
const TYPO_MIN_LENGTH = 6

interface Prepared {
  key: string
  words: string[]
}

/** Chaque nom n'est découpé qu'une fois : un gros lot compare des centaines de milliers de paires. */
const cache = new Map<string, Prepared>()

function prepare(name: string): Prepared {
  let p = cache.get(name)
  if (!p) {
    const key = norm(name)
    const words = key
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w && !SMALL_WORDS.has(w))
      .map((w) => (w.length > 3 ? w.replace(/[sx]$/, '') : w))
    p = { key, words }
    cache.set(name, p)
  }
  return p
}

/** Vrai si une seule lettre est ajoutée, retirée, changée, ou deux lettres voisines inversées. */
function isTypo(a: string, b: string): boolean {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a]
  if (long.length < TYPO_MIN_LENGTH || short.length < TYPO_MIN_LENGTH - 1 || long.length - short.length > 1) {
    return false
  }
  let i = 0
  while (i < short.length && short[i] === long[i]) i++
  if (short.length < long.length) return short.slice(i) === long.slice(i + 1)
  if (short.slice(i + 1) === long.slice(i + 1)) return true
  return short[i] === long[i + 1] && short[i + 1] === long[i] && short.slice(i + 2) === long.slice(i + 2)
}

/** Les mots de `a` qui n'ont pas leur jumeau dans `b`, et inversement. */
function leftovers(a: string[], b: string[]): [string[], string[]] {
  const restB = [...b]
  const restA = a.filter((w) => {
    const i = restB.indexOf(w)
    if (i < 0) return true
    restB.splice(i, 1)
    return false
  })
  return [restA, restB]
}

export function similarity(a: string, b: string): Similarity | null {
  const { key: ka, words: wa } = prepare(a)
  const { key: kb, words: wb } = prepare(b)
  if (ka && ka === kb) return 'same'
  // Un nom fait seulement de symboles ou de petits mots ne ressemble qu'à lui-même.
  if (!wa.length || !wb.length) return null
  const [restA, restB] = leftovers(wa, wb)
  if (!restA.length && !restB.length) return 'same'
  if (restA.length === 1 && restB.length === 1 && isTypo(restA[0], restB[0])) return 'same'
  if (!restA.length || !restB.length) return 'included'
  return null
}

/** Les recettes de `pool` qui ressemblent à `name`, les plus proches d'abord. */
export function findSimilar<T extends Named>(name: string, pool: T[]): T[] {
  const same: T[] = []
  const included: T[] = []
  for (const r of pool) {
    const s = similarity(name, r.name)
    if (s === 'same') same.push(r)
    else if (s === 'included') included.push(r)
  }
  return [...same, ...included]
}

/** Pour chaque recette d'un lot : ce qui lui ressemble dans le carnet, puis plus haut dans le lot. */
export function flagBatch(drafts: Named[], existing: Named[]): Named[][] {
  return drafts.map((d, i) => findSimilar(d.name, [...existing, ...drafts.slice(0, i)]))
}

/** « Gratin courgette » (livre vert p12), « Gratin » et 2 autres */
export function describeSimilar(list: Named[]): string {
  const shown = list
    .slice(0, 2)
    .map((r) => `« ${r.name} »${r.source ? ` (${r.source})` : ''}`)
    .join(', ')
  const more = list.length - 2
  return more > 0 ? `${shown} et ${more} autre${more > 1 ? 's' : ''}` : shown
}
