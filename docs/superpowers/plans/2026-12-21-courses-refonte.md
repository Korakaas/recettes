# Refonte de la page Courses : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** La page Courses prend la mise en page de la liste Carrefour (barre d'ajout unique, pastille colorée par rayon, case à droite, « coché récemment ») avec les rayons de Kora dans son ordre.

**Architecture:** La logique (rayons, devinette, tri en « à acheter » / « coché ») reste dans des fonctions pures testées avec Vitest (`src/aisles.ts`, `src/shopping.ts`). La page `Shopping.tsx` est réécrite autour d'un composant `AisleDot`. Un petit écran `ShopItemSheet`, ouvert par la pastille, change le rayon ou supprime. Aucun changement de modèle de données ni de règles Firestore.

**Tech Stack:** React 19, TypeScript, Vite, Firebase (non touché), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-21-courses-refonte-design.md` (et `2026-12-18-courses-design.md` pour ce qui existe déjà)

## Global Constraints

- Branche `feature/courses-refonte` ; ne rien pousser sur `main` (il publie le site).
- Ids et libellés des rayons, dans cet ordre exact : `maison` « Maison », `bio` « Bio », `legumes` « Fruits et légumes », `monde` « Produits du monde », `boulangerie` « Pain », `viandes` « Viande », `epicerie` « Épicerie », `frais` « Produits frais », `surgeles` « Produits surgelés ». Plus de rayon `autre`.
- Les ids `legumes`, `viandes`, `frais`, `epicerie`, `boulangerie`, `surgeles` ne changent pas (compatibilité avec l'ancienne version de l'appli et les lignes déjà en base). Un id absent, invalide ou `autre` se lit `epicerie`.
- Ordre des règles de devinette : `bio`, `surgeles`, `monde`, `maison`, exceptions `epicerie` (pois chiches, lait de soja…), `viandes` (poisson compris), `legumes`, `frais`, `boulangerie`, `epicerie`. Sans correspondance : `epicerie`.
- Pas de titres de rayon dans la liste. Pas de nom de recette affiché sous les articles. `recipeName` reste écrit en base.
- Pas de changement de `ShoppingItem`, de la collection `shopping`, de `firestore.rules`, ni de `planWeekAdd` / `planWeekRemove`.
- Mode démo (`?demo`) et hors ligne continuent de marcher. Textes en français.
- Thème clair et sombre : toute nouvelle couleur existe dans les trois blocs de variables de `styles.css` (`:root`, le bloc `prefers-color-scheme: dark`, `:root[data-theme='dark']`).

## Review Focus

- « bio » ne se reconnaît que comme mot entier : « biscuits » reste en Épicerie, « lait bio » va en Bio (Task 1).
- Cas proches de « Produits du monde » : « riz » et « sauce tomate » restent en Épicerie, « riz basmati » et « sauce soja » vont en Produits du monde (Task 1).
- Ligne déjà en base avec `autre` ou un id inconnu : visible en Épicerie, jamais perdue (Task 1).
- Ligne fusionnée (deux articles identiques) : changer le rayon, supprimer, cocher ou remettre agit sur toutes ses lignes (Tasks 2 et 3).
- Liste où tout est coché : la section « coché récemment » s'affiche et l'état vide aussi (Task 2).
- Écran de la pastille ouvert pendant que l'autre téléphone supprime la ligne : il se referme sans erreur (Task 3).

---

### Task 1: Rayons de Kora et devinette

**Files:**
- Modify: `src/aisles.ts`, `src/types.ts` (`normalizeShopping`)
- Test: `src/aisles.test.ts`, `src/shopping.test.ts`

**Interfaces:**
- Produces: `AisleId` = `'maison' | 'bio' | 'legumes' | 'monde' | 'boulangerie' | 'viandes' | 'epicerie' | 'frais' | 'surgeles'` ; `AISLES: { id: AisleId; label: string }[]` dans l'ordre des contraintes ; `guessAisle(text: string): AisleId` ; `isAisleId(v: unknown): v is AisleId` (inchangée). `normalizeShopping` lit tout rayon invalide ou `autre` comme `epicerie`.

- [ ] **Step 1: Mettre à jour les tests.** Dans `aisles.test.ts`, `AISLES` doit valoir exactement la liste `id:libellé` des contraintes ; `isAisleId('autre')` vaut `false`. Dans `CASES` de `guessAisle`, `'papier alu'` → `maison` et `''` → `epicerie`, `'400 ml de lait de coco'` → `monde`, `'1 baguette'` → `boulangerie`. Ajouter :
  - `bio` : `'lait bio'`, `'2 carottes bio'`, `'petits pois bio surgelés'` ; `monde` : `'sauce soja'`, `'nouilles de riz'`, `'riz basmati'`, `'2 tortillas'`, `'1 c. à soupe de curry'`, `'pâte de curry'` ; `maison` : `'lessive'`, `'papier toilette'`, `'liquide vaisselle'`, `'éponges'`, `'sacs poubelle'`, `'papier cuisson'` ; `epicerie` : `'riz'`, `'sauce tomate'`, `'biscuits'`, `'truc inconnu'` ; `legumes` : `'1 morceau de gingembre'` ; `surgeles` : `'petits pois surgelés'`.
  - Dans `shopping.test.ts`, la fabrique `item` prend `aisle: 'epicerie'` par défaut, et le test `normalizeShopping` attend `aisle: 'epicerie'` pour `'bogus'` ; ajouter un cas `aisle: 'autre'` → `'epicerie'`. Le test `groupByAisle` reste inchangé à ce stade.
- [ ] **Step 2: Lancer** `npm test` (après `npm install` si `node_modules` manque). Attendu : les cas ci-dessus échouent, les autres passent.
- [ ] **Step 3: Réécrire `AISLES` et `AisleId` dans `src/aisles.ts`**, retirer `autre`, puis ajuster `RULES` selon l'ordre des contraintes : les mots `lait de coco` et `creme de coco` quittent l'exception `epicerie` pour la règle `monde` ; `tortilla` et `wrap` passent de `boulangerie` à `monde` ; `curry` passe d'`epicerie` à `monde`. Les règles `bio` (mot entier uniquement) et `maison` sont nouvelles ; `guessAisle` renvoie `epicerie` sans correspondance ou texte vide. Le premier rayon qui correspond gagne, comme aujourd'hui.
- [ ] **Step 4: `normalizeShopping`** (`src/types.ts`) : valeur par défaut `'epicerie'` au lieu de `'autre'`.
- [ ] **Step 5: Lancer** `npm test` puis `npm run build`. Attendu : tout passe, aucune erreur de type (`tsc` signale tout usage restant de `'autre'`).
- [ ] **Step 6: Commit** `git add src/aisles.ts src/aisles.test.ts src/types.ts src/shopping.test.ts && git commit -m "Courses : rayons de Kora et devinette"`

### Task 2: La liste façon Carrefour

**Files:**
- Create: `src/components/AisleDot.tsx`
- Modify: `src/shopping.ts`, `src/shopping.test.ts`, `src/components/Icons.tsx`, `src/pages/Shopping.tsx`, `src/styles.css`

**Interfaces:**
- Consumes: `AISLES`, `AisleId` (Task 1) ; `mergeShopping(items: ShoppingItem[]): ShoppingRow[]` et le contexte `useStore()` (`shopping`, `shoppingStatus`, `addShoppingItem`, `setShoppingChecked`, `clearCheckedShopping`).
- Produces: `splitShopping(items: ShoppingItem[]): { todo: ShoppingRow[]; done: ShoppingRow[] }` dans `src/shopping.ts` (remplace `groupByAisle`, à supprimer avec son test) ; `<AisleDot aisle={AisleId} />` ; `IconSearch` et `IconMore` dans `Icons.tsx`.

- [ ] **Step 1: Écrire les tests de `splitShopping`** dans `shopping.test.ts`, à la place de ceux de `groupByAisle` :
  - `todo` ne contient que les lignes non cochées, rangées dans l'ordre de `AISLES` puis par `createdAt` ; `done` ne contient que les cochées, dans le même ordre. Exemple : `frais` (3), `legumes` (5), `legumes` (2) non cochées → ids `['l2', 'l5', 'f']` ; deux lignes cochées `legumes`/`frais` → `done` dans l'ordre `legumes`, `frais`.
  - Deux lignes identiques (`'2 oignons'`, rayon `legumes`) donnent une seule ligne de `todo` avec `ids` de longueur 2.
  - Une liste vide donne `{ todo: [], done: [] }` ; une liste toute cochée donne `todo: []`.
- [ ] **Step 2: Lancer** `npx vitest run src/shopping.test.ts` : échec (`splitShopping` n'existe pas).
- [ ] **Step 3: Implémenter `splitShopping`** en s'appuyant sur `mergeShopping`, qui sépare déjà cochées et non cochées ; le tri par rang dans `AISLES` est stable avec `createdAt`. Supprimer `groupByAisle`.
- [ ] **Step 4: Lancer** `npx vitest run src/shopping.test.ts` : passe.
- [ ] **Step 5: Icônes et couleurs.** Dans `Icons.tsx`, exporter `AISLE_ICONS: Record<AisleId, ReactElement>` (neuf icônes simples en trait, même style que les autres), `IconSearch` et `IconMore` (trois points verticaux). Créer `AisleDot.tsx` : un rond de 40 px avec l'icône du rayon, classe `aisle-dot a-<id>`. Dans `styles.css`, une variable `--a-<id>` par rayon dans les trois blocs de thème, choisie dans la palette du carnet, et le style de la pastille (fond plein, icône `--accent-ink` ou sombre selon le contraste).
- [ ] **Step 6: Réécrire `Shopping.tsx`** :
  - Une barre d'ajout `<form>` : un `input` (`type="text"`, `enterKeyHint="done"`, `aria-label="Article à ajouter"`, `placeholder="p. ex. 3 L de lait"`) avec `IconSearch` ; la soumission appelle `addShoppingItem(text)` (rayon deviné par le store) puis vide le champ ; texte vide ou d'espaces refusé. Plus de menu de rayon ni de bouton.
  - Liste `todo` : une ligne par `ShoppingRow` avec `AisleDot`, le texte, et à droite une case à cocher de 28 px avec `aria-label={text}` qui appelle `setShoppingChecked` sur tous les `ids`. Pas de titres de rayon, pas de nom de recette.
  - Section « coché récemment » (affichée seulement si `done` n'est pas vide) : en-tête avec un bouton ⋮ qui ouvre un petit menu local avec « Vider ce qui est coché (n) » (`clearCheckedShopping`) ; lignes grisées avec `AisleDot` atténuée et un bouton ⊕ (`aria-label="Remettre {texte} dans la liste"`) qui décoche tous les `ids`.
  - État vide (`todo` et `done` vides) : « La liste est vide. Choisis des plats pour la semaine, ou ajoute un article. » ; si seul `done` est rempli, afficher une ligne « Rien à acheter pour l'instant » au-dessus de la section.
  - Garder les bandeaux `shoppingStatus` (`denied`, `error`) et le toast « Enregistrement impossible. Réessaie. » en cas d'échec.
  - Retirer de `styles.css` les règles devenues inutiles (`.shop-add`, `select.shop-aisle`, `.shop-main`, `.shop-text small`) et ajouter celles de la nouvelle mise en page, lignes en pointillés comme avant.
- [ ] **Step 7: Vérifier.** `npm test` et `npm run build` passent. Lancer `npm run dev`, puis avec Playwright (Chrome est installé) ouvrir `http://localhost:5173/?demo` en 390×844, remplir `localStorage` `recettes-demo-shopping` avec des lignes de tous les rayons dont certaines cochées, recharger, et prendre une capture en thème clair et en thème sombre (`data-theme='dark'`). Contrôler : ordre des rayons, pastilles lisibles, cases accessibles au pouce, rien qui déborde.
- [ ] **Step 8: Commit** `git add src/shopping.ts src/shopping.test.ts src/components/AisleDot.tsx src/components/Icons.tsx src/pages/Shopping.tsx src/styles.css && git commit -m "Courses : liste façon Carrefour, pastilles par rayon, coché récemment"`

### Task 3: L'écran de la pastille (changer de rayon, supprimer)

**Files:**
- Create: `src/components/ShopItemSheet.tsx`
- Modify: `src/ui.tsx` (type `Overlay`), `src/App.tsx` (`renderOverlay`), `src/pages/Shopping.tsx`, `src/styles.css`

**Interfaces:**
- Consumes: `AisleDot`, `AISLES` ; `Sheet` (`src/components/Sheet.tsx`) ; `useStore()` (`shopping`, `setShoppingAisle`, `removeShoppingItem`) ; `useUi()` (`open`, `close`, `toast`).
- Produces: overlay `{ t: 'shopitem'; ids: string[] }` ; `<ShopItemSheet ids={string[]} />`.

- [ ] **Step 1: Ajouter** `| { t: 'shopitem'; ids: string[] }` au type `Overlay` et le cas correspondant dans `renderOverlay` (`key={`${i}-${o.ids.join()}`}`).
- [ ] **Step 2: Créer `ShopItemSheet`** avec `Sheet` : titre = texte de la première ligne trouvée dans `shopping` pour `ids[0]`. Corps : les neuf rayons dans l'ordre, chacun un bouton pleine largeur avec `AisleDot`, le libellé et `aria-pressed` pour le rayon actuel ; un appui appelle `setShoppingAisle` sur tous les `ids`, ferme l'écran. Pied : bouton `btn danger` « Supprimer » qui supprime tous les `ids` et ferme. Échec d'écriture : toast « Enregistrement impossible. Réessaie. », l'écran reste ouvert. Si aucune ligne de `ids` n'existe plus dans `shopping` (supprimée entre-temps), l'écran se ferme tout seul (`useEffect` + `ui.close()`).
- [ ] **Step 3: Brancher** la pastille de `Shopping.tsx` : un bouton (`aria-label="Rayon de {texte}"`) qui fait `ui.open({ t: 'shopitem', ids })`. Seule la pastille des lignes à acheter est cliquable ; celle des lignes cochées reste décorative.
- [ ] **Step 4: Styles** de la liste des rayons dans l'écran (lignes de 56 px, rayon actuel marqué), dans la logique du carnet.
- [ ] **Step 5: Vérifier.** `npm test` et `npm run build` passent. Avec Playwright en mode démo : appuyer sur une pastille, choisir « Maison », contrôler que la ligne change de place dans la liste ; rouvrir, supprimer, contrôler qu'elle disparaît ; sur deux lignes identiques fusionnées, changer le rayon et vérifier que les deux suivent (relire `localStorage`) ; supprimer la ligne dans `localStorage` pendant que l'écran est ouvert et vérifier qu'il se ferme. Prendre une capture de l'écran en thème clair et sombre.
- [ ] **Step 6: Commit** `git add src/components/ShopItemSheet.tsx src/ui.tsx src/App.tsx src/pages/Shopping.tsx src/styles.css && git commit -m "Courses : écran de la pastille (rayon, suppression)"`
- [ ] **Step 7: Vérification finale.** `git diff main --stat` ne touche ni `firestore.rules`, ni `src/backend/`, ni `src/store.tsx`. `npm test` et `npm run build` passent. Ne rien pousser ; le dire à Kora et lui proposer de pousser la branche et d'ouvrir la demande de fusion.
