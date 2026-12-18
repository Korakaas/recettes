import { describe, expect, it } from 'vitest'
import { pickIdeas } from './ideas'
import { normalizeRecipe, type Recipe } from './types'

const r = (id: string, extra: Record<string, unknown> = {}): Recipe =>
  normalizeRecipe(id, { name: id, kind: 'plat', ...extra })

const ids = (list: Recipe[]) => list.map((x) => x.id)

describe('pickIdeas et les plats de la semaine', () => {
  const recipes = [r('a', { weekAt: 5 }), r('b'), r('c'), r('d'), r('e'), r('f')]

  it('ne propose jamais une recette choisie pour la semaine', () => {
    for (let seed = 0; seed < 50; seed++) {
      expect(ids(pickIdeas(recipes, 'plat', seed, 5))).not.toContain('a')
    }
  })

  it('écarte aussi les plats de la semaine avec « tout » et lors d’un remplacement', () => {
    for (let seed = 0; seed < 50; seed++) {
      expect(ids(pickIdeas(recipes, 'tout', seed, 5))).not.toContain('a')
      expect(ids(pickIdeas(recipes, 'plat', seed, 1, ['b']))).not.toContain('a')
    }
  })

  it('renvoie moins d’idées quand il n’en reste pas assez', () => {
    const few = [r('a', { weekAt: 5 }), r('b')]
    expect(ids(pickIdeas(few, 'plat', 1, 5))).toEqual(['b'])
  })
})
