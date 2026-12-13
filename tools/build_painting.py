#!/usr/bin/env python3
"""Prépare un tableau pour la peinture par numéros.

À partir d'une reproduction (déjà recadrée sur la toile), produit dans
paintings/<id>/ :
  painting.jpg  le tableau, à la taille de jeu
  sketch.jpg    l'esquisse au crayon, tirée du tableau
  zones.png     la carte des zones (numéro de zone codé sur R + 256·G)
  data.json     la palette (une couleur par numéro) et, pour chaque zone,
                son numéro de couleur et la position de son étiquette

Usage :
  python3 tools/build_painting.py SOURCE.jpg ID --width 1600 --colors 12 --segments 1400

Dépendances : numpy, scipy, scikit-image, Pillow.
"""
import argparse
import json
import os

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
from scipy.cluster.vq import kmeans2
from skimage import color, measure, segmentation


def mode_filter(lab, size):
    """Filtre majoritaire : lisse les frontières en escalier."""
    best = lab.copy()
    best_count = np.zeros(lab.shape, np.int32)
    for v in np.unique(lab):
        c = ndi.uniform_filter((lab == v).astype(np.float32), size=size)
        better = c > best_count
        best[better] = v
        best_count = np.where(better, c, best_count)
    return best


def merge_small(zone, min_area):
    """Fond les zones trop petites dans leur voisine la plus en contact."""
    while True:
        areas = np.bincount(zone.ravel())
        small = [z for z in range(1, len(areas)) if 0 < areas[z] < min_area]
        if not small:
            return zone
        # Contacts entre zones voisines (horizontaux et verticaux)
        pairs = np.concatenate([
            np.stack([zone[:, :-1].ravel(), zone[:, 1:].ravel()], 1),
            np.stack([zone[:-1, :].ravel(), zone[1:, :].ravel()], 1),
        ])
        pairs = pairs[pairs[:, 0] != pairs[:, 1]]
        pairs = np.concatenate([pairs, pairs[:, ::-1]])
        remap = np.arange(len(areas))
        done = set()
        # Les plus petites d'abord
        for z in sorted(small, key=lambda z: areas[z]):
            if z in done:
                continue
            nb = pairs[pairs[:, 0] == z][:, 1]
            nb = nb[~np.isin(nb, list(done))]
            if len(nb) == 0:
                continue
            target = np.bincount(nb).argmax()
            remap[z] = target
            done.add(z)
            done.add(target)  # une fusion par zone et par passe
        zone = remap[zone]
        # Renumérotation compacte
        ids = np.unique(zone)
        lut = np.zeros(zone.max() + 1, np.int64)
        lut[ids] = np.arange(len(ids))
        zone = lut[zone]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('source')
    ap.add_argument('id')
    ap.add_argument('--width', type=int, default=1600)
    ap.add_argument('--colors', type=int, default=12)
    ap.add_argument('--segments', type=int, default=1400)
    ap.add_argument('--min-zone', type=float, default=0.0006, help='surface minimale, en fraction de la toile')
    ap.add_argument('--out', default='paintings')
    ap.add_argument('--presmooth', type=float, default=0, help="adoucit l'image avant l'esquisse (utile pour la peinture par points)")
    ap.add_argument('--pencil', type=float, default=0.62, help='force du trait de crayon')
    ap.add_argument('--merge-de', type=float, default=0, help='fusionne les couleurs plus proches que cet écart (Lab), ex. 12')
    ap.add_argument('--smooth', type=int, default=7, help='lissage des frontières des zones (taille du filtre, impair)')
    ap.add_argument('--floor', type=float, default=0, help="gris le plus foncé du trait (0 à 255) : évite les taches d'encre dans les noirs")
    ap.add_argument('--shade', type=float, default=0, help='ombrage léger des volumes (0 à 1)')
    a = ap.parse_args()

    out = os.path.join(a.out, a.id)
    os.makedirs(out, exist_ok=True)

    src = Image.open(a.source).convert('RGB')
    W = a.width
    H = round(src.height * W / src.width)
    img = src.resize((W, H), Image.LANCZOS)
    img.save(os.path.join(out, 'painting.jpg'), quality=86, optimize=True, progressive=True)
    rgb = np.asarray(img).astype(np.float32) / 255

    # 1. Superpixels à mi-résolution : des fragments qui épousent les touches
    w2, h2 = W // 2, H // 2
    small = np.asarray(img.resize((w2, h2), Image.LANCZOS).filter(ImageFilter.MedianFilter(5))).astype(np.float32) / 255
    lab_small = color.rgb2lab(small)
    sp = segmentation.slic(small, n_segments=a.segments, compactness=12, sigma=1.5, start_label=0, convert2lab=True)
    n_sp = sp.max() + 1
    counts = np.bincount(sp.ravel(), minlength=n_sp).astype(np.float64)
    means = np.stack([np.bincount(sp.ravel(), lab_small[..., k].ravel(), n_sp) / np.maximum(counts, 1) for k in range(3)], 1)

    # 2. Palette : regroupement des superpixels en K couleurs (dans l'espace Lab)
    weights = np.repeat(np.arange(n_sp), np.maximum(1, (counts / counts.mean() * 3).astype(int)))
    rng = np.random.default_rng(7)
    centroids, _ = kmeans2(means[weights], a.colors, minit='++', seed=rng)
    d = ((means[:, None, :] - centroids[None]) ** 2).sum(2)
    sp_cluster = d.argmin(1)
    # Fusion des couleurs trop proches à l'œil (ex. plusieurs noirs dans un clair-obscur)
    if a.merge_de:
        cents = [c for c in centroids]
        mass = [counts[sp_cluster == k].sum() for k in range(len(cents))]
        while len(cents) > 2:
            best = None
            for i in range(len(cents)):
                for j in range(i + 1, len(cents)):
                    de = np.linalg.norm(cents[i] - cents[j])
                    if best is None or de < best[0]:
                        best = (de, i, j)
            if best[0] >= a.merge_de:
                break
            _, i, j = best
            tot = max(1e-9, mass[i] + mass[j])
            cents[i] = (cents[i] * mass[i] + cents[j] * mass[j]) / tot
            mass[i] = tot
            del cents[j], mass[j]
        centroids = np.array(cents)
        d = ((means[:, None, :] - centroids[None]) ** 2).sum(2)
        sp_cluster = d.argmin(1)
    n_colors = len(centroids)
    cluster_small = sp_cluster[sp]

    # 3. Retour à pleine résolution, frontières lissées
    cluster = np.asarray(Image.fromarray(cluster_small.astype(np.uint8)).resize((W, H), Image.NEAREST)).astype(np.int64)
    cluster = mode_filter(cluster, a.smooth)

    # 4. Zones = parties connexes d'une même couleur ; fusion des miettes
    zone = measure.label(cluster + 1, connectivity=1, background=0)
    min_area = int(a.min_zone * W * H)
    zone = merge_small(zone, min_area)
    zone = mode_filter(zone, 5)
    zone = measure.label(zone + 1, connectivity=1, background=0)
    zone = merge_small(zone, min_area)
    n_zones = zone.max() + 1

    # Couleur de chaque zone : cluster majoritaire en son sein
    zone_cluster = np.zeros(n_zones, np.int64)
    for z, sl in enumerate(ndi.find_objects(zone + 1)):
        if sl is None:
            continue
        zc = cluster[sl][zone[sl] == z]
        zone_cluster[z] = np.bincount(zc, minlength=n_colors).argmax()

    # 5. Palette finale : couleur moyenne du tableau sur les zones de chaque numéro
    final_cluster = zone_cluster[zone]
    pal = []
    for k in range(n_colors):
        m = final_cluster == k
        if not m.any():
            continue
        mean = rgb[m].mean(0)
        # La moyenne affadit les couleurs : on ravive un peu la saturation (Lab).
        lab = color.rgb2lab(mean[None, None])
        lab[..., 1:] *= 1.25
        mean = np.clip(color.lab2rgb(lab)[0, 0], 0, 1)
        pal.append((k, mean, int(m.sum())))
    # Numérotation du plus sombre au plus clair
    pal.sort(key=lambda p: color.rgb2lab(p[1][None, None])[0, 0, 0])
    order = {k: i for i, (k, _, _) in enumerate(pal)}
    palette = [{'hex': '#%02x%02x%02x' % tuple(int(round(v * 255)) for v in p[1]), 'area': p[2]} for p in pal]

    # 6. Étiquettes : au point le plus éloigné des bords de chaque zone
    zones = []
    for z, sl in enumerate(ndi.find_objects(zone + 1)):
        if sl is None:
            zones.append(None)
            continue
        m = np.pad(zone[sl] == z, 1)
        dist = ndi.distance_transform_edt(m)
        y, x = np.unravel_index(dist.argmax(), dist.shape)
        zones.append([order[int(zone_cluster[z])], int(sl[1].start + x - 1), int(sl[0].start + y - 1), round(float(dist.max()), 1)])

    # 7. Carte des zones (sans perte)
    enc = np.zeros((H, W, 3), np.uint8)
    enc[..., 0] = zone & 255
    enc[..., 1] = zone >> 8
    Image.fromarray(enc).save(os.path.join(out, 'zones.png'), optimize=True)

    # 8. Esquisse au crayon : « dodge » de l'image en niveaux de gris par son négatif flouté
    gray0 = np.asarray(img.convert('L')).astype(np.float32)
    gray = ndi.gaussian_filter(gray0, a.presmooth) if a.presmooth else gray0
    inv_blur = ndi.gaussian_filter(255 - gray, 6)
    dodge = np.clip(gray * 255 / np.maximum(1, 255 - inv_blur), 0, 255)
    sketch = 255 - (255 - dodge) * a.pencil  # trait de graphite, ni trop noir ni trop pâle
    if a.floor:
        # Un trait de graphite a un gris plancher : on adoucit ce qui descend en dessous.
        f = a.floor
        sketch = np.where(sketch < f * 1.5, f + (sketch / (f * 1.5)) ** 2 * f * 0.5, sketch)
    if a.shade:
        tone = ndi.gaussian_filter(gray0, 4) / 255
        sketch = sketch * (1 - a.shade * (1 - tone))
    paper = np.array([243, 236, 220], np.float32)
    grain = rng.normal(0, 3, (H, W, 1)).astype(np.float32)
    out_rgb = np.clip(paper * (sketch[..., None] / 255) + grain, 0, 255).astype(np.uint8)
    Image.fromarray(out_rgb).save(os.path.join(out, 'sketch.jpg'), quality=82, optimize=True, progressive=True)

    with open(os.path.join(out, 'data.json'), 'w') as f:
        json.dump({'width': W, 'height': H, 'palette': palette, 'zones': zones}, f, separators=(',', ':'))

    print(f'{a.id}: {W}×{H}, {len(palette)} couleurs, {n_zones} zones')


if __name__ == '__main__':
    main()
