import { describe, expect, it } from 'vitest'
import { AISLES, guessAisle, isAisleId, type AisleId } from './aisles'

const CASES: [string, AisleId][] = [
  ['1 kg de pommes de terre', 'legumes'],
  ['2 courgettes', 'legumes'],
  ['300 g d’épinards', 'legumes'],
  ['1 oignon', 'legumes'],
  ['2 gousses d’ail', 'legumes'],
  ['500 g de poulet', 'viandes'],
  ['2 filets de saumon', 'viandes'],
  ['40 cl de crème', 'frais'],
  ['20 cl de lait', 'frais'],
  ['250 g de mozzarella', 'frais'],
  ['4 œufs', 'frais'],
  ['200 g de farine', 'epicerie'],
  ['2 boîtes de pois chiches', 'epicerie'],
  ['400 ml de lait de coco', 'epicerie'],
  ['1 c. à soupe d’huile', 'epicerie'],
  ['sel, poivre', 'epicerie'],
  ['noix de muscade', 'epicerie'],
  ['1 baguette', 'boulangerie'],
  ['petits pois surgelés', 'surgeles'],
  ['papier alu', 'autre'],
  ['', 'autre'],
]

describe('guessAisle', () => {
  it.each(CASES)('%s → %s', (text, aisle) => {
    expect(guessAisle(text)).toBe(aisle)
  })

  it('ignore la casse et les accents', () => {
    expect(guessAisle('CRÈME fraîche')).toBe('frais')
  })
})

describe('AISLES', () => {
  it('liste les rayons dans l’ordre voulu, avec leurs libellés', () => {
    expect(AISLES.map((a) => `${a.id}:${a.label}`)).toEqual([
      'legumes:Fruits et légumes',
      'viandes:Viandes et poissons',
      'frais:Frais',
      'epicerie:Épicerie',
      'boulangerie:Boulangerie',
      'surgeles:Surgelés',
      'autre:Autre',
    ])
  })

  it('isAisleId reconnaît les rayons et rien d’autre', () => {
    expect(isAisleId('frais')).toBe(true)
    expect(isAisleId('bogus')).toBe(false)
    expect(isAisleId(3)).toBe(false)
  })
})
