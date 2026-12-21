import { describe, expect, it } from 'vitest'
import { mergeShopping, planWeekAdd, planWeekRemove, splitShopping } from './shopping'
import { normalizeRecipe, normalizeShopping, type ShoppingItem } from './types'

let n = 0
const item = (extra: Partial<ShoppingItem> = {}): ShoppingItem => ({
  id: `i${++n}`,
  text: 'x',
  aisle: 'epicerie',
  recipeId: '',
  recipeName: '',
  checked: false,
  createdAt: 1,
  ...extra,
})

const crepes = normalizeRecipe('r1', {
  name: 'Crêpes',
  servings: 4,
  ingredients: '200 g de farine\n2 œufs\nsel, poivre',
})

const ids = () => {
  let k = 0
  return () => `n${++k}`
}

describe('normalizeShopping', () => {
  it('nettoie le texte, remplace un rayon inconnu par « epicerie » et complète les champs absents', () => {
    expect(normalizeShopping('a', { text: '  lait ', aisle: 'bogus' })).toEqual({
      id: 'a',
      text: 'lait',
      aisle: 'epicerie',
      recipeId: '',
      recipeName: '',
      checked: false,
      createdAt: 0,
    })
  })

  it('lit l’ancien rayon « autre » comme « epicerie »', () => {
    expect(normalizeShopping('a', { text: 'papier', aisle: 'autre' }).aisle).toBe('epicerie')
  })
})

describe('planWeekAdd', () => {
  it('ajoute les ingrédients mis à l’échelle des réglages, rangés par rayon', () => {
    expect(planWeekAdd(crepes, [], 2, ids(), 1000)).toEqual([
      {
        op: 'set',
        id: 'n1',
        data: { text: '100 g de farine', aisle: 'epicerie', recipeId: 'r1', recipeName: 'Crêpes', checked: false, createdAt: 1000 },
      },
      {
        op: 'set',
        id: 'n2',
        data: { text: '1 œufs', aisle: 'frais', recipeId: 'r1', recipeName: 'Crêpes', checked: false, createdAt: 1000 },
      },
      {
        op: 'set',
        id: 'n3',
        data: { text: 'sel, poivre', aisle: 'epicerie', recipeId: 'r1', recipeName: 'Crêpes', checked: false, createdAt: 1000 },
      },
    ])
  })

  it('remplace d’abord les lignes non cochées de la même recette, sans toucher aux autres', () => {
    const existing = [
      item({ id: 'old1', recipeId: 'r1' }),
      item({ id: 'old2', recipeId: 'r1', checked: true }),
      item({ id: 'other', recipeId: 'r2' }),
      item({ id: 'manual' }),
    ]
    const ops = planWeekAdd(crepes, existing, 4, ids(), 1000)
    expect(ops[0]).toEqual({ op: 'delete', id: 'old1' })
    expect(ops.filter((o) => o.op === 'delete')).toHaveLength(1)
    expect(ops.filter((o) => o.op === 'set')).toHaveLength(3)
  })

  it('n’ajoute rien pour une recette sans ingrédients', () => {
    const bare = normalizeRecipe('r3', { name: 'Pizza' })
    expect(planWeekAdd(bare, [], 4, ids(), 1000)).toEqual([])
    expect(planWeekAdd(bare, [item({ id: 'old', recipeId: 'r3' })], 4, ids(), 1000)).toEqual([
      { op: 'delete', id: 'old' },
    ])
  })
})

describe('planWeekRemove', () => {
  it('supprime seulement les lignes non cochées de cette recette', () => {
    const existing = [
      item({ id: 'a', recipeId: 'r1' }),
      item({ id: 'b', recipeId: 'r1', checked: true }),
      item({ id: 'c', recipeId: 'r2' }),
      item({ id: 'd' }),
    ]
    expect(planWeekRemove('r1', existing)).toEqual([{ op: 'delete', id: 'a' }])
  })
})

describe('splitShopping', () => {
  it('range « à acheter » par rayon puis par date, et « coché » dans le même ordre', () => {
    const items = [
      item({ id: 'f', aisle: 'frais', createdAt: 3, text: 'yaourts' }),
      item({ id: 'l5', aisle: 'legumes', createdAt: 5, text: 'poireaux' }),
      item({ id: 'l2', aisle: 'legumes', createdAt: 2, text: 'carottes' }),
      item({ id: 'cf', aisle: 'frais', createdAt: 1, checked: true, text: 'beurre' }),
      item({ id: 'cl', aisle: 'legumes', createdAt: 9, checked: true, text: 'pommes' }),
    ]
    const { todo, done } = splitShopping(items)
    expect(todo.map((r) => r.ids[0])).toEqual(['l2', 'l5', 'f'])
    expect(done.map((r) => r.ids[0])).toEqual(['cl', 'cf'])
  })

  it('met les rayons de Kora dans son ordre', () => {
    const order = ['surgeles', 'frais', 'epicerie', 'viandes', 'boulangerie', 'monde', 'legumes', 'bio', 'maison'] as const
    const items = order.map((aisle, i) => item({ id: aisle, aisle, text: `article ${i}`, createdAt: i }))
    expect(splitShopping(items).todo.map((r) => r.aisle)).toEqual([...order].reverse())
  })

  it('fusionne les lignes identiques en une seule, avec tous leurs ids', () => {
    const items = [
      item({ id: 'a', aisle: 'legumes', text: '2 oignons', createdAt: 1 }),
      item({ id: 'b', aisle: 'legumes', text: '2 oignons', createdAt: 2 }),
    ]
    const { todo } = splitShopping(items)
    expect(todo).toHaveLength(1)
    expect(todo[0].ids).toEqual(['a', 'b'])
  })

  it('renvoie des listes vides pour une liste vide, et rien à acheter quand tout est coché', () => {
    expect(splitShopping([])).toEqual({ todo: [], done: [] })
    const all = splitShopping([item({ id: 'x', checked: true, text: 'sel' })])
    expect(all.todo).toEqual([])
    expect(all.done).toHaveLength(1)
  })
})
describe('mergeShopping', () => {
  const texts = (items: ShoppingItem[]) => mergeShopping(items).map((r) => r.text)

  it('additionne les mêmes ingrédients venus de recettes différentes', () => {
    const rows = mergeShopping([
      item({ id: 'a', text: '3 gousses d’ail', recipeName: 'Poulet' }),
      item({ id: 'b', text: '2 gousses d’ail', recipeName: 'Pâtes' }),
      item({ id: 'c', text: '2 oignons', recipeName: 'Poulet' }),
      item({ id: 'd', text: '1 oignon', recipeName: 'Pâtes' }),
    ])
    expect(rows.map((r) => r.text)).toEqual(['5 gousses d’ail', '3 oignons'])
    expect(rows[0].ids).toEqual(['a', 'b'])
    expect(rows[0].recipeName).toBe('Poulet, Pâtes')
  })

  it('convertit les g/kg et les ml/cl/l avant d’additionner', () => {
    expect(texts([item({ text: '600 g de farine' }), item({ text: '0,5 kg de farine' })])).toEqual(['1,1 kg de farine'])
    expect(texts([item({ text: '250 ml de lait' }), item({ text: '2 dl de lait' })])).toEqual(['450 ml de lait'])
  })

  it('ne mélange pas des unités différentes, ni des ingrédients différents', () => {
    expect(texts([item({ text: '2 oignons' }), item({ text: '200 g d’oignons' })])).toHaveLength(2)
    expect(texts([item({ text: '1 cuillère à soupe de miel' }), item({ text: '1 cuillère à café de miel' })])).toHaveLength(2)
    expect(texts([item({ text: '2 tomates' }), item({ text: '2 tomates cerises' })])).toHaveLength(2)
  })

  it('n’affiche qu’une fois une ligne sans quantité répétée, et laisse intactes les lignes seules', () => {
    expect(texts([item({ text: 'sel, poivre' }), item({ text: 'Sel, poivre' }), item({ text: '1500 g de pommes de terre' })])).toEqual([
      'sel, poivre',
      '1500 g de pommes de terre',
    ])
  })

  it('ne regroupe jamais une fourchette de quantités', () => {
    expect(texts([item({ text: '2–3 courgettes' }), item({ text: '2–3 courgettes' })])).toHaveLength(2)
  })

  it('garde séparées les lignes cochées et non cochées', () => {
    const rows = mergeShopping([item({ text: '2 œufs', checked: true }), item({ text: '2 œufs' })])
    expect(rows.map((r) => r.checked)).toEqual([false, true])
  })
})
