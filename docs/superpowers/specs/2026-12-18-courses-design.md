# Liste de courses et idées sans les plats de la semaine

Date : 2026-12-18. Validé par Kora dans la conversation.

## Pourquoi

Faire les courses de la semaine sans rouvrir chaque fiche, avec une liste que Kora et son conjoint voient tous les deux, rangée par rayon. Et ne plus se voir reproposer, dans les idées, des plats déjà choisis pour la semaine.

## Objectifs

- Les idées (tirage initial, « D'autres idées », ↻) n'incluent jamais un plat de « Cette semaine ».
- Un onglet « Courses » partagé entre les deux comptes, qui marche hors ligne comme le reste de l'appli.
- Choisir un plat pour la semaine ajoute ses ingrédients à la liste.
- Retirer un plat de la semaine retire ses lignes non cochées de la liste.
- Ajout à la main d'un article, avec rayon deviné ou choisi.
- Lignes rangées par rayon, cochables.

## Hors périmètre

- Additionner les quantités (deux lignes « farine » restent deux lignes).
- Classement des rayons par l'IA (pas de clé API, pas de réseau pour ça).
- Mettre à jour la liste quand on modifie les ingrédients d'une fiche déjà choisie.
- Exclure du fil les produits de base (sel, huile…) : ils arrivent comme les autres et on les supprime à la main.

## Contraintes

- Les ingrédients sont du texte libre, une ligne chacun, quantité d'abord ; beaucoup de recettes n'en ont pas (elles n'ajoutent rien).
- La liste doit être partagée : nouvelle collection Firestore `shopping`. Les règles Firestore ne sont pas dans le dépôt avec les adresses : Kora doit ajouter la règle de `firestore.rules` dans la console Firebase. À indiquer dans le README et à la livraison.
- Le mode démo (`?demo`) doit aussi gérer la liste (stockage local).
- Les quantités sont ajustées au nombre de personnes des réglages (`settings.servings`) à partir de celui de la fiche (`recipe.servings`), avec `scaleLine`.

## Approches

1. **Collection séparée `shopping` dans Firestore** (retenue) : un document par ligne. Partagée, hors ligne, simple à cocher et supprimer.
2. Liste stockée dans l'appareil seulement : plus simple, mais le conjoint ne la voit pas. Écartée.
3. Liste calculée à la volée à partir de `weekAt` des recettes : rien de nouveau à stocker, mais impossible d'ajouter à la main ni de cocher de façon partagée. Écartée.

## Conception

### Idées

`Ideas.tsx` passe à `pickIdeas` la liste des ids dont `weekAt > 0` en plus des ids affichés (`exclude`), au tirage et à chaque remplacement. Le tirage initial reste sans dépendance à `recipes` : un plat coché pendant qu'on regarde reste affiché.

### Données

Document `shopping/{id}` : `text` (ligne affichée), `aisle` (id de rayon), `recipeId` (vide si ajout manuel), `recipeName`, `checked` (booléen), `createdAt`.

Rayons : Fruits et légumes, Viandes et poissons, Frais, Épicerie, Boulangerie, Surgelés, Autre. Le rayon est deviné par mots-clés sur le texte normalisé (`norm`) dans `src/aisles.ts` ; sans correspondance, « Autre ». Le rayon d'une ligne peut être changé à la main.

### Comportement

- Choisir un plat (carte, fiche) : on supprime d'abord ses anciennes lignes non cochées, puis on ajoute ses lignes d'ingrédients mises à l'échelle. Les lignes cochées existantes restent.
- Retirer un plat de la semaine (carte, fiche, croix de « Cette semaine ») : ses lignes non cochées sont supprimées. « Tout vider » fait pareil pour tous les plats. L'annulation du toast remet plats et lignes.
- Marquer un plat comme fait : les lignes restent (déjà achetées ou à vider avec le reste).
- Onglet « Courses » : champ d'ajout en haut (texte + rayon, deviné au fil de la saisie), lignes groupées par rayon avec le nom du plat d'origine en discret, case à cocher, suppression d'une ligne, bouton « Vider ce qui est coché ». État vide expliqué.
- Centraliser « choisir / retirer de la semaine » dans le store (une fonction), pour que les trois endroits actuels appellent le même code.

### Code concerné

`src/types.ts` (type de ligne), `src/backend/types.ts`, `firebase.ts`, `demo.ts` (lecture et écriture des lignes), `src/store.tsx` (lignes + choix de la semaine), `src/aisles.ts` (nouveau), `src/pages/Shopping.tsx` (nouveau), `src/App.tsx` (onglet), `RecipeCard.tsx`, `RecipeSheet.tsx`, `WeekList.tsx`, `Ideas.tsx`, `styles.css`, `firestore.rules`, `README.md`.

## Laissé à celui qui construit

Mots-clés exacts des rayons, icône de l'onglet, mise en forme, regroupement de lignes identiques si c'est trivial.
