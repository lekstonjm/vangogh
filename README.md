# Vangogh · L'atelier

Un atelier de peinture en PWA pour adultes : on interprète des chefs-d'œuvre du domaine public avec la palette des maîtres et des outils de peinture expressifs.

## L'expérience

- **Recolorer le vrai tableau** : *La Nuit étoilée* est proposée telle que Van Gogh l'a peinte. On touche une zone (la grande spirale, la lune, le cyprès…) pour lui donner une autre couleur. La peinture se mêle au tableau en mode « couleur » : la lumière et les empâtements d'origine restent visibles. Les pinceaux recolorent à main levée, la gomme rend au tableau sa couleur, et un bouton à maintenir permet de revoir l'original. Le panneau compte les zones peintes, et certaines zones citent les lettres de Van Gogh à son frère Théo.
- **Galerie** : *La Nuit étoilée* au trait, *Tournesols*, *La Chambre à Arles* (Van Gogh), *Sous la vague au large de Kanagawa* (Hokusai), ainsi qu'une toile libre. Chaque œuvre est un dessin au trait original, tracé en code « d'après » le tableau.
- **Cartel de musée** : il suffit de toucher le titre. On y trouve l'artiste, la date, la technique, le lieu de conservation, un court texte et un conseil d'atelier.
- **Palettes de maîtres** : Van Gogh, Hokusai, Monet, Klimt et Vermeer, chacune accompagnée d'une note sur les pigments.
- **Outils** :
  - plume : le trait s'affine avec la vitesse ;
  - gouache ;
  - lavis : les couleurs se superposent par transparence ;
  - empâtement : une touche à poils, qui suit le geste ;
  - fusain ;
  - pot de peinture : remplit les zones délimitées par les contours ;
  - pipette ;
  - gomme.
- **Correction** : annuler et rétablir (60 gestes), gomme, et « Recommencer », qui peut lui aussi être annulé.
- **Sauvegarde** : le travail en cours est enregistré automatiquement après chaque geste, un par œuvre, dans IndexedDB.
- **Export** : la toile s'exporte en PNG, avec ou sans les contours.
- **Hors ligne** et installable sur ordinateur, tablette et téléphone. Le stylet est sensible à la pression.

Raccourcis clavier : `Ctrl+Z` annule, `Ctrl+Maj+Z` ou `Ctrl+Y` rétablit, `[` et `]` changent la taille. Une lettre par outil : `P` plume, `B` gouache, `L` lavis, `I` empâtement, `F` fusain, `G` pot, `K` pipette, `E` gomme.

## Ajouter ou ajuster un tableau

Un tableau se compose de deux éléments : une reproduction dans `images/` et une carte des zones dans `js/paintings/`. La carte est une liste de formes (polygones lissés, cercles, rectangles) dans les coordonnées de l'image. Chaque forme recouvre celles qui la précèdent. On la déclare ensuite dans `js/templates.js` avec `kind: 'painting'`.

Reproduction de *La Nuit étoilée* : fichier [VanGogh-starry_night_ballance1.jpg](https://commons.wikimedia.org/wiki/File:VanGogh-starry_night_ballance1.jpg) de Wikimedia Commons, œuvre du domaine public. Elle a été recadrée sur la toile et réduite à 1600 × 1280 px.

Le dossier `prototypes/chatgpt-nuit-etoilee/` conserve, pour mémoire, le prototype WebGL d'où vient l'idée de recolorer le tableau. Il ne fait pas partie de l'application.

## Lancer en local

Aucune dépendance ni étape de compilation. Il suffit d'un serveur statique, car les modules ES et le service worker ne fonctionnent pas en `file://` :

```sh
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

Pour la mise en ligne, n'importe quel hébergement statique en HTTPS convient (GitHub Pages, Netlify…). Tous les chemins sont relatifs.

## Structure

```
index.html            interface
css/style.css         styles (thème « salle de musée »)
js/app.js             état, gestes, galerie, export
js/brushes.js         les outils de peinture
js/fill.js            pot de peinture (remplissage par balayage)
js/history.js         annuler / rétablir (zones modifiées uniquement)
js/storage.js         sauvegarde IndexedDB et préférences
js/templates.js       œuvres : dessins au trait, tableaux et cartels
js/regions.js         carte des zones d'un tableau, remplissage, progression
js/paintings/         cartes des zones de chaque tableau
images/               reproductions des tableaux
js/palettes.js        palettes de maîtres
sw.js                 service worker (cache hors ligne)
manifest.webmanifest  manifeste PWA
icons/                icônes
```

À chaque mise en ligne, changer `VERSION` dans `sw.js` pour que les appareils récupèrent la nouvelle version.
