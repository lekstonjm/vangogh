// Dessins au trait « d'après » des œuvres du domaine public, tracés en code
// dans l'espace logique 1600 × 1200. Chaque forme peut masquer les traits
// déjà dessinés derrière elle (occlusion), ce qui produit des zones fermées
// propres au pot de peinture.
import { rng } from './config.js';
import { REGIONS as NUIT_ETOILEE } from './paintings/nuit-etoilee.js';

const INK = '#2a211b';

function setup(ctx, width = 4.5) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
}

// Forme fermée : efface ce qui est derrière, puis trace son contour.
function shape(ctx, build, occlude = true) {
  ctx.beginPath();
  build(ctx);
  ctx.closePath();
  if (occlude) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fill();
    ctx.restore();
  }
  ctx.stroke();
}

function line(ctx, build) {
  ctx.beginPath();
  build(ctx);
  ctx.stroke();
}

const poly = (pts) => (c) => {
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
};
const circle = (x, y, r) => (c) => c.arc(x, y, r, 0, Math.PI * 2);
const ellipse = (x, y, rx, ry, rot = 0) => (c) => c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);

function spiral(ctx, cx, cy, r0, turns, start = 0) {
  ctx.beginPath();
  const steps = Math.round(turns * 90);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = start + t * turns * Math.PI * 2;
    const r = r0 * (1 - t * 0.85);
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r * 0.8;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.stroke();
}

/* ------------------------------------------------------------------ */
/* La Nuit étoilée                                                      */
/* ------------------------------------------------------------------ */
function drawStarryNight(ctx) {
  setup(ctx);
  // Les grands courants du ciel
  line(ctx, (c) => { c.moveTo(-20, 560); c.bezierCurveTo(200, 470, 420, 640, 640, 560); c.bezierCurveTo(860, 480, 1020, 470, 1200, 560); c.bezierCurveTo(1350, 630, 1480, 580, 1620, 500); });
  line(ctx, (c) => { c.moveTo(-20, 650); c.bezierCurveTo(220, 560, 440, 730, 660, 650); c.bezierCurveTo(880, 570, 1040, 570, 1220, 650); c.bezierCurveTo(1370, 710, 1490, 670, 1620, 600); });
  line(ctx, (c) => { c.moveTo(380, 300); c.bezierCurveTo(470, 250, 520, 320, 600, 300); });
  line(ctx, (c) => { c.moveTo(1150, 420); c.bezierCurveTo(1230, 380, 1290, 440, 1380, 400); });
  spiral(ctx, 800, 360, 170, 2.1, Math.PI);
  spiral(ctx, 1010, 600, 70, 1.6, 0);

  // Étoiles et leurs halos
  const stars = [[520, 180, 28], [1000, 150, 26], [1170, 300, 24], [470, 420, 22], [1290, 470, 20], [650, 110, 18], [180, 300, 24]];
  for (const [x, y, r] of stars) {
    shape(ctx, circle(x, y, r * 2.6));
    shape(ctx, circle(x, y, r * 1.7), false);
    shape(ctx, circle(x, y, r), false);
  }
  // Lune
  shape(ctx, circle(1400, 190, 150));
  shape(ctx, circle(1400, 190, 105), false);
  shape(ctx, circle(1400, 190, 68), false);
  line(ctx, (c) => { c.arc(1428, 172, 58, Math.PI * 0.62, Math.PI * 1.62); });

  // Collines au loin puis plus proches
  shape(ctx, (c) => { c.moveTo(-20, 800); c.bezierCurveTo(250, 700, 450, 770, 650, 730); c.bezierCurveTo(850, 690, 1100, 640, 1300, 700); c.bezierCurveTo(1450, 740, 1550, 690, 1620, 680); c.lineTo(1620, 1220); c.lineTo(-20, 1220); });
  shape(ctx, (c) => { c.moveTo(-20, 900); c.bezierCurveTo(300, 860, 600, 905, 900, 875); c.bezierCurveTo(1150, 850, 1400, 845, 1620, 885); c.lineTo(1620, 1220); c.lineTo(-20, 1220); });

  // Le village
  const houses = [
    [560, 930, 90, 60], [680, 915, 70, 55], [780, 940, 95, 62], [1080, 930, 90, 60], [1190, 915, 70, 50],
    [1290, 935, 95, 60], [1420, 920, 75, 55], [620, 1020, 110, 70], [770, 1040, 90, 60], [1020, 1035, 80, 60],
    [1130, 1015, 110, 70], [1280, 1030, 90, 60], [1400, 1010, 105, 70], [520, 1120, 100, 60], [680, 1125, 120, 70],
    [880, 1120, 95, 60], [1050, 1130, 110, 65], [1230, 1120, 100, 65], [1420, 1115, 120, 70],
  ].sort((a, b) => a[1] - b[1]);

  // L'église, sa flèche dépasse les collines
  shape(ctx, poly([[935, 960], [935, 860], [960, 860], [985, 650], [1010, 860], [1035, 860], [1035, 960]]));
  shape(ctx, poly([[880, 1010], [880, 930], [1060, 930], [1060, 1010]]));

  for (const [x, y, w, h] of houses) {
    shape(ctx, poly([[x - 8, y], [x + w / 2, y - h * 0.55], [x + w + 8, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]));
    line(ctx, (c) => { c.moveTo(x, y); c.lineTo(x + w, y); });
    ctx.lineWidth = 3;
    shape(ctx, (c) => c.rect(x + w / 2 - 9, y + h * 0.3, 18, 18), false);
    ctx.lineWidth = 4.5;
  }

  // Le cyprès, au premier plan
  shape(ctx, (c) => {
    c.moveTo(150, 1220);
    c.bezierCurveTo(110, 1000, 230, 880, 200, 700);
    c.bezierCurveTo(175, 540, 280, 420, 260, 260);
    c.bezierCurveTo(255, 190, 290, 130, 310, 70);
    c.bezierCurveTo(340, 150, 360, 220, 350, 320);
    c.bezierCurveTo(390, 460, 330, 600, 390, 760);
    c.bezierCurveTo(440, 900, 370, 1060, 450, 1220);
  });
  line(ctx, (c) => { c.moveTo(300, 140); c.bezierCurveTo(280, 330, 330, 480, 280, 640); c.bezierCurveTo(250, 760, 320, 900, 260, 1080); });
  line(ctx, (c) => { c.moveTo(330, 330); c.bezierCurveTo(350, 480, 300, 600, 350, 780); c.bezierCurveTo(380, 900, 330, 1000, 380, 1150); });
}

/* ------------------------------------------------------------------ */
/* Tournesols                                                           */
/* ------------------------------------------------------------------ */
function flower(ctx, cx, cy, r, n, len, seed) {
  const rand = rng(seed);
  const rot = rand() * Math.PI;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    const d = Math.PI / n;
    const L = len * (0.75 + rand() * 0.5);
    const tipA = a + (rand() - 0.5) * d * 0.8;
    const b1 = [cx + Math.cos(a - d) * r, cy + Math.sin(a - d) * r];
    const b2 = [cx + Math.cos(a + d) * r, cy + Math.sin(a + d) * r];
    const tip = [cx + Math.cos(tipA) * (r + L), cy + Math.sin(tipA) * (r + L)];
    const c1 = [cx + Math.cos(a - d * 1.1) * (r + L * 0.6), cy + Math.sin(a - d * 1.1) * (r + L * 0.6)];
    const c2 = [cx + Math.cos(a + d * 1.1) * (r + L * 0.6), cy + Math.sin(a + d * 1.1) * (r + L * 0.6)];
    if (i === 0) ctx.moveTo(b1[0], b1[1]);
    ctx.quadraticCurveTo(c1[0], c1[1], tip[0], tip[1]);
    ctx.quadraticCurveTo(c2[0], c2[1], b2[0], b2[1]);
  }
  ctx.closePath();
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fill();
  ctx.restore();
  ctx.stroke();
  // Les rayons entre les pétales
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2 + Math.PI / n;
    line(ctx, (c) => { c.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); c.lineTo(cx + Math.cos(a) * (r + len * 0.22), cy + Math.sin(a) * (r + len * 0.22)); });
  }
  shape(ctx, circle(cx, cy, r));
  shape(ctx, circle(cx, cy, r * 0.55), false);
}

function drawSunflowers(ctx) {
  setup(ctx);
  // Le mur et la table
  line(ctx, (c) => { c.moveTo(-20, 880); c.lineTo(1620, 880); });
  line(ctx, (c) => { c.moveTo(-20, 905); c.lineTo(1620, 905); });

  const heads = [
    [600, 300, 62, 16, 95, 1], [830, 220, 70, 18, 100, 2], [1040, 320, 60, 15, 90, 3], [470, 520, 55, 14, 80, 4],
    [1170, 540, 52, 14, 80, 5], [720, 470, 66, 17, 95, 6], [960, 560, 58, 15, 85, 7], [560, 720, 40, 12, 60, 8],
    [1080, 760, 38, 11, 55, 9],
  ];
  // Tiges, vers le col du vase
  heads.forEach(([x, y, r], i) => {
    const nx = 740 + (i / heads.length) * 120;
    line(ctx, (c) => { c.moveTo(x, y + r * 0.5); c.quadraticCurveTo((x + nx) / 2 + (i % 2 ? 40 : -40), (y + 640) / 2, nx, 660); });
  });
  // Le vase
  shape(ctx, (c) => {
    c.moveTo(720, 650);
    c.bezierCurveTo(700, 710, 620, 750, 640, 840);
    c.bezierCurveTo(660, 940, 700, 990, 720, 1010);
    c.lineTo(880, 1010);
    c.bezierCurveTo(900, 990, 940, 940, 960, 840);
    c.bezierCurveTo(980, 750, 900, 710, 880, 650);
  });
  shape(ctx, ellipse(800, 650, 82, 18));
  line(ctx, (c) => { c.moveTo(643, 820); c.quadraticCurveTo(800, 860, 957, 820); });
  // Feuilles
  shape(ctx, (c) => { c.moveTo(735, 655); c.bezierCurveTo(640, 600, 560, 640, 500, 700); c.bezierCurveTo(580, 700, 660, 700, 735, 655); });
  line(ctx, (c) => { c.moveTo(730, 657); c.quadraticCurveTo(620, 660, 510, 698); });
  shape(ctx, (c) => { c.moveTo(865, 655); c.bezierCurveTo(940, 590, 1040, 600, 1110, 640); c.bezierCurveTo(1030, 680, 950, 690, 865, 655); });
  line(ctx, (c) => { c.moveTo(870, 656); c.quadraticCurveTo(990, 640, 1100, 642); });
  // Les fleurs, de l'arrière vers l'avant
  for (const [x, y, r, n, len, seed] of heads) flower(ctx, x, y, r, n, len, seed);
  // Fleur fanée posée sur la table
  line(ctx, (c) => { c.moveTo(1240, 905); c.quadraticCurveTo(1330, 925, 1430, 960); });
  flower(ctx, 1200, 885, 30, 12, 42, 11);
}

/* ------------------------------------------------------------------ */
/* La Grande Vague                                                      */
/* ------------------------------------------------------------------ */
function scallops(ctx, pts, r) {
  // Petites griffes d'écume le long d'une suite de points
  for (const [x, y, a] of pts) {
    line(ctx, (c) => { c.arc(x, y, r, a, a + Math.PI * 1.3); });
  }
}

function drawGreatWave(ctx) {
  setup(ctx);
  // Nuages
  shape(ctx, (c) => { c.moveTo(980, 230); c.bezierCurveTo(1100, 170, 1320, 170, 1480, 230); c.bezierCurveTo(1320, 260, 1110, 260, 980, 230); });
  shape(ctx, (c) => { c.moveTo(1100, 330); c.bezierCurveTo(1250, 290, 1450, 300, 1580, 340); c.bezierCurveTo(1430, 365, 1240, 365, 1100, 330); });
  // Horizon et mont Fuji
  line(ctx, (c) => { c.moveTo(700, 900); c.lineTo(1620, 900); });
  shape(ctx, poly([[880, 905], [1010, 770], [1060, 770], [1190, 905]]));
  line(ctx, (c) => {
    c.moveTo(965, 815);
    c.lineTo(990, 840); c.lineTo(1010, 815); c.lineTo(1030, 845); c.lineTo(1050, 812); c.lineTo(1075, 840); c.lineTo(1105, 815);
  });
  // Petite vague à droite
  shape(ctx, (c) => {
    c.moveTo(900, 1220);
    c.lineTo(900, 1090);
    c.bezierCurveTo(1060, 900, 1300, 850, 1480, 930);
    c.bezierCurveTo(1430, 915, 1390, 940, 1410, 985);
    c.bezierCurveTo(1480, 1000, 1550, 1030, 1620, 1050);
    c.lineTo(1620, 1220);
  });
  line(ctx, (c) => { c.moveTo(960, 1110); c.bezierCurveTo(1100, 960, 1280, 920, 1420, 960); });
  // Barque de droite
  shape(ctx, (c) => { c.moveTo(1000, 1000); c.bezierCurveTo(1150, 1050, 1350, 1040, 1520, 980); c.bezierCurveTo(1350, 1010, 1150, 1015, 1000, 1000); });

  // La grande vague
  shape(ctx, (c) => {
    c.moveTo(-20, 1060);
    c.bezierCurveTo(40, 700, 230, 380, 480, 270);
    c.bezierCurveTo(640, 200, 800, 250, 840, 400);
    c.bezierCurveTo(780, 340, 680, 330, 620, 400);
    c.bezierCurveTo(570, 460, 590, 540, 660, 560);
    c.bezierCurveTo(560, 600, 430, 650, 390, 800);
    c.bezierCurveTo(360, 900, 400, 1000, 520, 1100);
    c.bezierCurveTo(650, 1050, 800, 1060, 920, 1120);
    c.lineTo(920, 1220);
    c.lineTo(-20, 1220);
  });
  // Les bandes intérieures
  line(ctx, (c) => { c.moveTo(60, 1080); c.bezierCurveTo(100, 760, 260, 460, 470, 350); c.bezierCurveTo(580, 290, 700, 280, 780, 340); });
  line(ctx, (c) => { c.moveTo(150, 1100); c.bezierCurveTo(180, 820, 300, 560, 480, 450); c.bezierCurveTo(530, 420, 570, 420, 600, 430); });
  line(ctx, (c) => { c.moveTo(250, 1130); c.bezierCurveTo(260, 900, 330, 700, 470, 600); c.bezierCurveTo(520, 570, 570, 560, 610, 555); });
  // Écume
  scallops(ctx, [[830, 430, 0.2], [795, 470, 0.4], [760, 500, 0.6], [715, 525, 0.9], [670, 545, 1.2], [600, 590, 1.5], [540, 620, 1.6], [480, 655, 1.7]], 18);
  scallops(ctx, [[700, 1050, -2.5], [760, 1040, -2.6], [820, 1055, -2.4], [600, 1060, -2.8], [540, 1080, -2.9]], 14);
  // Barque sous la vague, avec ses rameurs
  shape(ctx, (c) => { c.moveTo(180, 900); c.bezierCurveTo(380, 980, 640, 975, 850, 890); c.bezierCurveTo(640, 935, 380, 940, 180, 900); });
  for (let i = 0; i < 7; i++) shape(ctx, circle(300 + i * 70, 905 + Math.sin(i / 2) * 6, 12));
  // Cartouches du titre et de la signature
  ctx.lineWidth = 4;
  shape(ctx, (c) => c.rect(70, 70, 90, 320));
  shape(ctx, (c) => c.rect(180, 70, 70, 220));
}

/* ------------------------------------------------------------------ */
/* La Chambre                                                           */
/* ------------------------------------------------------------------ */
function drawBedroom(ctx) {
  setup(ctx);
  // Les murs et le sol, en perspective
  shape(ctx, (c) => c.rect(520, 260, 560, 440), false);
  line(ctx, (c) => { c.moveTo(520, 260); c.lineTo(200, -20); });
  line(ctx, (c) => { c.moveTo(1080, 260); c.lineTo(1400, -20); });
  line(ctx, (c) => { c.moveTo(520, 700); c.lineTo(104, 1220); });
  line(ctx, (c) => { c.moveTo(1080, 700); c.lineTo(1496, 1220); });
  const vp = [800, 480];
  for (const x of [620, 720, 820, 920, 1020]) {
    const t = (1220 - vp[1]) / (700 - vp[1]);
    line(ctx, (c) => { c.moveTo(x, 700); c.lineTo(vp[0] + (x - vp[0]) * t, 1220); });
  }
  // Fenêtre et volets
  shape(ctx, (c) => c.rect(700, 320, 200, 250));
  line(ctx, (c) => { c.moveTo(800, 320); c.lineTo(800, 570); c.moveTo(700, 430); c.lineTo(900, 430); });
  shape(ctx, poly([[640, 335], [700, 320], [700, 570], [640, 560]]));
  // Miroir et tableaux
  shape(ctx, (c) => c.rect(580, 330, 60, 85));
  shape(ctx, poly([[1140, 290], [1260, 235], [1260, 410], [1140, 445]]));
  shape(ctx, poly([[1300, 215], [1400, 170], [1400, 340], [1300, 375]]));
  shape(ctx, (c) => c.rect(940, 300, 80, 100));
  // Porte du mur de gauche
  shape(ctx, poly([[300, 330], [430, 395], [430, 812], [300, 975]]));
  line(ctx, (c) => { c.arc(405, 620, 6, 0, Math.PI * 2); });

  // Le lit
  shape(ctx, (c) => { c.moveTo(870, 705); c.lineTo(870, 470); c.bezierCurveTo(930, 430, 1010, 430, 1070, 460); c.lineTo(1070, 700); });
  shape(ctx, poly([[850, 640], [905, 980], [905, 1080], [850, 720]]));
  shape(ctx, poly([[850, 640], [1075, 630], [1310, 925], [905, 980]]));
  shape(ctx, poly([[905, 980], [1310, 925], [1310, 1075], [905, 1135]]));
  shape(ctx, ellipse(925, 660, 52, 22, -0.05));
  shape(ctx, ellipse(1025, 655, 52, 22, -0.05));
  line(ctx, (c) => { c.moveTo(871, 770); c.quadraticCurveTo(1030, 800, 1186, 770); });

  // La table et la cuvette
  line(ctx, (c) => { c.moveTo(440, 760); c.lineTo(445, 900); c.moveTo(605, 740); c.lineTo(608, 870); c.moveTo(585, 715); c.lineTo(585, 830); });
  shape(ctx, poly([[420, 720], [590, 705], [620, 745], [430, 765]]));
  shape(ctx, ellipse(515, 722, 50, 13));
  shape(ctx, (c) => { c.moveTo(480, 700); c.bezierCurveTo(470, 660, 490, 630, 505, 625); c.lineTo(525, 625); c.bezierCurveTo(540, 630, 560, 660, 550, 700); });

  // Chaise du fond
  const chair = (s, ox, oy) => {
    const P = (x, y) => [ox + x * s, oy + y * s];
    const L = (a, b) => line(ctx, (c) => { c.moveTo(...P(...a)); c.lineTo(...P(...b)); });
    L([0, 0], [2, 150]); L([190, -20], [195, 120]);
    L([0, 0], [-5, -280]); L([190, -20], [188, -295]);
    L([-4, -250], [189, -268]); L([-3, -180], [189, -200]); L([-2, -110], [190, -130]);
    shape(ctx, poly([P(0, 0), P(190, -20), P(230, 60), P(20, 85)]));
    line(ctx, (c) => { c.moveTo(...P(20, 85)); c.lineTo(...P(20, 100)); c.lineTo(...P(230, 75)); c.lineTo(...P(230, 60)); });
    L([20, 100], [25, 250]); L([230, 75], [232, 220]);
    L([10, 160], [228, 150]);
  };
  chair(0.55, 680, 790);
  chair(1, 230, 880);
}

/* ------------------------------------------------------------------ */

const NUIT_TEXT = "Interné à sa demande à l'asile Saint-Paul-de-Mausole, à Saint-Rémy-de-Provence, Van Gogh peint la vue de sa fenêtre telle qu'il l'a contemplée avant l'aube. Le village et le cyprès sont en partie recomposés de mémoire. Le ciel tourbillonne, les étoiles rayonnent en halos concentriques ; la flèche de l'église rappelle plutôt sa Hollande natale.";

export const TEMPLATES = [
  {
    id: 'nuit-etoilee-tableau',
    kind: 'painting',
    variant: 'Le tableau',
    title: 'La Nuit étoilée',
    artist: 'Vincent van Gogh',
    date: 'juin 1889',
    medium: 'Huile sur toile, 73,7 × 92,1 cm',
    place: 'Museum of Modern Art, New York',
    credit: 'Reproduction : Wikimedia Commons, domaine public',
    palette: 'nuit-etoilee',
    image: 'images/nuit-etoilee.jpg',
    width: 1600,
    height: 1280,
    regions: NUIT_ETOILEE,
    text: NUIT_TEXT,
    tip: "Touchez une zone avec le pot pour la recolorer : la lumière et les empâtements de Van Gogh restent visibles. Les pinceaux recolorent à main levée ; la gomme rend sa couleur au tableau.",
  },
  {
    id: 'nuit-etoilee',
    variant: 'Au trait',
    title: 'La Nuit étoilée',
    artist: 'Vincent van Gogh',
    date: 'juin 1889',
    medium: 'Huile sur toile, 73,7 × 92,1 cm',
    place: 'Museum of Modern Art, New York',
    palette: 'nuit-etoilee',
    text: NUIT_TEXT,
    tip: "Choisissez l'empâtement et suivez le mouvement des tourbillons : chez Van Gogh, la direction de la touche dessine autant que la ligne.",
    draw: drawStarryNight,
  },
  {
    id: 'tournesols',
    title: 'Tournesols',
    artist: 'Vincent van Gogh',
    date: 'août 1888',
    medium: 'Huile sur toile, 92,1 × 73 cm',
    place: 'National Gallery, Londres',
    palette: 'tournesols',
    text: "À Arles, dans l'attente de Paul Gauguin, Van Gogh peint une série de tournesols pour décorer la chambre de son ami à la Maison jaune. Jaune sur jaune : il cherche jusqu'où une seule couleur peut porter un tableau, des fleurs épanouies aux têtes fanées.",
    tip: "Posez d'abord les jaunes clairs au pot, puis modelez les cœurs à l'empâtement avec les ocres et les bruns.",
    draw: drawSunflowers,
  },
  {
    id: 'grande-vague',
    title: 'Sous la vague au large de Kanagawa',
    artist: 'Katsushika Hokusai',
    date: 'vers 1830–1832',
    medium: 'Estampe sur bois (nishiki-e), 25,7 × 37,9 cm',
    place: 'Série des Trente-six vues du mont Fuji',
    palette: 'hokusai',
    text: "Une vague se dresse au-dessus de trois barques de pêcheurs ; au loin, le mont Fuji paraît minuscule. Tirée à des milliers d'exemplaires, l'estampe fascine les artistes européens de la fin du XIXᵉ siècle, Van Gogh et Monet compris.",
    tip: "L'estampe procède par aplats : travaillez au pot de peinture, puis reprenez quelques dégradés au lavis.",
    draw: drawGreatWave,
  },
  {
    id: 'chambre',
    title: 'La Chambre à Arles',
    artist: 'Vincent van Gogh',
    date: 'octobre 1888',
    medium: 'Huile sur toile, 72,4 × 91,3 cm',
    place: 'Van Gogh Museum, Amsterdam',
    palette: 'nuit-etoilee',
    text: "Sa chambre de la Maison jaune, peinte en couleurs franches et en aplats, à la manière des estampes japonaises. Dans ses lettres à son frère Théo, il explique que la couleur doit ici suggérer le repos. Il en peindra deux autres versions en 1889.",
    tip: "Murs bleu-violet, sol rouge brique, lit jaune, couvre-lit rouge : osez les complémentaires.",
    draw: drawBedroom,
  },
  {
    id: 'toile-libre',
    title: 'Toile libre',
    artist: 'Votre main',
    date: "aujourd'hui",
    medium: 'Peinture numérique, 1600 × 1200 px',
    place: 'Votre atelier',
    palette: 'nympheas',
    text: "Une toile vierge, apprêtée et prête à recevoir la couleur. Empruntez la palette d'un maître et peignez sur le motif, de mémoire ou d'imagination.",
    tip: "Essayez une palette restreinte : trois ou quatre couleurs suffisent souvent à donner son unité à un tableau.",
    draw: () => {},
  },
];

export const templateById = (id) => TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];
