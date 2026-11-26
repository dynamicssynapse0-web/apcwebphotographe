/**
 * APC — API publique du catalogue (lecture seule).
 *
 * Aucune donnée privée ne sort : uniquement les photos publiées et les
 * informations d'affichage du photographe (nom + avatar public).
 */

const { Router } = require('express');
const { supabase, supabaseAdmin } = require('../config/supabase');
const { normalize } = require('../data/taxonomy');
const {
  loadCategories,
  categoryFrom,
  subcategoryFrom,
  subcategoryEverywhere,
} = require('../data/taxonomy-store');

const router = Router();

const PHOTO_COLUMNS = [
  'id', 'photographer_id', 'title', 'category', 'subcategory', 'city', 'country',
  'taken_at', 'caption', 'tags', 'license_type', 'image_url', 'secondary_photos',
  'created_at',
].join(', ');

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_LIMIT = 24;
const SEARCH_POOL = 100;

const db = () => supabaseAdmin || supabase;

function parseLimit(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, MAX_LIMIT);
}

/**
 * Pattern ilike tolérant à la casse ET aux accents.
 * "Élections" -> "%lections", "Société" -> "%soci%t%", ce qui permet de
 * retrouver aussi "elections" ou "societe" en base.
 */
function looseLikePattern(value) {
  const stripAccents = (char) => char.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const loose = Array.from(String(value || '')).map((char) => {
    const folded = stripAccents(char);
    if (folded !== char) return '%'; // caractère accentué -> joker
    return /[a-z0-9\s'-]/.test(folded.toLowerCase()) ? folded.toLowerCase() : '';
  }).join('');

  return `%${loose}%`;
}

/** Applique les filtres texte avec ilike, sans dépendre de la casse ni des accents. */
function applySubjectFilters(query, category, subcategory) {
  let filtered = query;
  if (category) filtered = filtered.ilike('category', looseLikePattern(category.label));
  if (subcategory) filtered = filtered.ilike('subcategory', looseLikePattern(subcategory.label));
  return filtered;
}

async function findSubcategoryEverywhere(value) {
  return subcategoryEverywhere(await loadCategories(), value);
}

function profileUrl(id, subcategory) {
  const suffix = subcategory ? `?sujet=${encodeURIComponent(normalize(subcategory))}` : '';
  return `/photographe/${encodeURIComponent(id)}${suffix}`;
}

/** Lien wa.me : accepte +237…, 00… et les numéros locaux camerounais. */
function whatsappLink(number, name) {
  let digits = String(number || '').replace(/[^\d]/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length === 9 && digits.startsWith('0')) digits = `237${digits.slice(1)}`;
  if (!digits) return null;
  const message = encodeURIComponent(`Bonjour ${name || ''}, je vous contacte au sujet d’une photo APC IMAGES.`);
  return `https://wa.me/${digits}?text=${message}`;
}

function authorName(profile, application) {
  const parts = [
    profile && profile.prenom,
    profile && profile.nom,
  ].filter(Boolean);
  return parts.join(' ').trim()
    || [application && application.first_name, application && application.last_name].filter(Boolean).join(' ').trim()
    || 'Photographe APC';
}

/** Charge les auteurs en deux requêtes explicites, sans exposer email/téléphone. */
async function loadAuthors(photos) {
  const ids = [...new Set(photos.map((photo) => photo.photographer_id).filter(Boolean))];
  const profiles = new Map();
  const applications = new Map();
  if (!ids.length) return { profiles, applications };

  const client = db();
  const { data: profileRows, error: profileError } = await client
    .from('profiles')
    .select('id, prenom, nom')
    .in('id', ids);
  if (profileError) throw profileError;
  (profileRows || []).forEach((row) => profiles.set(row.id, row));

  try {
    const { data: applicationRows, error: applicationError } = await client
      .from('photographer_applications')
      .select('user_id, first_name, last_name, profile_photo_url, status')
      .in('user_id', ids);
    if (applicationError) throw applicationError;
    (applicationRows || []).forEach((row) => applications.set(row.user_id, row));
  } catch (error) {
    // L'avatar est facultatif : on affiche les initiales si cette lecture est refusée.
    console.error('[public-photos] avatars indisponibles :', error.message);
  }

  return { profiles, applications };
}

function toPublicPhoto(photo, authors) {
  const profile = authors.profiles.get(photo.photographer_id) || {};
  const application = authors.applications.get(photo.photographer_id) || {};
  const name = authorName(profile, application);
  const secondary = Array.isArray(photo.secondary_photos) ? photo.secondary_photos : [];

  return {
    id: photo.id,
    title: photo.title,
    category: photo.category,
    subcategory: photo.subcategory,
    city: photo.city,
    country: photo.country,
    caption: photo.caption,
    tags: Array.isArray(photo.tags) ? photo.tags : [],
    licenseType: photo.license_type,
    imageUrl: photo.image_url || secondary[0] || null,
    secondaryPhotos: secondary,
    createdAt: photo.created_at,
    author: {
      id: photo.photographer_id,
      name,
      avatar: application.profile_photo_url || null,
      profileUrl: profileUrl(photo.photographer_id, photo.subcategory),
    },
  };
}

// GET /api/taxonomy — arborescence pour le menu et les pages dynamiques.
router.get('/taxonomy', async (req, res, next) => {
  try {
    res.json({ categories: await loadCategories() });
  } catch (error) {
    return next(error);
  }
});

/** Toutes les photos publiées, paginées pour ne pas dépendre de la limite Supabase. */
async function fetchPublishedSubjects() {
  const client = db();
  const rows = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await client
      .from('photos')
      .select('category, subcategory')
      .eq('status', 'published')
      .range(from, from + pageSize - 1);
    if (error) throw error;
    const batch = data || [];
    rows.push(...batch);
    if (batch.length < pageSize) break;
  }
  return rows;
}

// GET /api/public/photos/counts — compteurs du menu, par rubrique et sous-rubrique.
router.get('/public/photos/counts', async (req, res, next) => {
  try {
    const [rows, taxonomy] = await Promise.all([fetchPublishedSubjects(), loadCategories()]);
    const categories = {};
    const subcategories = {};

    rows.forEach((row) => {
      const category = categoryFrom(taxonomy, row.category);
      if (!category) return;
      categories[category.slug] = (categories[category.slug] || 0) + 1;

      const subcategory = subcategoryFrom(category, row.subcategory);
      if (!subcategory) return;
      const key = `${category.slug}/${subcategory.slug}`;
      subcategories[key] = (subcategories[key] || 0) + 1;
    });

    return res.json({ total: rows.length, categories, subcategories });
  } catch (error) {
    return next(error);
  }
});

/**
 * Annuaire public des photographes : candidatures approuvées + auteurs ayant
 * au moins une photo publiée. Aucune donnée privée (email/téléphone) n'est lue.
 */
async function loadPublicPhotographers() {
  const client = db();

  const [{ data: applications, error: applicationError }, { data: photos, error: photoError }] = await Promise.all([
    client
      .from('photographer_applications')
      .select('user_id, first_name, last_name, city, country, profile_photo_url, bio, status')
      .eq('status', 'approved'),
    client
      .from('photos')
      .select('photographer_id, category, subcategory, city, country')
      .eq('status', 'published'),
  ]);
  if (applicationError) throw applicationError;
  if (photoError) throw photoError;

  const applicationRows = applications || [];
  const photoRows = photos || [];
  const ids = [...new Set([
    ...applicationRows.map((row) => row.user_id).filter(Boolean),
    ...photoRows.map((row) => row.photographer_id).filter(Boolean),
  ])];

  let profileRows = [];
  if (ids.length) {
    const { data, error } = await client
      .from('profiles')
      .select('id, prenom, nom, ville, pays')
      .in('id', ids);
    if (error) throw error;
    profileRows = data || [];
  }

  const profiles = new Map(profileRows.map((row) => [row.id, row]));
  const applicationsById = new Map(applicationRows.map((row) => [row.user_id, row]));
  const stats = new Map();

  photoRows.forEach((photo) => {
    const id = photo.photographer_id;
    if (!id) return;
    if (!stats.has(id)) stats.set(id, { count: 0, subjects: new Map(), city: '', country: '' });
    const current = stats.get(id);
    current.count += 1;
    if (!current.city) current.city = String(photo.city || '').trim();
    if (!current.country) current.country = String(photo.country || '').trim();

    const label = String(photo.subcategory || photo.category || '').trim();
    if (!label) return;
    const key = normalize(label);
    const subject = current.subjects.get(key) || {
      label,
      category: String(photo.category || '').trim(),
      subcategory: String(photo.subcategory || '').trim(),
      slug: key,
      count: 0,
    };
    subject.count += 1;
    current.subjects.set(key, subject);
  });

  const photographers = ids.map((id) => {
    const profile = profiles.get(id) || {};
    const application = applicationsById.get(id) || {};
    const current = stats.get(id) || { count: 0, subjects: new Map(), city: '', country: '' };
    const subjects = [...current.subjects.values()]
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'fr'));

    return {
      id,
      name: authorName(profile, application),
      avatar: application.profile_photo_url || null,
      city: String(application.city || profile.ville || current.city || '').trim(),
      country: String(application.country || profile.pays || current.country || '').trim(),
      bio: String(application.bio || '').trim(),
      photoCount: current.count,
      subjects,
      profileUrl: profileUrl(id),
      detailUrl: `/journaliste/${encodeURIComponent(id)}`,
    };
  }).sort((a, b) => a.name.localeCompare(b.name, 'fr'));

  return {
    photographers,
    total: photographers.length,
    withPhotos: photographers.filter((photographer) => photographer.photoCount > 0).length,
  };
}

// GET /api/public/photographers — annuaire public pour la page dédiée.
router.get('/public/photographers', async (req, res, next) => {
  try {
    return res.json(await loadPublicPhotographers());
  } catch (error) {
    return next(error);
  }
});

/** Fiche complète d'un journaliste, avec contact public WhatsApp. */
async function loadPublicJournalist(id) {
  const client = db();
  const [applicationResult, profileResult, photoResult] = await Promise.all([
    client
      .from('photographer_applications')
      .select('user_id, first_name, last_name, city, country, phone, whatsapp, bio, profile_photo_url, is_press_accredited, sample_photos, status')
      .eq('user_id', id)
      .limit(1),
    client
      .from('profiles')
      .select('id, prenom, nom, ville, pays, telephone, role')
      .eq('id', id)
      .limit(1),
    client
      .from('photos')
      .select('photographer_id, category, subcategory, city, country')
      .eq('photographer_id', id)
      .eq('status', 'published'),
  ]);

  if (applicationResult.error) throw applicationResult.error;
  if (profileResult.error) throw profileResult.error;
  if (photoResult.error) throw photoResult.error;

  const application = (applicationResult.data || [])[0] || null;
  const profile = (profileResult.data || [])[0] || null;
  const photoRows = photoResult.data || [];
  if (!application && !profile && !photoRows.length) return null;

  const name = authorName(profile, application);
  const subjects = new Map();
  photoRows.forEach((photo) => {
    const label = String(photo.subcategory || photo.category || '').trim();
    if (!label) return;
    const key = normalize(label);
    const subject = subjects.get(key) || {
      label,
      category: String(photo.category || '').trim(),
      subcategory: String(photo.subcategory || '').trim(),
      slug: key,
      count: 0,
    };
    subject.count += 1;
    subjects.set(key, subject);
  });

  const contact = String(application?.whatsapp || application?.phone || profile?.telephone || '').trim();
  const samplePhotos = Array.isArray(application?.sample_photos)
    ? application.sample_photos.filter((url) => typeof url === 'string' && url.trim()).slice(0, 4)
    : [];

  return {
    id,
    name,
    avatar: application?.profile_photo_url || null,
    city: String(application?.city || profile?.ville || photoRows[0]?.city || '').trim(),
    country: String(application?.country || profile?.pays || photoRows[0]?.country || '').trim(),
    bio: String(application?.bio || '').trim(),
    contact,
    whatsappUrl: whatsappLink(contact, name),
    accredited: Boolean(application?.is_press_accredited),
    samplePhotos,
    photoCount: photoRows.length,
    subjects: [...subjects.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'fr')),
    galleryUrl: profileUrl(id),
  };
}

async function sendJournalist(req, res, next) {
  try {
    if (!UUID_PATTERN.test(req.params.id)) {
      return res.status(400).json({ error: 'Identifiant journaliste invalide' });
    }
    const journalist = await loadPublicJournalist(req.params.id);
    if (!journalist) return res.status(404).json({ error: 'Journaliste introuvable' });
    return res.json({ journalist });
  } catch (error) {
    return next(error);
  }
}

router.get('/public/journalists/:id', sendJournalist);
router.get('/public/photographers/:id', sendJournalist);

// GET /api/public/photos/latest — dernières photos publiées (accueil).
router.get('/public/photos/latest', async (req, res, next) => {
  try {
    const { data, error } = await db()
      .from('photos')
      .select(PHOTO_COLUMNS)
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(parseLimit(req.query.limit, 6));

    if (error) throw error;
    const photos = data || [];
    const authors = await loadAuthors(photos);
    return res.json({ photos: photos.map((photo) => toPublicPhoto(photo, authors)) });
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/public/photos/search?q=... — recherche publique insensible à la
 * casse et aux accents. Le filtrage est fait en mémoire sur un pool borné de
 * photos publiées : aucun appel Supabase supplémentaire, aucun risque de
 * syntaxe .or() et le nom de l'auteur est couvert comme les autres champs.
 */
router.get('/public/photos/search', async (req, res, next) => {
  try {
    const query = String(req.query.q || '').trim().slice(0, 80);
    const needle = normalize(query);
    if (!needle) return res.json({ query, photos: [] });

    const { data, error } = await db()
      .from('photos')
      .select(PHOTO_COLUMNS)
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(SEARCH_POOL);
    if (error) throw error;

    const photos = data || [];
    const authors = await loadAuthors(photos);
    const matches = photos.filter((photo) => {
      const author = authors.profiles.get(photo.photographer_id) || {};
      const application = authors.applications.get(photo.photographer_id) || {};
      const haystack = [
        photo.title, photo.caption, photo.category, photo.subcategory,
        photo.city, photo.country, Array.isArray(photo.tags) ? photo.tags.join(' ') : photo.tags,
        authorName(author, application),
      ].join(' ');
      return normalize(haystack).includes(needle);
    }).slice(0, parseLimit(req.query.limit, 8));

    return res.json({
      query,
      photos: matches.map((photo) => toPublicPhoto(photo, authors)),
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/public/photos/rubrique/:categorie[/:sousCategorie]
async function rubrique(req, res, next) {
  try {
    const taxonomy = await loadCategories();
    const category = categoryFrom(taxonomy, req.params.categorie);
    if (!category) {
      return res.status(404).json({ error: 'Rubrique introuvable' });
    }

    const subcategory = req.params.sousCategorie
      ? subcategoryFrom(category, req.params.sousCategorie)
      : null;
    if (req.params.sousCategorie && !subcategory) {
      return res.status(404).json({ error: 'Sous-rubrique introuvable' });
    }

    const query = applySubjectFilters(
      db()
        .from('photos')
        .select(PHOTO_COLUMNS)
        .eq('status', 'published'),
      category,
      subcategory,
    );

    const { data, error } = await query
      .order('created_at', { ascending: false })
      .limit(parseLimit(req.query.limit, 12));
    if (error) throw error;

    const photos = data || [];
    const authors = await loadAuthors(photos);
    return res.json({
      meta: {
        category: category.label,
        subcategory: subcategory ? subcategory.label : null,
        href: `/rubrique/${category.slug}${subcategory ? `/${subcategory.slug}` : ''}`,
      },
      photos: photos.map((photo) => toPublicPhoto(photo, authors)),
    });
  } catch (error) {
    return next(error);
  }
}

router.get('/public/photos/rubrique/:categorie', rubrique);
router.get('/public/photos/rubrique/:categorie/:sousCategorie', rubrique);

// GET /api/public/photos/photographe/:id?sujet=<slug>
router.get('/public/photos/photographe/:id', async (req, res, next) => {
  try {
    if (!UUID_PATTERN.test(req.params.id)) {
      return res.status(400).json({ error: 'Identifiant photographe invalide' });
    }

    const subject = await findSubcategoryEverywhere(req.query.sujet);
    if (req.query.sujet && !subject) {
      return res.status(404).json({ error: 'Sujet introuvable' });
    }

    let query = db()
      .from('photos')
      .select(PHOTO_COLUMNS)
      .eq('status', 'published')
      .eq('photographer_id', req.params.id);
    if (subject) {
      query = applySubjectFilters(query, subject.category, subject.subcategory);
    }

    const { data, error } = await query
      .order('created_at', { ascending: false })
      .limit(parseLimit(req.query.limit, 24));
    if (error) throw error;

    const photos = data || [];
    const authors = await loadAuthors(photos.length ? photos : [{ photographer_id: req.params.id }]);
    const profile = authors.profiles.get(req.params.id) || {};
    const application = authors.applications.get(req.params.id) || {};

    return res.json({
      meta: {
        photographerId: req.params.id,
        photographerName: authorName(profile, application),
        category: subject ? subject.category.label : null,
        subcategory: subject ? subject.subcategory.label : null,
      },
      photos: photos.map((photo) => toPublicPhoto(photo, authors)),
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
