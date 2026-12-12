// Les tableaux de l'atelier.
// Chaque tableau est préparé par tools/build_painting.py dans paintings/<id>/ ;
// les nuances sont numérotées du plus sombre au plus clair. Leurs noms évoquent
// la couleur, ils ne prétendent pas identifier les pigments.

export const PAINTINGS = [
  {
    id: 'nuit-etoilee',
    title: 'La Nuit étoilée',
    artist: 'Vincent van Gogh',
    date: 'juin 1889',
    medium: 'Huile sur toile, 73,7 × 92,1 cm',
    place: 'Museum of Modern Art, New York',
    credit: 'Reproduction : Wikimedia Commons, domaine public',
    text: "Interné à sa demande à l'asile Saint-Paul-de-Mausole, à Saint-Rémy-de-Provence, Van Gogh peint la vue de sa fenêtre telle qu'il l'a contemplée avant l'aube. Le village et le cyprès sont en partie recomposés de mémoire. Le ciel tourbillonne, les étoiles rayonnent en halos ; la flèche de l'église rappelle plutôt sa Hollande natale.",
    tip: "Suivez le sens des tourbillons avec la brosse : chez Van Gogh, la direction de la touche dessine autant que la couleur.",
    colors: [
      'Nuit de cyprès', 'Vert de cyprès', 'Bleu de Prusse', 'Outremer', 'Vert-de-gris', 'Bleu de cobalt',
      'Bleu ardoise', 'Bleu gris', 'Vert céladon', 'Jaune de chrome', 'Vert tilleul', 'Jaune citron',
    ],
    // Effets de lumière (coordonnées dans l'image de 1600 × 1280).
    effects: {
      sky: [[0, 0], [1600, 0], [1600, 700], [1200, 800], [900, 860], [600, 880], [0, 880]],
      skyExclude: [0, 1], // le cyprès, les collines sombres, le village
      swirls: [
        { x: 727, y: 440, r: 290, speed: 0.8 },
        { x: 1107, y: 587, r: 170, speed: 1.1 },
      ],
      bands: [
        {
          points: [[0, 755], [250, 770], [450, 775], [800, 750], [1050, 715], [1250, 660], [1420, 585], [1600, 505]],
          width: 60, wavelength: 55, speed: 2.2, strength: 1.1,
        },
      ],
      lights: [
        { kind: 'moon', x: 1440, y: 222, r: 170 },
        { kind: 'star', x: 150, y: 56, r: 62 },
        { kind: 'star', x: 355, y: 43, r: 36 },
        { kind: 'star', x: 538, y: 42, r: 44 },
        { kind: 'star', x: 653, y: 83, r: 40 },
        { kind: 'star', x: 973, y: 105, r: 62 },
        { kind: 'star', x: 363, y: 224, r: 62 },
        { kind: 'star', x: 1120, y: 292, r: 62 },
        { kind: 'star', x: 510, y: 418, r: 50 },
        { kind: 'star', x: 46, y: 584, r: 36 },
        { kind: 'star', x: 190, y: 616, r: 50 },
        { kind: 'star', x: 553, y: 677, r: 104 },
        { kind: 'window', x: 772, y: 1099, r: 14 },
        { kind: 'window', x: 1096, y: 1097, r: 14 },
        { kind: 'window', x: 1177, y: 1054, r: 14 },
        { kind: 'window', x: 968, y: 1184, r: 14 },
        { kind: 'window', x: 1268, y: 1111, r: 14 },
      ],
    },
  },
  {
    id: 'grande-jatte',
    title: "Un dimanche après-midi à l'île de la Grande Jatte",
    artist: 'Georges Seurat',
    date: '1884-1886',
    medium: 'Huile sur toile, 207,5 × 308,1 cm',
    place: 'Art Institute of Chicago',
    credit: 'Reproduction : Wikimedia Commons, domaine public',
    text: "Pendant deux ans, Seurat revient sur l'île de la Grande Jatte, dans la Seine aux portes de Paris, et multiplie croquis et études peintes. Dans l'atelier, il compose ce dimanche immobile, presque solennel. Il pose la couleur en petites touches pures, juxtaposées : c'est l'œil du spectateur qui les mélange. Le tableau fait scandale à la dernière exposition impressionniste, en 1886, et lance le néo-impressionnisme. La bordure peinte, ajoutée plus tard, n'est pas reprise ici.",
    tip: "Procédez par petites touches : de près, des points de couleur ; de loin, la lumière d'un après-midi d'été.",
    colors: [
      'Noir violacé', "Vert d'ombre", 'Bleu violet', 'Brun rosé', 'Vert sous-bois', 'Gris tourterelle', 'Orangé brique',
      'Vert olive', 'Rose poudré', 'Mastic', 'Vert-jaune soleil', 'Paille', 'Bleu de Seine', 'Blanc crème',
    ],
    // Effets de lumière (coordonnées dans l'image de 1600 × 1064).
    effects: {
      // La lumière vibre sur toute la toile, sauf dans les ombres les plus sombres.
      sky: [[0, 0], [1600, 0], [1600, 1064], [0, 1064]],
      skyExclude: [0, 1],
      shimmer: { speed: 0.7 },
      // Les vaguelettes de la Seine.
      bands: [
        { points: [[0, 250], [450, 245], [880, 235]], width: 28, wavelength: 38, speed: 1.6 },
        { points: [[0, 330], [250, 328], [480, 318]], width: 36, wavelength: 42, speed: 1.4 },
        { points: [[0, 430], [160, 425], [300, 405]], width: 40, wavelength: 46, speed: 1.5 },
        { points: [[0, 540], [90, 535], [170, 515]], width: 36, wavelength: 46, speed: 1.3 },
      ],
      lights: [
        { kind: 'glint', x: 132, y: 228, r: 16 },
        { kind: 'glint', x: 470, y: 218, r: 12 },
        { kind: 'glint', x: 205, y: 268, r: 12 },
        { kind: 'glint', x: 330, y: 255, r: 11 },
        { kind: 'glint', x: 640, y: 240, r: 11 },
        { kind: 'glint', x: 790, y: 236, r: 10 },
        { kind: 'glint', x: 60, y: 365, r: 14 },
        { kind: 'glint', x: 240, y: 345, r: 12 },
        { kind: 'glint', x: 150, y: 455, r: 14 },
        { kind: 'glint', x: 45, y: 560, r: 14 },
        { kind: 'glint', x: 30, y: 300, r: 12 },
        { kind: 'glint', x: 110, y: 610, r: 12 },
      ],
    },
  },
  {
    id: 'nouveau-ne',
    title: 'Le Nouveau-né',
    artist: 'Georges de La Tour',
    date: 'vers 1645-1648',
    medium: 'Huile sur toile, 76 × 91 cm',
    place: 'Musée des Beaux-Arts de Rennes',
    credit: 'Reproduction : Wikimedia Commons (Web Gallery of Art), domaine public',
    text: "Une jeune mère contemple son enfant emmailloté ; une femme plus âgée, la main levée, protège la flamme d'une bougie que l'on ne voit pas. Toute la lumière vient de cette source cachée. Peintre lorrain, La Tour simplifie les formes jusqu'à la géométrie et fait d'une scène quotidienne un moment de recueillement, peut-être une Nativité sans auréole. Tombé dans l'oubli, il n'a été redécouvert qu'au début du XXᵉ siècle.",
    tip: "Partez de la lumière : le lange, les visages, là où la bougie éclaire. Laissez ensuite la nuit gagner les bords.",
    colors: [
      'Ombre profonde', "Terre d'ombre", 'Brun garance', 'Sang-de-bœuf', 'Rouge de Venise',
      'Vermillon', 'Gris rosé', 'Ocre de chandelle', 'Chair dorée', 'Blanc de lange',
    ],
    // Effets de lumière (coordonnées dans l'image de 1600 × 1313) : la bougie cachée par la main.
    effects: {
      sky: [[0, 0], [1600, 0], [1600, 1313], [0, 1313]],
      skyExclude: [],
      shimmer: false,
      flames: [{ x: 695, y: 835, r: 420 }],
      lights: [{ kind: 'candle', x: 695, y: 835, r: 520 }],
    },
  },
];

export const paintingById = (id) => PAINTINGS.find((p) => p.id === id) || PAINTINGS[0];
