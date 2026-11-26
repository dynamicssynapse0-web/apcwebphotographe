/**
 * APC — Routes des candidatures photographes
 *
 * Montées sur /api :
 *   POST   /api/applications
 *   GET    /api/applications/me
 *   GET    /api/admin/applications
 *   PATCH  /api/admin/applications/:id
 */

const { Router } = require('express');
const crypto = require('node:crypto');
const { supabaseAdmin } = require('../config/supabase');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { uploadApplication } = require('../middleware/upload');
const { hiddenUserIds, assertCanManageUser } = require('../data/hierarchy');

const router = Router();

const PUBLIC_BUCKET = 'portfolio-samples';
const PRIVATE_BUCKET = 'private-docs';
const TEXT_FIELDS = [
  'last_name', 'first_name', 'city', 'country', 'phone', 'whatsapp', 'bio',
];
const STATUS_VALUES = ['pending', 'approved', 'rejected'];
const EXTENSION_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Les écritures passent par le client service_role : sans lui, on refuse proprement. */
function ensureAdminClient(res) {
  if (!supabaseAdmin) {
    res.status(503).json({
      error: 'Fonction indisponible : SUPABASE_SERVICE_ROLE_KEY n\'est pas configurée sur le serveur.',
    });
    return false;
  }
  return true;
}

/** Génère un chemin d'objet sûr : jamais le nom de fichier fourni par le client. */
function objectPath(userId, prefix, file) {
  const extension = EXTENSION_BY_MIME[file.mimetype] || '.bin';
  return `${userId}/${crypto.randomUUID()}-${prefix}${extension}`;
}

async function uploadPublicImage(userId, prefix, file) {
  const filePath = objectPath(userId, prefix, file);
  const { error } = await supabaseAdmin.storage
    .from(PUBLIC_BUCKET)
    .upload(filePath, file.buffer, { contentType: file.mimetype, upsert: false });

  if (error) {
    console.error('[applications] upload public :', error.message);
    throw new Error('Impossible d\'uploader une image dans le bucket public.');
  }

  const { data } = supabaseAdmin.storage.from(PUBLIC_BUCKET).getPublicUrl(filePath);
  return { path: filePath, url: data.publicUrl };
}

function missingTextFields(body) {
  return TEXT_FIELDS.filter((field) => typeof body[field] !== 'string' || !body[field].trim());
}

function extractFiles(req) {
  const files = req.files || {};
  return {
    profilePhoto: files.profile_photo && files.profile_photo[0],
    pressCard: files.press_card && files.press_card[0],
    samples: files.sample_photos || [],
  };
}

// ---------------------------------------------------------------------------
// POST /api/applications — nouvelle candidature ou reprise d'un dossier rejeté
// ---------------------------------------------------------------------------
router.post('/applications', requireAuth, uploadApplication, async (req, res, next) => {
  const uploadedPublic = [];
  const uploadedPrivate = [];

  try {
    if (!ensureAdminClient(res)) return;

    const missing = missingTextFields(req.body || {});
    if (missing.length) {
      return res.status(400).json({ error: 'Champs obligatoires manquants', fields: missing });
    }

    const { profilePhoto, pressCard, samples } = extractFiles(req);
    if (!profilePhoto) {
      return res.status(400).json({ error: 'Le champ profile_photo est obligatoire.' });
    }
    if (samples.length !== 2) {
      return res.status(400).json({ error: 'Le champ sample_photos doit contenir exactement 2 fichiers.' });
    }

    const { data: existing, error: existingError } = await supabaseAdmin
      .from('photographer_applications')
      .select('id, status')
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (existingError) throw existingError;
    if (existing && existing.status !== 'rejected') {
      return res.status(409).json({
        error: 'Une candidature existe déjà pour ce compte.',
        status: existing.status,
      });
    }

    const profileImage = await uploadPublicImage(req.user.id, 'profile', profilePhoto);
    uploadedPublic.push(profileImage.path);

    const sampleUrls = [];
    for (const [index, file] of samples.entries()) {
      const uploaded = await uploadPublicImage(req.user.id, `sample-${index + 1}`, file);
      uploadedPublic.push(uploaded.path);
      sampleUrls.push(uploaded.url);
    }

    let pressCardPath = null;
    if (pressCard) {
      pressCardPath = objectPath(req.user.id, 'press-card', pressCard);
      const { error } = await supabaseAdmin.storage
        .from(PRIVATE_BUCKET)
        .upload(pressCardPath, pressCard.buffer, { contentType: pressCard.mimetype, upsert: false });
      if (error) {
        console.error('[applications] upload carte de presse :', error.message);
        throw new Error('Impossible d\'uploader la carte de presse.');
      }
      uploadedPrivate.push(pressCardPath);
    }

    const payload = {
      user_id: req.user.id,
      last_name: req.body.last_name.trim(),
      first_name: req.body.first_name.trim(),
      city: req.body.city.trim(),
      country: req.body.country.trim(),
      phone: req.body.phone.trim(),
      whatsapp: req.body.whatsapp.trim(),
      bio: req.body.bio.trim(),
      profile_photo_url: profileImage.url,
      sample_photos: sampleUrls,
      press_card_path: pressCardPath,
      status: 'pending',
      rejection_reason: null,
    };

    const query = existing
      ? supabaseAdmin.from('photographer_applications').update(payload).eq('id', existing.id)
      : supabaseAdmin.from('photographer_applications').insert(payload);
    const { data: application, error: saveError } = await query.select().single();

    if (saveError) throw saveError;
    return res.status(existing ? 200 : 201).json({ application });
  } catch (error) {
    // Évite les fichiers orphelins si l'enregistrement en base échoue.
    try {
      if (uploadedPublic.length) {
        await supabaseAdmin.storage.from(PUBLIC_BUCKET).remove(uploadedPublic);
      }
      if (uploadedPrivate.length) {
        await supabaseAdmin.storage.from(PRIVATE_BUCKET).remove(uploadedPrivate);
      }
    } catch (cleanupError) {
      console.error('[applications] nettoyage :', cleanupError.message);
    }
    return next(error);
  }
});

// ---------------------------------------------------------------------------
// GET /api/applications/me — candidature du photographe connecté
// ---------------------------------------------------------------------------
router.get('/applications/me', requireAuth, async (req, res, next) => {
  try {
    if (!ensureAdminClient(res)) return;

    const { data: application, error } = await supabaseAdmin
      .from('photographer_applications')
      .select('*')
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (error) throw error;
    return res.json({ application: application || null });
  } catch (error) {
    return next(error);
  }
});

// ---------------------------------------------------------------------------
// GET /api/admin/applications — liste filtrable + URL signée des cartes de presse
// ---------------------------------------------------------------------------
router.get('/admin/applications', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!ensureAdminClient(res)) return;

    const status = req.query.status;
    if (status !== undefined && !STATUS_VALUES.includes(status)) {
      return res.status(400).json({ error: 'status doit être pending, approved ou rejected' });
    }

    let query = supabaseAdmin
      .from('photographer_applications')
      .select('*')
      .order('created_at', { ascending: false });
    if (status) query = query.eq('status', status);

    const { data: applications, error } = await query;
    if (error) throw error;

    const hidden = await hiddenUserIds(req.profile, (applications || []).map((item) => item.user_id));
    const visible = (applications || []).filter((item) => !hidden.has(item.user_id));

    const withSignedUrls = await Promise.all(visible.map(async (application) => {
      if (!application.press_card_path) return application;

      const { data: signed, error: signError } = await supabaseAdmin.storage
        .from(PRIVATE_BUCKET)
        .createSignedUrl(application.press_card_path, 3600); // 1 heure

      if (signError) {
        console.error('[applications] URL signée :', signError.message);
        return { ...application, press_card_url: null };
      }
      return { ...application, press_card_url: signed.signedUrl };
    }));

    return res.json({ applications: withSignedUrls });
  } catch (error) {
    return next(error);
  }
});

// ---------------------------------------------------------------------------
// PATCH /api/admin/applications/:id — décision d'administration
// ---------------------------------------------------------------------------
router.patch('/admin/applications/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!ensureAdminClient(res)) return;

    const { status, rejection_reason, is_press_accredited } = req.body || {};

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'status doit être approved ou rejected' });
    }
    if (status === 'rejected' && (typeof rejection_reason !== 'string' || !rejection_reason.trim())) {
      return res.status(400).json({ error: 'rejection_reason est obligatoire pour un rejet.' });
    }
    if (is_press_accredited !== undefined && typeof is_press_accredited !== 'boolean') {
      return res.status(400).json({ error: 'is_press_accredited doit être un booléen.' });
    }
    if (!UUID_PATTERN.test(req.params.id)) {
      return res.status(400).json({ error: 'Identifiant de candidature invalide.' });
    }

    const { data: current, error: findError } = await supabaseAdmin
      .from('photographer_applications')
      .select('id, user_id')
      .eq('id', req.params.id)
      .maybeSingle();

    if (findError) throw findError;
    if (!current) {
      return res.status(404).json({ error: 'Candidature introuvable.' });
    }
    if (!await assertCanManageUser(req.profile, current.user_id, res, 'cette candidature')) return;

    const update = {
      status,
      rejection_reason: status === 'rejected' ? rejection_reason.trim() : null,
    };
    if (is_press_accredited !== undefined) update.is_press_accredited = is_press_accredited;

    const { data: application, error: updateError } = await supabaseAdmin
      .from('photographer_applications')
      .update(update)
      .eq('id', req.params.id)
      .select()
      .single();

    if (updateError) throw updateError;

    let profile = null;
    let warning = null;

    if (status === 'approved') {
      let { data: updatedProfile, error: profileError } = await supabaseAdmin
        .from('profiles')
        .update({ role: 'photographer' })
        .eq('id', current.user_id)
        .select()
        .maybeSingle();

      // Certains projets APC n'autorisent que 'admin' et 'journaliste' dans
      // profiles_role_check. On applique alors le rôle contributeur existant
      // plutôt que de faire échouer toute la décision.
      if (profileError && profileError.code === '23514') {
        warning = "Rôle « photographer » refusé par la contrainte profiles_role_check. Rôle « journaliste » appliqué à la place. Exécutez la migration SQL fournie pour activer « photographer ».";
        const fallback = await supabaseAdmin
          .from('profiles')
          .update({ role: 'journaliste' })
          .eq('id', current.user_id)
          .select()
          .maybeSingle();
        if (fallback.error) throw fallback.error;
        updatedProfile = fallback.data;
      } else if (profileError) {
        throw profileError;
      }

      profile = updatedProfile;
      if (!profile) {
        warning = 'Candidature approuvée, mais aucun profil utilisateur n’a été trouvé pour mettre à jour le rôle.';
      }
    }

    return res.json(warning ? { application, profile, warning } : { application, profile });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
