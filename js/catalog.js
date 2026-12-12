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
];

export const paintingById = (id) => PAINTINGS.find((p) => p.id === id) || PAINTINGS[0];
