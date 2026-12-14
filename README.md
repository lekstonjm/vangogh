# Vangogh — l'atelier des chefs-d'œuvre

Une application web (PWA) pour peindre par numéros sur l'esquisse au crayon d'un vrai tableau.

- Chaque zone numérotée correspond à une couleur du tableau.
- Le joueur choisit une couleur, puis passe le pinceau : le tableau original apparaît sous la brosse.
- Il peut aussi choisir une autre nuance. Le tableau apparaît alors teinté de cette couleur, en gardant sa lumière et ses coups de pinceau.
- Les numéros et le « guide débutant » aident à débuter ; on peut les masquer pour peindre librement.

Le jeu se joue dans les deux orientations, la toile en plein écran. Un seul menu (☰) regroupe la brosse, la gomme, les couleurs et les réglages. Des lumières vivantes animent discrètement les parties peintes : scintillement des étoiles, lune qui respire, vagues de ton dans les tourbillons (`js/lights.js`, décrites par tableau dans `js/catalog.js`).

Le travail est sauvegardé automatiquement sur l'appareil (IndexedDB). Le joueur peut annuler, rétablir ou gommer pour corriger.

## Tableaux

La galerie propose d'abord trois tableaux : *La Nuit étoilée*, *Le Nouveau-né* et *Le Chat blanc* (`base: true` dans `js/catalog.js`). Une fois les trois entièrement révélés, les autres apparaissent. La liste des tableaux révélés est gardée dans les préférences (`done`).

| Tableau | Source |
| --- | --- |
| Vincent van Gogh, *La Nuit étoilée* (1889) | Wikimedia Commons, `VanGogh-starry_night_ballance1.jpg`, domaine public |
| Georges Seurat, *Un dimanche après-midi à l'île de la Grande Jatte* (1884-1886) | Wikimedia Commons, `A_Sunday_on_La_Grande_Jatte,_Georges_Seurat,_1884.jpg`, domaine public (recadré sans la bordure peinte) |
| Georges de La Tour, *Le Nouveau-né* (vers 1645-1648) | Wikimedia Commons, `Georges_de_La_Tour_-_The_New-born_-_WGA12349.jpg`, domaine public |
| Pierre-Narcisse Guérin, *L'Aurore et Céphale* (1810) | Wikimedia Commons, `L'Aurore_et_Céphale_-_Pierre-Narcisse_Guérin_-_Musée_du_Louvre_Peintures_RF_513.jpg`, domaine public |
| Henri Matisse, *La Tristesse du roi* (1952) | Wikimedia Commons, `La_Tristesse_du_roi.jpg` ; domaine public en France depuis 2025 (Matisse est mort en 1954), statut à vérifier dans les autres pays |
| Pierre Bonnard, *Le Chat blanc* (1894) | Wikimedia Commons, `Le_Chat_blanc.jpg`, domaine public (recadré sans les bords nus du carton) |
| Henri Rousseau, *Les Joyeux Farceurs* (1906) | Wikimedia Commons, `Henri_Rousseau_-_The_Merry_Jesters.jpg`, domaine public (original de 611 × 796 px, débruité puis agrandi) |

## Œuf de Pâques

Une fois *Le Chat blanc* entièrement révélé, le chat cligne de l'œil. Le toucher
le fait « s'échapper » : une fenêtre affiche son QR code au format « chat d'ami »
du jeu [Chats Sauvages](https://lekstonjm.github.io/chats-sauvages/)
(`paintings/chat-blanc/chat-sauvage.svg`). Il suffit de le viser depuis
« Partir en chasse » pour le capturer (une fois par joueur). Le génome et l'URL
sont décrits dans `js/catalog.js` (`easterEgg`).

## Ajouter un tableau

```sh
pip install numpy scipy scikit-image pillow
python3 tools/build_painting.py source.jpg mon-tableau --colors 12 --segments 1400
```

Pour une peinture par points (Seurat), adoucir l'image avant l'esquisse : `--presmooth 1.6 --pencil 1.0 --shade 0.25` (réglages utilisés pour la Grande Jatte, avec `--colors 14 --segments 2200 --min-zone 0.0005`).

Pour un clair-obscur, fusionner les noirs trop proches : `--merge-de 8` (Le Nouveau-né : `--colors 14 --merge-de 8 --segments 800 --min-zone 0.0009 --presmooth 1.2 --pencil 0.9 --shade 0.18`).

Pour des dégradés lisses (ciels, nuages), arrondir les frontières des zones avec `--smooth 21` (L'Aurore et Céphale : `--width 1200 --colors 12 --merge-de 8 --segments 2200 --smooth 21 --min-zone 0.0006 --presmooth 0.8 --pencil 0.85 --shade 0.15`).

Pour une source basse définition aux noirs profonds, débruiter l'image avant (débruitage TV, puis agrandissement Lanczos) et adoucir les traits trop noirs avec `--floor 80` (Les Joyeux Farceurs : `--width 1200 --colors 12 --merge-de 8 --segments 1800 --min-zone 0.0006 --presmooth 1.2 --pencil 1.0 --shade 0.15 --floor 80`).

L'outil crée `paintings/mon-tableau/` avec les fichiers suivants :

- `painting.jpg` : l'œuvre ;
- `sketch.jpg` : l'esquisse au crayon ;
- `zones.png` : la carte des zones, avec l'identifiant de zone codé R + 256·G ;
- `data.json` : la palette numérotée et la position de chaque numéro.

Il reste à ajouter le tableau dans `js/catalog.js` (cartel, noms des couleurs, effets de lumière facultatifs), puis ses fichiers dans `sw.js`, et à incrémenter `VERSION`.

## Lancer en local

```sh
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000.

## Publication

À chaque push sur `main`, GitHub Actions publie le site sur GitHub Pages (`.github/workflows/pages.yml`).
