/**
 * APC — Taxonomie unique (serveur).
 *
 * Les libellés sont ceux que les photographes sélectionnent dans l'espace de
 * travail et que le menu affiche. Les slugs servent aux URL propres.
 */

const CATEGORIES = [
  {
    label: 'Actualité',
    slug: 'actualite',
    subcategories: [
      { label: 'Politique', slug: 'politique' },
      { label: 'Élections', slug: 'elections' },
      { label: 'Société', slug: 'societe' },
      { label: 'Vie publique', slug: 'vie-publique' },
    ],
  },
  {
    label: 'Sport',
    slug: 'sport',
    subcategories: [
      { label: 'Lions Indomptables', slug: 'lions-indomptables' },
      { label: 'Elite One', slug: 'elite-one' },
      { label: 'Stades', slug: 'stades' },
      { label: 'Supporters', slug: 'supporters' },
    ],
  },
  {
    label: 'Culture',
    slug: 'culture',
    subcategories: [
      { label: 'Ngondo', slug: 'ngondo' },
      { label: 'Nguon', slug: 'nguon' },
      { label: 'Chefferies', slug: 'chefferies' },
      { label: 'Musique', slug: 'musique' },
      { label: 'Festivals', slug: 'festivals' },
    ],
  },
  {
    label: 'Vie quotidienne',
    slug: 'vie-quotidienne',
    subcategories: [
      { label: 'Marchés', slug: 'marches' },
      { label: 'Moto-taxi', slug: 'moto-taxi' },
      { label: 'Port de Douala', slug: 'port-de-douala' },
      { label: 'Écoles', slug: 'ecoles' },
    ],
  },
  {
    label: 'Tourisme',
    slug: 'tourisme',
    subcategories: [
      { label: 'Kribi', slug: 'kribi' },
      { label: 'Mont Fako', slug: 'mont-fako' },
      { label: 'Waza', slug: 'waza' },
      { label: 'Dja', slug: 'dja' },
      { label: 'Chutes de la Lobé', slug: 'chutes-de-la-lobe' },
    ],
  },
  {
    label: 'Économie',
    slug: 'economie',
    subcategories: [
      { label: 'Cacao', slug: 'cacao' },
      { label: 'Café', slug: 'cafe' },
      { label: 'Agriculture', slug: 'agriculture' },
      { label: 'Port', slug: 'port' },
      { label: 'Startups', slug: 'startups' },
    ],
  },
];

const CATEGORY_LABELS = new Set(CATEGORIES.map((category) => category.label));

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function findCategory(value) {
  if (!value) return null;
  const needle = normalize(value);
  return CATEGORIES.find((category) => normalize(category.slug) === needle || normalize(category.label) === needle) || null;
}

function findSubcategory(category, value) {
  if (!category || !value) return null;
  const needle = normalize(value);
  return category.subcategories.find((sub) => normalize(sub.slug) === needle || normalize(sub.label) === needle) || null;
}

module.exports = {
  CATEGORIES,
  CATEGORY_LABELS,
  normalize,
  findCategory,
  findSubcategory,
};
