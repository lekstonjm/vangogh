// Les tableaux de l'atelier.
// Chaque tableau est préparé par tools/build_painting.py dans paintings/<id>/ ;
// les nuances sont numérotées du plus sombre au plus clair. Leurs noms évoquent
// la couleur, ils ne prétendent pas identifier les pigments.

export const PAINTINGS = [
  {
    id: 'nuit-etoilee',
    base: true, // proposé d'emblée ; les autres se débloquent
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
    base: true, // proposé d'emblée ; les autres se débloquent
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
  {
    id: 'aurore-cephale',
    thumb: 'center 20%', // cadrage de la vignette dans la galerie
    title: "L'Aurore et Céphale",
    artist: 'Pierre-Narcisse Guérin',
    date: '1810',
    medium: 'Huile sur toile, 254 × 186 cm',
    place: 'Musée du Louvre, Paris',
    credit: 'Reproduction : Wikimedia Commons, domaine public',
    text: "Éprise du chasseur Céphale, l'Aurore l'enlève pendant son sommeil. Guérin saisit l'instant où la déesse, couronnée de fleurs, s'élève au-dessus de lui en semant des fleurs dans la nuit, tandis qu'un petit Amour soulève le voile. Au-dessus d'elle brille l'étoile du matin ; tout en bas, l'horizon rosit déjà. Peint dans les dernières années de l'Empire, le tableau marie la netteté néoclassique à une lumière douce et rêveuse qui annonce le romantisme.",
    tip: "Commencez par la lumière qui tombe des mains de l'Aurore, puis descendez vers les nuages et le dormeur : c'est le chemin que suit le regard.",
    colors: [
      'Nuit profonde', 'Bleu de minuit', 'Bleu de Prusse', "Gris d'orage", 'Bleu crépuscule', 'Gris ardoise',
      'Brun ombré', 'Bleu nuage', 'Bleu perle', 'Chair ombrée', 'Brume argentée', 'Blanc nacré',
    ],
    // Effets de lumière (coordonnées dans l'image de 1200 × 1528).
    effects: {
      sky: [[0, 0], [1200, 0], [1200, 1528], [0, 1528]],
      skyExclude: [6, 9], // les corps restent calmes
      shimmer: { speed: 0.5 },
      // Des ondes de lumière partent de l'étoile du matin.
      swirls: [{ x: 737, y: 136, r: 520, arms: 0, twist: 9, speed: 1 }],
      lights: [
        { kind: 'sparkle', x: 737, y: 136, r: 34 },
        { kind: 'sparkle', x: 107, y: 330, r: 12 },
        { kind: 'sparkle', x: 291, y: 227, r: 12 },
        { kind: 'sparkle', x: 538, y: 52, r: 12 },
        { kind: 'sparkle', x: 1079, y: 193, r: 11 },
        { kind: 'sparkle', x: 942, y: 48, r: 10 },
        { kind: 'sparkle', x: 148, y: 97, r: 10 },
        { kind: 'sparkle', x: 1041, y: 139, r: 10 },
        { kind: 'petals', x: 638, y: 98, r: 120, fall: 380, count: 8 },
        { kind: 'petals', x: 846, y: 165, r: 120, fall: 360, count: 8 },
        { kind: 'dawn', x: 150, y: 1320, r: 330 },
      ],
    },
  },
  {
    id: 'tristesse-roi',
    title: 'La Tristesse du roi',
    artist: 'Henri Matisse',
    date: '1952',
    medium: 'Papiers gouachés, découpés et collés sur toile, 292 × 386 cm',
    place: "Centre Pompidou, Musée national d'art moderne, Paris",
    credit: 'Reproduction : Wikimedia Commons ; œuvre dans le domaine public en France depuis 2025',
    text: "À plus de quatre-vingts ans, affaibli, Matisse ne peint presque plus : il « dessine dans la couleur » en découpant aux ciseaux des papiers qu'il a fait peindre à la gouache. La Tristesse du roi est l'une de ses dernières grandes compositions, et sans doute un ultime autoportrait. Au centre, une figure noire joue de la guitare ; autour d'elle, une odalisque verte et une danseuse, tandis que des feuilles jaunes, pétales ou pièces d'or, volent comme des souvenirs heureux. Le thème rappelle David jouant de la harpe pour consoler le roi Saül.",
    tip: "Ici, pas de dégradé : chaque forme est un papier découpé. Peignez chaque zone d'un geste franc, comme Matisse coupait aux ciseaux.",
    colors: [
      'Noir', 'Rose fuchsia', 'Bleu outremer', 'Gris de plomb', 'Rouge terre', 'Vert émeraude',
      'Bleu pervenche', 'Vert tilleul', 'Orangé', 'Jaune-vert', 'Blanc cassé', 'Jaune citron',
    ],
    // Effets de lumière (coordonnées dans l'image de 1600 × 1210).
    effects: {
      // Un souffle de lumière passe sur les feuilles jaunes, et seulement sur elles.
      sky: [[0, 0], [1600, 0], [1600, 1210], [0, 1210]],
      skyExclude: [0, 1, 2, 3, 4, 5, 6, 7, 10],
      shimmer: { speed: 1.6, amp: 1.4 },
      lights: [
        { kind: 'sound', x: 669, y: 595, r: 460, period: 2.4 },
        { kind: 'glint', x: 458, y: 217, r: 28 },
        { kind: 'glint', x: 500, y: 583, r: 28 },
        { kind: 'glint', x: 527, y: 800, r: 28 },
        { kind: 'glint', x: 686, y: 803, r: 28 },
        { kind: 'glint', x: 849, y: 709, r: 28 },
        { kind: 'glint', x: 826, y: 1022, r: 28 },
      ],
    },
  },
  {
    id: 'chat-blanc',
    base: true, // proposé d'emblée ; les autres se débloquent
    thumb: 'center 38%', // cadrage de la vignette dans la galerie
    title: 'Le Chat blanc',
    artist: 'Pierre Bonnard',
    date: '1894',
    medium: 'Huile sur carton, 51 × 33 cm',
    place: "Musée d'Orsay, Paris",
    credit: 'Reproduction : Wikimedia Commons, domaine public',
    text: "Un chat blanc s'étire, dos rond, pattes raides comme des échasses, la queue dressée en point d'interrogation. Membre du groupe des Nabis, nourri d'estampes japonaises, le jeune Bonnard déforme la silhouette avec humour pour saisir le geste plutôt que l'anatomie. Peinte sur carton, laissé visible par endroits, la scène tient de l'esquisse et du croquis pris sur le vif : toute la tendresse amusée du peintre pour les chats, qu'il ne cessera de peindre.",
    tip: "Gardez le chat pour la fin : peignez d'abord le feuillage et la terre, et le blanc ressortira d'autant mieux.",
    colors: ['Vert de lierre', "Brun d'écorce", "Terre d'ombre", 'Terre de Sienne', 'Bistre', 'Ocre rousse', 'Gris de lin', 'Blanc crème'],
    // Effets de lumière (coordonnées dans l'image de 1000 × 1594).
    effects: {
      // Le feuillage et la terre frémissent ; le chat reste calme.
      sky: [[0, 0], [1000, 0], [1000, 1594], [0, 1594]],
      skyExclude: [6, 7],
      shimmer: { speed: 0.8, amp: 0.7 },
      lights: [
        { kind: 'breath', x: 612, y: 700, r: 330, ry: 420, rate: 1.3 },
        { kind: 'dapples', x: 500, y: 1290, r: 420, ry: 220, count: 7, size: 70 },
        // Le chat cligne de l'œil… (indice de l'œuf de Pâques).
        { kind: 'glint', x: 470, y: 545, r: 16 },
      ],
    },
    // Œuf de Pâques : une fois le tableau révélé, toucher le chat le fait
    // s'échapper vers le jeu Chats Sauvages, sous forme de « chat d'ami ».
    easterEgg: {
      x: 612, y: 700, rx: 300, ry: 430,
      qr: 'paintings/chat-blanc/chat-sauvage.svg',
      url: 'https://lekstonjm.github.io/chats-sauvages/#c=CS1~vangogh~bonnard1894~Le%20Chat%20blanc~Pierre%20Bonnard~KKBBAAAABBAADDccGGVV--ggmmEENNAAmmmmZZ22WW55NN__ZZmm__JJ',
    },
  },
  {
    id: 'joyeux-farceurs',
    thumb: 'center 62%', // cadrage de la vignette dans la galerie
    title: 'Les Joyeux Farceurs',
    artist: 'Henri Rousseau',
    date: '1906',
    medium: 'Huile sur toile, 145,7 × 113,3 cm',
    place: 'Philadelphia Museum of Art',
    credit: 'Reproduction : Wikimedia Commons, domaine public',
    text: "Le Douanier Rousseau n'a jamais quitté la France : ses jungles naissent au Jardin des Plantes, dans les serres et les livres illustrés. Feuille par feuille, il superpose des dizaines de verts, découpés net comme dans un herbier. Au cœur de ce décor luxuriant, une bande de singes s'amuse avec une bouteille de lait et un gratte-dos renversés, sous le regard d'un oiseau blanc perché sur sa branche. Moqué de son vivant pour sa naïveté, Rousseau fut admiré par Picasso et par les surréalistes.",
    tip: "Rousseau peignait vert par vert, du plus sombre au plus clair. Faites comme lui : remplissez d'abord les fonds foncés, puis posez les feuilles claires par-dessus.",
    colors: [
      'Noir de fumée', 'Vert sombre', "Terre d'ombre", 'Vert de vessie', 'Vert de fougère', 'Rouille',
      'Vert olive', 'Vert de feuille', 'Ocre doré', 'Vert tilleul', 'Blanc cassé', 'Bleu de ciel',
    ],
    // Effets de lumière (coordonnées dans l'image de 1200 × 1567).
    effects: {
      // Tout le feuillage frémit ; les singes, l'oiseau, la fleur et le ciel restent calmes.
      sky: [[0, 0], [1200, 0], [1200, 1567], [0, 1567]],
      skyExclude: [0, 2, 5, 10, 11],
      shimmer: { speed: 1.1, amp: 0.9 },
      lights: [
        // Le jour perce par la trouée du ciel et des taches de soleil glissent sur les feuilles.
        { kind: 'dawn', x: 800, y: 90, r: 300 },
        { kind: 'dapples', x: 600, y: 560, r: 480, ry: 380, count: 8, size: 60 },
        // La grande fleur blanche respire doucement.
        { kind: 'breath', x: 160, y: 810, r: 70, ry: 120, rate: 0.9 },
        // Les singes farceurs clignent des yeux.
        { kind: 'glint', x: 985, y: 1297, r: 9 },
        { kind: 'glint', x: 1017, y: 1297, r: 9 },
        { kind: 'glint', x: 645, y: 1112, r: 9 },
      ],
    },
  },
];

// Les trois tableaux de départ, puis ceux qui se débloquent quand ils sont tous révélés.
export const BASE = PAINTINGS.filter((p) => p.base);
export const BONUS = PAINTINGS.filter((p) => !p.base);

export const paintingById = (id) => PAINTINGS.find((p) => p.id === id) || PAINTINGS[0];
