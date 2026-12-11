# Vangogh · L'atelier

Un atelier de peinture en PWA pour adultes : on interprète des chefs-d'œuvre du domaine public avec la palette des maîtres et des outils de peinture expressifs.

## L'expérience

- **Galerie** : *La Nuit étoilée*, *Tournesols*, *La Chambre à Arles* (Van Gogh), *Sous la vague au large de Kanagawa* (Hokusai), ainsi qu'une toile libre. Chaque œuvre est un dessin au trait original, tracé en code « d'après » le tableau.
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
js/templates.js       dessins au trait et cartels
js/palettes.js        palettes de maîtres
sw.js                 service worker (cache hors ligne)
manifest.webmanifest  manifeste PWA
icons/                icônes
```

À chaque mise en ligne, changer `VERSION` dans `sw.js` pour que les appareils récupèrent la nouvelle version.
