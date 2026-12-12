// Carte des zones de « La Nuit étoilée » (image 1600 × 1280).
// Les zones sont peintes dans l'ordre : chacune recouvre les précédentes.
// Formes : poly (contour lissé), circle, rects ; « cut » retire une forme.

const star = (n, name, x, y, halo, core, note) => [
  { id: `etoile-${n}-halo`, name: `${name} · halo`, shape: { type: 'circle', x, y, r: halo }, note },
  { id: `etoile-${n}`, name, shape: { type: 'circle', x, y, r: core }, note },
];

export const REGIONS = [
  {
    id: 'ciel-bas',
    name: 'Le ciel profond',
    shape: { type: 'rect', x: 0, y: 0, w: 1600, h: 1280 },
  },
  {
    id: 'ciel-haut',
    name: 'Le haut du ciel',
    shape: { type: 'poly', pts: [[-40, -40], [1640, -40], [1640, 470], [1500, 450], [1300, 400], [1200, 300], [1060, 170], [900, 150], [700, 170], [520, 230], [430, 300], [300, 330], [150, 290], [-40, 250]] },
  },
  {
    id: 'courant-gauche',
    name: 'Le courant du soir',
    shape: { type: 'poly', pts: [[-40, 680], [120, 690], [300, 740], [480, 770], [700, 770], [880, 790], [960, 830], [820, 870], [560, 860], [300, 840], [120, 820], [-40, 830]] },
  },
  {
    id: 'courant-droit',
    name: 'Le courant lumineux',
    note: "Une traînée de lumière traverse le ciel : la Voie lactée, peut-être, ou les nuées de l'aube.",
    shape: { type: 'poly', pts: [[820, 810], [1000, 760], [1180, 660], [1330, 560], [1480, 500], [1640, 440], [1640, 640], [1520, 650], [1440, 690], [1360, 760], [1220, 800], [1050, 830], [880, 840]] },
  },
  {
    id: 'grande-spirale',
    name: 'La grande spirale',
    note: "Le cœur du tableau : deux tourbillons enlacés, peints d'un geste continu.",
    shape: { type: 'poly', pts: [[580, 330], [700, 260], [860, 250], [990, 320], [1040, 430], [1010, 540], [920, 620], [800, 650], [680, 610], [590, 520], [560, 420]] },
  },
  {
    id: 'petite-spirale',
    name: 'La petite spirale',
    shape: { type: 'poly', pts: [[1000, 560], [1060, 500], [1160, 490], [1250, 540], [1280, 620], [1230, 690], [1130, 710], [1040, 680], [995, 620]] },
  },
  ...star(1, 'Étoile du coin', 150, 55, 75, 28),
  ...star(2, 'Petite étoile bleue', 355, 40, 48, 17),
  ...star(3, 'Étoile du zénith', 540, 45, 55, 18),
  ...star(4, 'Étoile voisine', 650, 75, 48, 16),
  ...star(5, 'Étoile du haut', 965, 105, 75, 24),
  ...star(6, 'Étoile près du cyprès', 360, 215, 62, 24),
  ...star(7, 'Étoile de droite', 1130, 295, 75, 26),
  ...star(8, 'Étoile du milieu', 510, 415, 48, 17),
  ...star(9, 'Étoile pâle', 45, 580, 48, 17),
  ...star(10, 'Étoile de gauche', 195, 610, 58, 22),
  ...star(11, "L'étoile du matin", 552, 682, 110, 32,
    "« Ce matin j'ai vu la campagne de ma fenêtre longtemps avant le lever du soleil, avec rien que l'étoile du matin, laquelle paraissait très grande. » Lettre à Théo, début juin 1889. Il s'agit de Vénus."),
  {
    id: 'lune-halo',
    name: 'Le halo de la lune',
    shape: { type: 'circle', x: 1430, y: 222, r: 175 },
  },
  {
    id: 'clair-de-lune',
    name: 'Le clair de lune',
    shape: { type: 'circle', x: 1452, y: 215, r: 125 },
  },
  {
    id: 'croissant',
    name: 'Le croissant de lune',
    shape: { type: 'circle', x: 1455, y: 222, r: 88 },
    cut: { type: 'circle', x: 1486, y: 204, r: 66 },
  },
  {
    id: 'cretes',
    name: 'La crête des Alpilles',
    note: 'Les Alpilles, petit massif au sud de Saint-Rémy, que Van Gogh voyait depuis sa chambre.',
    shape: { type: 'poly', pts: [[1000, 800], [1150, 790], [1300, 740], [1400, 700], [1460, 650], [1540, 640], [1640, 650], [1640, 790], [1450, 800], [1250, 840], [1100, 850]] },
  },
  {
    id: 'montagnes',
    name: 'Les montagnes',
    shape: { type: 'poly', pts: [[560, 940], [640, 900], [760, 860], [880, 820], [1000, 800], [1150, 810], [1300, 790], [1450, 785], [1640, 780], [1640, 930], [1300, 930], [1000, 950], [800, 960], [620, 975]] },
  },
  {
    id: 'colline',
    name: 'La colline de gauche',
    shape: { type: 'poly', pts: [[-40, 910], [100, 885], [220, 900], [400, 930], [600, 940], [640, 1100], [-40, 1100]] },
  },
  {
    id: 'village',
    name: 'Le village',
    note: "Saint-Rémy-de-Provence, recomposé de mémoire : les maisons dorment, quelques fenêtres veillent.",
    shape: { type: 'poly', pts: [[600, 1010], [800, 995], [1000, 990], [1200, 985], [1400, 990], [1640, 990], [1640, 1320], [600, 1320]] },
  },
  {
    id: 'bosquets',
    name: 'Les bosquets',
    shape: { type: 'poly', pts: [[700, 960], [800, 940], [950, 930], [1150, 905], [1350, 900], [1500, 895], [1640, 900], [1640, 1010], [1420, 1010], [1200, 1005], [950, 1015], [760, 1010]] },
  },
  {
    id: 'arbres-droite',
    name: 'Les arbres du bourg',
    shape: { type: 'poly', pts: [[1440, 1070], [1520, 1050], [1600, 1070], [1640, 1150], [1640, 1320], [1450, 1320], [1420, 1200]] },
  },
  {
    id: 'toit-rouge',
    name: 'Le toit rouge',
    shape: { type: 'poly', pts: [[680, 1075], [730, 1065], [735, 1105], [685, 1112]], smooth: false },
  },
  {
    id: 'eglise',
    name: "L'église",
    shape: { type: 'poly', pts: [[795, 1135], [800, 1085], [845, 1030], [878, 1065], [888, 1005], [930, 1005], [945, 1060], [950, 1135]], smooth: false },
  },
  {
    id: 'clocher',
    name: 'Le clocher',
    note: "Sa flèche effilée évoque davantage les églises des Pays-Bas, le pays natal du peintre, que celles de Provence.",
    shape: { type: 'poly', pts: [[890, 1008], [906, 845], [924, 1008]], smooth: false },
  },
  {
    id: 'fenetres',
    name: 'Les fenêtres allumées',
    shape: {
      type: 'rects',
      rects: [[762, 1088, 20, 18], [1160, 1038, 26, 18], [1094, 1080, 22, 16], [957, 1180, 22, 26], [1300, 1093, 30, 14], [1535, 1100, 22, 14], [1430, 1046, 18, 14], [858, 1098, 16, 18]],
    },
  },
  {
    id: 'buissons',
    name: 'Les buissons',
    shape: { type: 'poly', pts: [[-40, 1130], [80, 1110], [170, 1130], [210, 1320], [-40, 1320]] },
  },
  {
    id: 'cypres',
    name: 'Le cyprès',
    note: "« Les cyprès me préoccupent toujours […] C'est beau comme lignes et comme proportions comme un obélisque égyptien. » Lettre à Théo, juin 1889.",
    shape: {
      type: 'poly',
      smooth: false,
      pts: [
        [185, 1290], [176, 1150], [192, 1020], [212, 900], [222, 800], [226, 700], [222, 560], [226, 410], [242, 520],
        [258, 560], [270, 450], [284, 330], [279, 230], [285, 140], [297, 62], [310, 150], [306, 250], [321, 360],
        [345, 470], [364, 580], [375, 680], [395, 760], [410, 742], [425, 800], [446, 800], [470, 742], [495, 840],
        [540, 880], [572, 930], [602, 1000], [632, 1070], [690, 1040], [668, 1120], [702, 1200], [742, 1290],
      ],
    },
  },
];
