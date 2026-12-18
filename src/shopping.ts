import { AISLES, guessAisle, type AisleId } from './aisles'
import { scaleLine, splitLines } from './scale'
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

/** Lignes rangées par rayon (dans l'ordre des rayons), sans rayon vide ; non cochées d'abord, puis par date d'ajout. */
export function groupByAisle(
  items: ShoppingItem[],
): { aisle: { id: AisleId; label: string }; items: ShoppingItem[] }[] {
  return AISLES.map((aisle) => ({
    aisle,
    items: items
      .filter((i) => i.aisle === aisle.id)
      .sort((a, b) => Number(a.checked) - Number(b.checked) || a.createdAt - b.createdAt),
  })).filter((g) => g.items.length > 0)
}
