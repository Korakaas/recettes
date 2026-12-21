import { norm } from './util'

export type AisleId =
  | 'maison'
  | 'bio'
  | 'legumes'
  | 'monde'
  | 'boulangerie'
  | 'viandes'
  | 'epicerie'
  | 'frais'
  | 'surgeles'

/** Les rayons, dans l'ordre où Kora les parcourt. Les ids ne changent pas : ils sont déjà écrits en base. */
export const AISLES: { id: AisleId; label: string }[] = [
  { id: 'maison', label: 'Maison' },
  { id: 'bio', label: 'Bio' },
  { id: 'legumes', label: 'Fruits et légumes' },
  { id: 'monde', label: 'Produits du monde' },
  { id: 'boulangerie', label: 'Pain' },
  { id: 'viandes', label: 'Viande' },
  { id: 'epicerie', label: 'Épicerie' },
  { id: 'frais', label: 'Produits frais' },
  { id: 'surgeles', label: 'Produits surgelés' },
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
  ['bio', ['bio\\b']],
  ['surgeles', ['surgele', 'glace', 'congele']],
  [
    'monde',
    [
      'sauce soja', 'sauce piquante', 'nouille', 'riz basmati', 'riz thai', 'riz jasmin', 'riz a sushi', 'riz gluant',
      'galette de riz', 'lait de coco', 'creme de coco', 'tortilla', 'wrap', 'curry', 'wasabi', 'miso', 'tahini',
      'harissa', 'sriracha', 'nuoc', 'kimchi', 'houmous', 'falafel', 'garam', 'masala', 'tandoori', 'chipotle',
      'guacamole', 'salsa', 'nacho', 'sesame',
    ],
  ],
  [
    'maison',
    [
      'lessive', 'vaisselle', 'eponge', 'papier toilette', 'papier wc', 'essuie', 'sopalin', 'sacs? poubelle',
      'poubelle', 'dentifrice', 'savon', 'shampoo?ing', 'gel douche', 'produit menager', 'nettoyant', 'javel',
      'adoucissant', 'film alimentaire', 'papier alu', 'papier cuisson', 'papier sulfurise', 'aluminium', 'mouchoir',
      'coton', 'deodorant',
    ],
  ],
  ['epicerie', ['sauce', 'coulis', 'concentre', 'pois chiche', 'beurre de cacahuete', 'lait de soja', 'lait d.amande', 'lait d.avoine']],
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
  ['boulangerie', ['baguette', 'pains?\\b', 'brioche', 'croissant', 'pita', 'naan', 'burger bun']],
  [
    'epicerie',
    [
      'farine', 'sucre', 'sel\\b', 'poivre', 'epice', 'muscade', 'cannelle', 'paprika', 'cumin', 'huile',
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

/** Rayon probable d'une ligne de courses (« 40 cl de crème » → frais), l'épicerie si on ne sait pas. */
export function guessAisle(text: string): AisleId {
  const t = norm(text)
  if (!t) return 'epicerie'
  for (const [id, re] of COMPILED) if (re.test(t)) return id
  return 'epicerie'
}
