/**
 * APC — Taxonomie dynamique (serveur).
 *
 * La taxonomie est administrable depuis /api/admin/rubrics. Tant que la table
 * `rubrics` n'existe pas (ou est vide), on conserve la taxonomie historique
 * définie dans ./taxonomy.js pour ne pas casser le catalogue.
 */

const { supabase, supabaseAdmin } = require('../config/supabase');
const { CATEGORIES, normalize } = require('./taxonomy');

const CACHE_TTL = 30_000;
let cache = null;
let warned = false;

const client = () => supabaseAdmin || supabase;

function fallback() {
  return CATEGORIES;
}

function buildCategories(rubrics, subcategories) {
  return rubrics.map((rubric) => {
    const items = subcategories
      .filter((item) => item.rubric_id === rubric.id)
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0) || a.label.localeCompare(b.label, 'fr'))
      .map((item) => ({ id: item.id, label: item.label, slug: item.slug }));

    // Une rubrique sans sous-thème reste utilisable : on propose « Général ».
    return {
      id: rubric.id,
      label: rubric.label,
      slug: rubric.slug,
      subcategories: items.length ? items : [{ label: 'Général', slug: 'general', default: true }],
    };
  });
}

function remember(categories) {
  cache = { categories, expiresAt: Date.now() + CACHE_TTL };
  return categories;
}

/** Charge l'arborescence courante ; resultat mis en cache 30 secondes. */
async function loadCategories(options = {}) {
  if (!options.force && cache && Date.now() < cache.expiresAt) return cache.categories;

  try {
    const [{ data: rubrics, error: rubricError }, { data: subcategories, error: subcategoryError }] = await Promise.all([
      client()
        .from('rubrics')
        .select('id, label, slug, sort_order')
        .order('sort_order', { ascending: true })
        .order('label', { ascending: true }),
      client()
        .from('rubric_subcategories')
        .select('id, rubric_id, label, slug, sort_order')
        .order('sort_order', { ascending: true })
        .order('label', { ascending: true }),
    ]);

    if (rubricError) throw rubricError;
    if (subcategoryError) throw subcategoryError;

    // Base non migrée : on garde la taxonomie intégrée au code.
    if (!rubrics || !rubrics.length) return remember(fallback());
    return remember(buildCategories(rubrics, subcategories || []));
  } catch (error) {
    if (!warned) {
      console.error('[taxonomy] lecture des rubriques impossible, taxonomie de repli utilisée :', error.message);
      warned = true;
    }
    return remember(fallback());
  }
}

async function refreshCategories() {
  return loadCategories({ force: true });
}

/** Recherche sans accès réseau, à partir d'une arborescence déjà chargée. */
function categoryFrom(categories, value) {
  if (!value) return null;
  const needle = normalize(value);
  return categories.find((category) => (
    normalize(category.slug) === needle || normalize(category.label) === needle
  )) || null;
}

function subcategoryFrom(category, value) {
  if (!category || !value) return null;
  const needle = normalize(value);
  return category.subcategories.find((subcategory) => (
    normalize(subcategory.slug) === needle || normalize(subcategory.label) === needle
  )) || null;
}

function subcategoryEverywhere(categories, value) {
  if (!value) return null;
  for (const category of categories) {
    const subcategory = subcategoryFrom(category, value);
    if (subcategory) return { category, subcategory };
  }
  return null;
}

async function findCategory(value) {
  return categoryFrom(await loadCategories(), value);
}

async function findSubcategory(category, value) {
  return subcategoryFrom(category, value);
}

async function findSubcategoryEverywhere(value) {
  return subcategoryEverywhere(await loadCategories(), value);
}

module.exports = {
  loadCategories,
  refreshCategories,
  categoryFrom,
  subcategoryFrom,
  subcategoryEverywhere,
  findCategory,
  findSubcategory,
  findSubcategoryEverywhere,
  normalize,
};
