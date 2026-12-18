import { describe, expect, it } from 'vitest'
import { groupByAisle, planWeekAdd, planWeekRemove } from './shopping'
import { normalizeRecipe, normalizeShopping, type ShoppingItem } from './types'

let n = 0
const item = (extra: Partial<ShoppingItem> = {}): ShoppingItem => ({
  id: `i${++n}`,
  text: 'x',
  aisle: 'autre',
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
  it('nettoie le texte, remplace un rayon inconnu par « autre » et complète les champs absents', () => {
    expect(normalizeShopping('a', { text: '  lait ', aisle: 'bogus' })).toEqual({
      id: 'a',
      text: 'lait',
      aisle: 'autre',
      recipeId: '',
      recipeName: '',
      checked: false,
      createdAt: 0,
    })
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

describe('groupByAisle', () => {
  it('range par rayon dans l’ordre voulu, sans rayons vides, non cochées d’abord', () => {
    const items = [
      item({ id: 'f', aisle: 'frais', createdAt: 3 }),
      item({ id: 'l5', aisle: 'legumes', createdAt: 5 }),
      item({ id: 'lc', aisle: 'legumes', createdAt: 1, checked: true }),
      item({ id: 'l2', aisle: 'legumes', createdAt: 2 }),
    ]
    const groups = groupByAisle(items)
    expect(groups.map((g) => g.aisle.id)).toEqual(['legumes', 'frais'])
    expect(groups[0].aisle.label).toBe('Fruits et légumes')
    expect(groups[0].items.map((i) => i.id)).toEqual(['l2', 'l5', 'lc'])
  })
})
