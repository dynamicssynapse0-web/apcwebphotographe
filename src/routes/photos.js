/**
 * APC — Espace de travail photographe
 *
 * Montées sur /api :
 *   POST   /api/photos      — soumettre une photo au catalogue
 *   GET    /api/photos/me   — lire ses propres soumissions
 *   PATCH  /api/photos/:id  — modifier sa propre photo (rubrique incluse)
 *   DELETE /api/photos/:id  — supprimer sa propre photo
 */

const { Router } = require('express');
const crypto = require('node:crypto');
const { supabaseAdmin } = require('../config/supabase');
const { requireAuth, requirePhotographer } = require('../middleware/auth');
const { uploadSubmission } = require('../middleware/upload');
const { findCategory, findSubcategory } = require('../data/taxonomy-store');
const { PHOTO_COLUMNS } = require('../data/photo-columns');

const router = Router();

const BUCKET = 'catalog-photos';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const LICENSE_VALUES = {
  editorial: 'editorial',
  'éditoriale': 'editorial',
  editoriale: 'editorial',
  commercial: 'commercial',
  commerciale: 'commercial',
  'commerciale': 'commercial',
};
const EXTENSION_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};
const MAX_SECONDARY = 3;

function ensureAdminClient(res) {
  if (!supabaseAdmin) {
    res.status(503).json({
      error: 'Fonction indisponible : SUPABASE_SERVICE_ROLE_KEY n\'est pas configurée sur le serveur.',
    });
    return false;
  }
  return true;
}

function field(body, name) {
  return typeof body[name] === 'string' ? body[name].trim() : '';
}

function parseKeywords(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean).slice(0, 12);
  }
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 12);
}

/**
 * Valide les champs éditoriaux. La rubrique est résolue depuis la taxonomie
 * courante (base de données ou repli) afin d'accepter les rubriques ajoutées
 * par l'administration sans modifier le code.
 */
async function validateFields(body) {
  const title = field(body, 'title');
  const category = await findCategory(field(body, 'category'));
  const subcategory = await findSubcategory(category, field(body, 'subcategory'));
  const city = field(body, 'city');
  const country = field(body, 'country') || 'Cameroun';
  const takenAt = field(body, 'taken_at');
  const caption = field(body, 'caption');
  const license = LICENSE_VALUES[field(body, 'license_type').toLowerCase()];

  if (!title || title.length > 180) {
    return { problem: 'Renseignez un titre éditorial (180 caractères maximum).' };
  }
  if (!category) return { problem: 'Choisissez une rubrique principale valide.' };
  if (!subcategory) return { problem: 'Choisissez un sous-thème valide de cette rubrique.' };
  if (!city) return { problem: 'Renseignez la ville de prise de vue.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(takenAt) || Number.isNaN(Date.parse(takenAt))) {
    return { problem: 'Renseignez une date de prise de vue valide.' };
  }
  if (!caption) return { problem: 'Renseignez la légende de la photo.' };
  if (!license) return { problem: 'Choisissez un type de licence (éditoriale ou commerciale).' };

  return {
    values: {
      title,
      category: category.label,
      subcategory: subcategory.label,
      city,
      country,
      taken_at: takenAt,
      caption,
      tags: parseKeywords(body.keywords),
      license_type: license,
    },
  };
}

/** Upload d'une image dans catalog-photos ; renvoie { path, url }. */
async function uploadImage(userId, file, prefix) {
  const extension = EXTENSION_BY_MIME[file.mimetype] || '.bin';
  const path = `${userId}/${crypto.randomUUID()}-${prefix}${extension}`;

  const { error } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(path, file.buffer, { contentType: file.mimetype, upsert: false });

  if (error) {
    console.error('[photos] upload :', error.message);
    throw new Error('Impossible d\'uploader la photo dans le catalogue.');
  }

  const { data } = supabaseAdmin.storage.from(BUCKET).getPublicUrl(path);
  return { path, url: data.publicUrl };
}

/** Évite de laisser des fichiers orphelins si l'insertion en base échoue. */
async function removeUploaded(paths) {
  if (!paths.length) return;
  const { error } = await supabaseAdmin.storage.from(BUCKET).remove(paths);
  if (error) console.error('[photos] nettoyage storage :', error.message);
}

// ---------------------------------------------------------------------------
// POST /api/photos — soumission d'une photo (+ 3 images secondaires maximum)
// ---------------------------------------------------------------------------
router.post('/photos', requireAuth, requirePhotographer, uploadSubmission, async (req, res, next) => {
  const uploaded = [];
  try {
    if (!ensureAdminClient(res)) return;

    const files = req.files || {};
    const mainFile = files.photo && files.photo[0];
    const secondaryFiles = files.secondary_photos || [];
    if (!mainFile) return res.status(400).json({ error: 'Ajoutez une photo haute résolution (JPEG, PNG ou WebP).' });
    if (secondaryFiles.length > MAX_SECONDARY) {
      return res.status(400).json({ error: `Vous pouvez ajouter au maximum ${MAX_SECONDARY} images secondaires.` });
    }

    const { values, problem } = await validateFields(req.body || {});
    if (problem) return res.status(400).json({ error: problem });

    const userId = req.user.id;
    const mainImage = await uploadImage(userId, mainFile, 'photo');
    uploaded.push(mainImage.path);

    const secondaryImages = [];
    for (let index = 0; index < secondaryFiles.length; index += 1) {
      const image = await uploadImage(userId, secondaryFiles[index], `secondary-${index + 1}`);
      uploaded.push(image.path);
      secondaryImages.push(image.url);
    }

    const payload = {
      photographer_id: userId,
      ...values,
      image_url: mainImage.url,
      secondary_photos: secondaryImages,
      // Plus d'attente de validation : la photo est publiée dès l'upload terminé.
      status: 'published',
    };

    const { data: photo, error: insertError } = await supabaseAdmin
      .from('photos')
      .insert(payload)
      .select(PHOTO_COLUMNS.join(', '))
      .single();

    if (insertError) throw insertError;
    uploaded.length = 0; // Insertion réussie : on conserve les fichiers.

    return res.status(201).json({ photo });
  } catch (error) {
    await removeUploaded(uploaded);
    return next(error);
  }
});

// ---------------------------------------------------------------------------
// GET /api/photos/me — photos soumises par le photographe connecté
// ---------------------------------------------------------------------------
router.get('/photos/me', requireAuth, requirePhotographer, async (req, res, next) => {
  try {
    if (!ensureAdminClient(res)) return;

    const { data: photos, error } = await supabaseAdmin
      .from('photos')
      .select(PHOTO_COLUMNS.join(', '))
      .eq('photographer_id', req.user.id)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) throw error;
    return res.json({ photos: photos || [] });
  } catch (error) {
    return next(error);
  }
});

async function loadOwnedPhoto(req, res) {
  if (!UUID_PATTERN.test(req.params.id)) {
    res.status(400).json({ error: 'Identifiant photo invalide' });
    return null;
  }

  const { data, error } = await supabaseAdmin
    .from('photos')
    .select('id, photographer_id, image_url, secondary_photos')
    .eq('id', req.params.id)
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    res.status(404).json({ error: 'Photo introuvable' });
    return null;
  }
  if (data.photographer_id !== req.user.id) {
    res.status(403).json({ error: 'Cette photo appartient à un autre photographe' });
    return null;
  }
  return data;
}

// ---------------------------------------------------------------------------
// PATCH /api/photos/:id — modifier sa propre photo (rubrique comprise)
// ---------------------------------------------------------------------------
router.patch('/photos/:id', requireAuth, requirePhotographer, async (req, res, next) => {
  try {
    if (!ensureAdminClient(res)) return;

    const photo = await loadOwnedPhoto(req, res);
    if (!photo) return;

    // Le statut reste géré par la modération administrative.
    const { values, problem } = await validateFields(req.body || {});
    if (problem) return res.status(400).json({ error: problem });

    const { data: updated, error } = await supabaseAdmin
      .from('photos')
      .update(values)
      .eq('id', photo.id)
      .eq('photographer_id', req.user.id)
      .select(PHOTO_COLUMNS.join(', '))
      .single();

    if (error) throw error;
    return res.json({ photo: updated });
  } catch (error) {
    return next(error);
  }
});

// ---------------------------------------------------------------------------
// DELETE /api/photos/:id — supprimer sa propre photo et ses fichiers associés
// ---------------------------------------------------------------------------
router.delete('/photos/:id', requireAuth, requirePhotographer, async (req, res, next) => {
  try {
    if (!ensureAdminClient(res)) return;

    const photo = await loadOwnedPhoto(req, res);
    if (!photo) return;

    const secondary = Array.isArray(photo.secondary_photos) ? photo.secondary_photos : [];
    const paths = [photo.image_url, ...secondary]
      .map((url) => {
        const match = String(url || '').match(new RegExp(`/storage/v1/object/public/${BUCKET}/(.+)$`));
        return match ? decodeURIComponent(match[1]) : null;
      })
      .filter(Boolean);

    const { error } = await supabaseAdmin
      .from('photos')
      .delete()
      .eq('id', photo.id)
      .eq('photographer_id', req.user.id);
    if (error) throw error;

    await removeUploaded(paths);
    return res.json({ success: true, id: photo.id });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
