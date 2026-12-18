import { norm } from './util'

export type AisleId = 'legumes' | 'viandes' | 'frais' | 'epicerie' | 'boulangerie' | 'surgeles' | 'autre'

/** Les rayons, dans l'ordre où on les parcourt. */
export const AISLES: { id: AisleId; label: string }[] = [
  { id: 'legumes', label: 'Fruits et légumes' },
  { id: 'viandes', label: 'Viandes et poissons' },
  { id: 'frais', label: 'Frais' },
  { id: 'epicerie', label: 'Épicerie' },
  { id: 'boulangerie', label: 'Boulangerie' },
  { id: 'surgeles', label: 'Surgelés' },
  { id: 'autre', label: 'Autre' },
]

export function isAisleId(v: unknown): v is AisleId {
  return AISLES.some((a) => a.id === v)
}

/**
 * Mots-clés par rayon, sans accents (le texte est normalisé avant), reconnus en début de mot.
 * L'ordre compte : le premier rayon qui correspond gagne, donc les cas particuliers
 * (« lait de coco », « petits pois surgelés ») passent avant les cas généraux.
 */
const RULES: [AisleId, string[]][] = [
  ['surgeles', ['surgele', 'glace', 'congele']],
  [
    'epicerie',
    ['lait de coco', 'creme de coco', 'pois chiche', 'beurre de cacahuete', 'lait de soja', 'lait d.amande', 'lait d.avoine'],
  ],
  [
    'viandes',
    [
      'poulet', 'dinde', 'canard', 'boeuf', 'veau', 'porc', 'agneau', 'lardon', 'jambon', 'saucisse', 'merguez',
      'steak', 'viande', 'saumon', 'cabillaud', 'thon', 'poisson', 'crevette', 'colin', 'truite', 'bacon',
      'chorizo', 'cuisse',
    ],
  ],
  [
    'legumes',
    [
      'pomme', 'poire', 'banane', 'citron', 'orange', 'fraise', 'framboise', 'raisin', 'mangue', 'avocat', 'courgette',
      'aubergine', 'poivron', 'tomate', 'carotte', 'oignon', 'echalote', 'ails?\\b', 'poireau', 'epinard', 'salade',
      'laitue', 'concombre', 'champignon', 'chou', 'brocoli', 'courge', 'potiron', 'butternut', 'patate', 'celeri',
      'radis', 'navet', 'betterave', 'haricot vert', 'petit pois', 'asperge', 'endive', 'fenouil', 'gingembre',
      'persil', 'coriandre', 'basilic', 'menthe', 'ciboulette', 'thym', 'romarin', 'herbes?\\b', 'panais', 'mais\\b',
    ],
  ],
  [
    'frais',
    [
      'creme', 'lait', 'beurre', 'oeuf', 'yaourt', 'fromage', 'mozzarella', 'parmesan', 'emmental', 'gruyere',
      'comte', 'chevre', 'feta', 'ricotta', 'mascarpone', 'burrata', 'raclette', 'camembert', 'brie', 'skyr',
      'fromage blanc', 'tofu', 'pate brisee', 'pate feuilletee', 'pate sablee', 'pate a pizza',
    ],
  ],
  ['boulangerie', ['baguette', 'pains?\\b', 'brioche', 'croissant', 'tortilla', 'wrap', 'pita', 'naan', 'burger bun']],
  [
    'epicerie',
    [
      'farine', 'sucre', 'sel\\b', 'poivre', 'epice', 'muscade', 'cannelle', 'curry', 'paprika', 'cumin', 'huile',
      'vinaigre', 'moutarde', 'sauce', 'concentre', 'coulis', 'bouillon', 'fond de', 'pates?\\b', 'spaghetti',
      'tagliatelle', 'penne', 'macaroni', 'riz\\b', 'semoule', 'boulgour', 'quinoa', 'lentille', 'pois', 'feve',
      'conserve', 'boite', 'noix', 'noisette', 'amande', 'cacahuete', 'pignon', 'chocolat', 'cacao', 'miel',
      'confiture', 'levure', 'maizena', 'fecule', 'chapelure', 'cafe', 'the\\b', 'olive', 'capre', 'cornichon',
      'vin\\b', 'biscuit', 'cereale', 'flocon',
    ],
  ],
]

const COMPILED = RULES.map(
  ([id, words]) => [id, new RegExp(`(?:^|[^a-z])(?:${words.join('|')})`)] as [AisleId, RegExp],
)

/** Rayon probable d'une ligne de courses (« 40 cl de crème » → frais), « autre » si on ne sait pas. */
export function guessAisle(text: string): AisleId {
  const t = norm(text)
  if (!t) return 'autre'
  for (const [id, re] of COMPILED) if (re.test(t)) return id
  return 'autre'
}
