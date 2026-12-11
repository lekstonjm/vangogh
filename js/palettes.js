// Palettes inspirées des œuvres : des teintes choisies à l'œil, non des mesures de pigments.
export const PALETTES = [
  {
    id: 'nuit-etoilee',
    name: 'Nuit étoilée',
    artist: 'Vincent van Gogh · 1889',
    colors: ['#0b1e4a', '#1f3d7a', '#3a6ea5', '#7fa7c9', '#c8dcd0', '#f2d64b', '#e8a33d', '#2f4a2a', '#1a1a14', '#f4efe1'],
    note: "Bleus profonds et jaunes de chrome : Van Gogh oppose les complémentaires pour faire vibrer le ciel. Le noir est rare ; les ombres sont des bleus.",
  },
  {
    id: 'tournesols',
    name: 'Tournesols',
    artist: 'Vincent van Gogh · 1888',
    colors: ['#f6e7b0', '#f3c623', '#e8a91f', '#c77a1c', '#8a4b1d', '#4f2f18', '#6f7d2a', '#a7ad55', '#2b6f8a', '#e4d6a8'],
    note: "Le jaune de chrome, pigment alors récent, décliné jusqu'à l'ocre et au brun. Certains de ces jaunes ont bruni avec le temps : le pigment s'altère à la lumière.",
  },
  {
    id: 'hokusai',
    name: 'Bleu de Prusse',
    artist: 'Katsushika Hokusai · v. 1831',
    colors: ['#0e2a47', '#1d4e7a', '#3f77a3', '#8fb3c9', '#dfe6e3', '#efe6cf', '#d8c39a', '#a0784e', '#5a4632', '#b8483a'],
    note: "Le bleu de Prusse, pigment synthétique venu d'Europe, se répand au Japon dans les années 1820 : Hokusai en fait la couleur de la mer.",
  },
  {
    id: 'nympheas',
    name: 'Nymphéas',
    artist: 'Claude Monet · 1914–1926',
    colors: ['#2c4a3e', '#4d6b4f', '#7d9a6a', '#a8c4a2', '#6f8fb5', '#9f9ccc', '#d7a6c4', '#f0d3de', '#e9e2a8', '#f6f2ea'],
    note: "Pas de noir chez Monet : les ombres sont faites de violets et de bleus, posés en touches juxtaposées que l'œil mélange à distance.",
  },
  {
    id: 'klimt',
    name: 'Feuille d’or',
    artist: 'Gustav Klimt · 1907–1908',
    colors: ['#f1dc8a', '#e0b84f', '#c89b3c', '#8a6d1f', '#3b2f1e', '#b5522b', '#9e3a4f', '#5b7d3a', '#e9dcc0', '#151412'],
    note: "Dans Le Baiser, l'or en feuille, inspiré des mosaïques byzantines vues à Ravenne en 1903, côtoie des motifs géométriques et des fleurs.",
  },
  {
    id: 'vermeer',
    name: 'Outremer',
    artist: 'Johannes Vermeer · v. 1665',
    colors: ['#1c3f8f', '#5579b8', '#f2c84b', '#e8dcc4', '#d8c3a0', '#b23a2c', '#6e5a3a', '#4a5a3a', '#2a2a28', '#faf6ec'],
    note: "L'outremer naturel, broyé à partir du lapis-lazuli, comptait parmi les pigments les plus coûteux de son temps. Vermeer l'emploie largement, jusque dans les ombres.",
  },
];

export const paletteById = (id) => PALETTES.find((p) => p.id === id) || PALETTES[0];
