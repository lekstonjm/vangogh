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
  },
];

export const paintingById = (id) => PAINTINGS.find((p) => p.id === id) || PAINTINGS[0];
