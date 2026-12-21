import { AISLES, guessAisle, type AisleId } from './aisles'
import { formatNum, parseLead, scaleLine, splitLines } from './scale'
import type { Recipe, ShoppingItem, ShoppingOp } from './types'

function ownLines(recipeId: string, existing: ShoppingItem[]): ShoppingItem[] {
  return existing.filter((i) => i.recipeId === recipeId && !i.checked)
}

/**
 * Choisir un plat pour la semaine : on retire ses anciennes lignes non cochées, puis on ajoute
 * ses ingrédients, mis à l'échelle du nombre de personnes des réglages.
 */
export function planWeekAdd(
  recipe: Recipe,
  existing: ShoppingItem[],
  servings: number,
  newId: () => string,
  now: number,
): ShoppingOp[] {
  const factor = servings / recipe.servings
  const ops: ShoppingOp[] = ownLines(recipe.id, existing).map((i) => ({ op: 'delete', id: i.id }))
  for (const line of splitLines(recipe.ingredients)) {
    const text = scaleLine(line, factor)
    ops.push({
      op: 'set',
      id: newId(),
      data: {
        text,
        aisle: guessAisle(text),
        recipeId: recipe.id,
        recipeName: recipe.name,
        checked: false,
        createdAt: now,
      },
    })
  }
  return ops
}

/** Retirer un plat de la semaine : ses lignes non cochées partent, les cochées et les ajouts à la main restent. */
export function planWeekRemove(recipeId: string, existing: ShoppingItem[]): ShoppingOp[] {
  return ownLines(recipeId, existing).map((i) => ({ op: 'delete', id: i.id }))
}

/** Une ligne affichée : un ou plusieurs articles identiques, même venus de recettes différentes. */
export interface ShoppingRow {
  key: string
  ids: string[]
  text: string
  checked: boolean
  aisle: AisleId
  /** Noms des recettes d'où viennent les lignes, séparés par une virgule. */
  recipeName: string
  createdAt: number
}

const UNIT_RE = new RegExp(
  String.raw`^(kg|g|l|litres?|dl|cl|ml|c\.?\s*à\s*s(?:oupe)?\.?|c\.?\s*à\s*c(?:afé)?\.?|càs|càc|cuill?[èe]res?\s+à\s+(?:soupe|café|cafe|s|c)\.?|gousses?|pinc[ée]es?|sachets?|bo[îi]tes?|tranches?|brins?|bottes?|verres?|tasses?|bols?|pots?|feuilles?|branches?|morceaux?|paquets?|bouteilles?|cubes?|poign[ée]es?)(?![a-zà-ÿ])`,
  'i',
)
const CONNECTOR_RE = /^(de la |de l['’]|du |des |de |d['’])?(.*)$/i

const plain = (s: string) =>
  s
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

/** Mot ramené au singulier, pour comparer « oignon » et « oignons ». */
const stem = (w: string) => (w.length > 3 ? w.replace(/[sx]$/, '') : w)
const stemWords = (s: string) =>
  plain(s)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map(stem)
    .join(' ')

interface Parsed {
  family: string
  /** Quantité en unité de base (g, ml, ou nombre d'unités) ; null si on ne peut pas additionner. */
  qty: number | null
  unit: string
  connector: string
  name: string
  key: string
}

function parseItem(i: ShoppingItem): Parsed {
  const { qty, range, rest } = parseLead(i.text)
  if (qty === null) {
    return {
      family: 'text',
      qty: null,
      unit: '',
      connector: '',
      name: i.text,
      // Une fourchette (« 2–3 courgettes ») n'est jamais regroupée.
      key: range ? `id:${i.id}` : `text|${stemWords(i.text)}`,
    }
  }
  const u = rest.match(UNIT_RE)
  const unit = u ? u[1] : ''
  const afterUnit = u ? rest.slice(u[0].length).trim() : rest
  const c = afterUnit.match(CONNECTOR_RE)!
  const connector = c[1] ?? ''
  const name = c[2]
  const un = plain(unit).replace(/[.\s]/g, '')
  let family = un ? stem(un) : ''
  let base = qty
  if (un === 'kg') [family, base] = ['mass', qty * 1000]
  else if (un === 'g') family = 'mass'
  else if (un === 'l' || un === 'litre' || un === 'litres') [family, base] = ['vol', qty * 1000]
  else if (un === 'dl') [family, base] = ['vol', qty * 100]
  else if (un === 'cl') [family, base] = ['vol', qty * 10]
  else if (un === 'ml') family = 'vol'
  else if (/soupe|^(cas|cs)$|^cuilleres?as$/.test(un)) family = 'cuillere-soupe'
  else if (/cafe|^(cac|cc)$|^cuilleres?ac$/.test(un)) family = 'cuillere-cafe'
  return { family, qty: base, unit, connector, name, key: `${family}|${stemWords(name)}` }
}

function sumText(parsed: { p: Parsed; qty: number }[]): string {
  const biggest = parsed.reduce((a, b) => (b.qty > a.qty ? b : a))
  const total = parsed.reduce((n, x) => n + (x.p.qty ?? 0), 0)
  const { family, connector, name } = biggest.p
  let unit = biggest.p.unit
  let shown = total
  if (family === 'mass') [shown, unit] = total >= 1000 ? [total / 1000, 'kg'] : [Math.round(total), 'g']
  else if (family === 'vol') [shown, unit] = total >= 1000 ? [total / 1000, 'l'] : [Math.round(total), 'ml']
  const head = [formatNum(shown), unit].filter(Boolean).join(' ')
  return `${head} ${connector}${name}`.trim()
}

/**
 * Regroupe, dans une liste de lignes (en général celles d'un rayon), les articles identiques :
 * « 200 g de farine » + « 100 g de farine » donnent « 300 g de farine », « sel » vu deux fois
 * n'apparaît qu'une fois. Les lignes cochées et non cochées ne se mélangent pas, et chaque
 * ligne d'origine reste intacte dans la base (retirer un plat de la semaine continue de marcher).
 */
export function mergeShopping(items: ShoppingItem[]): ShoppingRow[] {
  const buckets = new Map<string, { item: ShoppingItem; p: Parsed }[]>()
  for (const item of items) {
    const p = parseItem(item)
    const k = `${item.checked ? 1 : 0}|${item.aisle}|${p.key}`
    const list = buckets.get(k)
    if (list) list.push({ item, p })
    else buckets.set(k, [{ item, p }])
  }
  const rows: ShoppingRow[] = []
  for (const [key, list] of buckets) {
    const first = list[0].item
    const names = [...new Set(list.map((x) => x.item.recipeName).filter(Boolean))]
    const summable = list.length > 1 && list.every((x) => x.p.qty !== null)
    rows.push({
      key,
      ids: list.map((x) => x.item.id),
      text: summable ? sumText(list.map((x) => ({ p: x.p, qty: x.p.qty as number }))) : first.text,
      checked: first.checked,
      aisle: first.aisle,
      recipeName: names.join(', '),
      createdAt: Math.min(...list.map((x) => x.item.createdAt)),
    })
  }
  return rows.sort((a, b) => Number(a.checked) - Number(b.checked) || a.createdAt - b.createdAt)
}

const aisleRank = (id: AisleId) => AISLES.findIndex((a) => a.id === id)

/**
 * La liste telle qu'on la voit : « à acheter » et « coché », chacune rangée par rayon (dans l'ordre
 * des rayons) puis par date d'ajout, avec les articles identiques fusionnés.
 */
export function splitShopping(items: ShoppingItem[]): { todo: ShoppingRow[]; done: ShoppingRow[] } {
  const rows = mergeShopping(items).sort((a, b) => aisleRank(a.aisle) - aisleRank(b.aisle) || a.createdAt - b.createdAt)
  return { todo: rows.filter((r) => !r.checked), done: rows.filter((r) => r.checked) }
}
