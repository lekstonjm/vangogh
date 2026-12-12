# Atelier — La Nuit étoilée (prototype 0.1)

Prototype PWA de coloriage basé sur l'image fournie dans la conversation.

## Prérequis
- Node.js 20 ou plus récent
- Un navigateur récent avec WebGL 2 et IndexedDB

## Lancer le projet
```bash
npm install
npm run dev
```
Ouvrir l'adresse locale affichée par Vite.

## Générer la version de production
```bash
npm run build
npm run preview
```

## Fonctionnement actuel
- Rendu du tableau avec un shader WebGL 2.
- Sélection d'une région contiguë par flood-fill sur la couleur du pixel touché.
- Palette de huit couleurs.
- Colorisation qui conserve une partie de la luminance et de la texture de l'image originale.
- Annuler / rétablir.
- Sauvegarde locale de la texture de couleur dans IndexedDB.
- Manifest et Service Worker pour l'installation PWA et le cache hors ligne.

## Limites connues du prototype
La sélection actuelle est une segmentation colorimétrique de proximité, pas encore un masque artistique détouré à la main. Les coups de pinceau peuvent créer de petites régions séparées et certaines zones peuvent fusionner si la sensibilité est trop élevée. Le curseur de sensibilité permet d'ajuster ce comportement.

La progression affichée est un indicateur provisoire basé sur le nombre d'actions de coloriage, et non sur une mesure réelle de la surface coloriée.

## Prochaine étape
Créer une carte de régions éditorialisée pour le ciel : spirale centrale, étoiles, halos et bandes de nuages, puis ajouter une prévisualisation de contour plus précise.
