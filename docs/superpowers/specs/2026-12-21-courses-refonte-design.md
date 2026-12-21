# Refonte de la page Courses (liste façon Carrefour, nouveaux rayons)

Date : 2026-12-21. Validé par Kora dans la conversation (capture de l'appli Carrefour comme modèle).

## Pourquoi

La liste de courses existe déjà (voir `2026-12-18-courses-design.md`) mais elle est lourde à lire et à manier au téléphone : titres de rayon, menu déroulant « rayon » et croix sur chaque ligne, formulaire d'ajout à trois éléments, articles cochés barrés qui restent au milieu. Kora veut la mise en page de la liste Carrefour : une barre d'ajout, une pastille colorée par rayon, les articles cochés rangés à part, et ses propres rayons dans l'ordre de son magasin.

## Objectifs

- Une seule barre d'ajout en haut (texte libre, Entrée ajoute), avec un exemple en placeholder. Le rayon est deviné comme aujourd'hui.
- Une pastille ronde colorée avec une icône par rayon, à gauche de chaque article.
- Un appui sur la pastille ouvre un petit écran : changer de rayon, supprimer.
- Pas de titres de rayon : l'ordre des rayons et la couleur suffisent.
- Case à cocher à droite. Un article coché descend dans la section « coché récemment », grisé, avec un bouton ⊕ pour le remettre dans la liste.
- Menu ⋮ de cette section : « Vider ce qui est coché ».
- Rayons, dans cet ordre : Maison, Bio, Fruits et légumes, Produits du monde, Pain, Viande, Épicerie, Produits frais, Produits surgelés.

## Hors périmètre

- Micro / saisie vocale, publicité, nouvel onglet (l'onglet Courses existe).
- Aucun changement de données, de règles Firestore ou de comportement du choix des plats de la semaine.
- Plus de nom du plat d'origine sous l'article (Kora n'en veut pas). Le champ `recipeName` reste en base, car le retrait d'un plat de la semaine passe par `recipeId`.

## Anti-objectif

Casser la liste déjà remplie ou l'appli installée chez le conjoint : l'ancienne version de l'appli doit continuer à lire les lignes écrites par la nouvelle, et la nouvelle à lire les anciennes.

## Approches

1. **Garder les ids de rayon existants, en ajouter trois, renommer deux libellés** (retenue). `legumes`, `viandes`, `frais`, `epicerie`, `boulangerie`, `surgeles` restent ; arrivent `maison`, `bio`, `monde` ; `viandes` s'affiche « Viande », `boulangerie` « Pain ». Seul `autre` disparaît : une ligne qui l'a encore est lue comme `epicerie`. Pas de migration en base, et une ancienne version de l'appli lit un id inconnu comme `autre` au lieu de planter.
2. Nouveaux ids propres (`viande`, `pain`…) avec correspondance à la lecture : plus net, mais l'ancienne version de l'appli classerait en « Autre » toutes les lignes écrites par la nouvelle. Écartée.
3. Migrer les documents Firestore vers les nouveaux ids : demande une écriture sur toute la liste partagée et une coordination avec l'autre téléphone. Écartée.

## Conception

### Rayons (`src/aisles.ts`)

Ordre et libellés : `maison` Maison, `bio` Bio, `legumes` Fruits et légumes, `monde` Produits du monde, `boulangerie` Pain, `viandes` Viande, `epicerie` Épicerie, `frais` Produits frais, `surgeles` Produits surgelés. `autre` n'est plus un rayon.

Devinette (premier rayon qui correspond, dans cet ordre de règles) :
- `bio` : le mot « bio » dans le texte. Passe avant tout le reste.
- `surgeles`, puis `monde`, `maison`, `viandes` (poisson compris), `legumes`, `frais`, `boulangerie`, `epicerie`.
- `monde` : sauce soja, nouilles, riz basmati, lait/crème de coco, tortillas, curry, pâte de curry, gingembre en pot, wasabi, miso, sauce piquante, tahini, harissa, et autres ingrédients asiatiques, indiens, mexicains ou du Moyen-Orient. Sort de l'épicerie.
- `maison` : lessive, liquide vaisselle, éponge, papier toilette, essuie-tout, sopalin, sacs poubelle, dentifrice, savon, shampoing, produit ménager, film alimentaire, papier alu, papier cuisson.
- Sans correspondance : `epicerie`.
- À la lecture d'un document (`normalizeShopping`), un id absent, invalide ou `autre` donne `epicerie`.

Les mots-clés exacts sont laissés à celui qui construit, testés par cas comme `aisles.test.ts`.

### Page (`src/pages/Shopping.tsx`)

```
Courses
[ 🔍  p. ex. 3 L de lait            ]

(rond)  500 g de choux de Bruxelles   ☐
(rond)  4 blancs de poulet            ☐
(rond)  400 g de pâtes                ☐

coché récemment                       ⋮
(gris)  Lait                          ⊕
```

- Ordre : par rayon (ordre ci-dessus), puis date d'ajout. Les lignes identiques restent fusionnées (`mergeShopping`).
- Barre d'ajout : un champ, pas de menu de rayon ni de bouton « Ajouter » ; Entrée ajoute, le rayon est deviné. L'article apparaît avec sa pastille : un appui dessus pour corriger.
- Pastille : appui → petit écran par-dessus la page (le composant `Sheet`, comme les autres écrans de l'appli, fermé par le retour du téléphone) avec les neuf rayons et « Supprimer ».
- Case à droite, assez grande pour le pouce. Cocher déplace la ligne dans « coché récemment » ; le ⊕ la décoche. Pas de limite de durée : la section affiche toutes les lignes cochées (le menu ⋮ les vide).
- Le titre « Courses » et le texte d'aide actuel sont remplacés par un état vide court. Les bandeaux d'erreur Firebase restent.

### Style (`src/styles.css`, `src/components/Icons.tsx`)

Neuf icônes en trait fin, dans le style des icônes existantes. Une couleur par rayon, définie en variables CSS avec une version claire et une version sombre, choisies parmi la palette du carnet (verts, rouge, jaune, bleu, terre cuite). Lignes en pointillés comme aujourd'hui, pastilles pleines, texte en `--ink`, ligne cochée en `--muted`.

## Contraintes

- Pas de changement du modèle `ShoppingItem` ni de la collection Firestore.
- Travailler sur une branche (`feature/courses-refonte`) : `main` publie le site.
- Mode démo (`?demo`) et hors ligne continuent de marcher.
- Textes en français.

## Laissé à celui qui construit

Les couleurs exactes, le dessin des icônes, les mots-clés exacts, les libellés du menu de la pastille, le comportement au clavier (focus après ajout).
