/**
 * APC — Administration des rubriques du catalogue.
 *
 * GET    /api/admin/rubrics
 * POST   /api/admin/rubrics                         { label, slug?, sort_order? }
 * PATCH  /api/admin/rubrics/:id                     { label?, slug?, sort_order? }
 * DELETE /api/admin/rubrics/:id
 * POST   /api/admin/rubrics/:id/subcategories       { label, slug?, sort_order? }
 * PATCH  /api/admin/rubrics/:id/subcategories/:subId { label?, slug?, sort_order? }
 * DELETE /api/admin/rubrics/:id/subcategories/:subId
 */

const { Router } = require('express');
const { supabaseAdmin } = require('../config/supabase');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { refreshCategories, normalize } = require('../data/taxonomy-store');

const router = Router();

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function ensureAdminClient(res) {
  if (!supabaseAdmin) {
    res.status(503).json({
      error: 'Fonction indisponible : SUPABASE_SERVICE_ROLE_KEY n\'est pas configurée sur le serveur.',
    });
    return false;
  }
  return true;
}

function text(body, name) {
  return typeof body[name] === 'string' ? body[name].trim() : '';
}

function readOrder(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const order = Number.parseInt(value, 10);
  return Number.isFinite(order) ? order : fallback;
}

function makeSlug(label, proposed) {
  const slug = normalize(String(proposed || '').trim() || label);
  return slug || null;
}

function isConflict(error) {
  return error && (error.code === '23505' || /duplicate key/i.test(String(error.message || '')));
}

function invalidId(res, id) {
  if (UUID_PATTERN.test(id)) return false;
  res.status(400).json({ error: 'Identifiant invalide' });
  return true;
}

async function loadRubric(id, res) {
  const { data, error } = await supabaseAdmin
    .from('rubrics')
    .select('id, label, slug, sort_order')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    res.status(404).json({ error: 'Rubrique introuvable' });
    return null;
  }
  return data;
}

async function loadSubcategory(id, rubricId, res) {
  const { data, error } = await supabaseAdmin
    .from('rubric_subcategories')
    .select('id, rubric_id, label, slug, sort_order')
    .eq('id', id)
    .eq('rubric_id', rubricId)
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    res.status(404).json({ error: 'Sous-rubrique introuvable' });
    return null;
  }
  return data;
}

/** Un renommage doit suivre les photos déjà classées dans cette rubrique. */
async function renamePhotos(column, oldLabel, newLabel, rubricLabel) {
  if (!oldLabel || !newLabel || oldLabel === newLabel) return;

  let query = supabaseAdmin
    .from('photos')
    .update({ [column]: newLabel })
    .eq(column, oldLabel);
  if (column === 'subcategory' && rubricLabel) query = query.eq('category', rubricLabel);

  const { error } = await query;
  if (error) console.error('[rubrics] renommage des photos impossible :', error.message);
}

async function countPhotos(column, label, rubricLabel) {
  let query = supabaseAdmin
    .from('photos')
    .select('id', { count: 'exact', head: true })
    .eq(column, label);
  if (column === 'subcategory' && rubricLabel) query = query.eq('category', rubricLabel);
  const { count, error } = await query;
  if (error) throw error;
  return count || 0;
}

async function respond(res, payload, status = 200) {
  const categories = await refreshCategories();
  return res.status(status).json({ ...payload, categories });
}

// GET /api/admin/rubrics — arborescence complète, toujours à jour.
router.get('/admin/rubrics', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!ensureAdminClient(res)) return;
    return res.json({ categories: await refreshCategories() });
  } catch (error) {
    return next(error);
  }
});

// POST /api/admin/rubrics
router.post('/admin/rubrics', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!ensureAdminClient(res)) return;

    const label = text(req.body || {}, 'label');
    const slug = makeSlug(label, text(req.body || {}, 'slug'));
    if (!label || !slug) return res.status(400).json({ error: 'Renseignez un libellé de rubrique valide.' });

    const { data, error } = await supabaseAdmin
      .from('rubrics')
      .insert({ label, slug, sort_order: readOrder((req.body || {}).sort_order, 0) })
      .select('id, label, slug, sort_order')
      .single();
    if (isConflict(error)) return res.status(409).json({ error: 'Cette rubrique existe déjà.' });
    if (error) throw error;

    return await respond(res, { rubric: data }, 201);
  } catch (error) {
    return next(error);
  }
});

// PATCH /api/admin/rubrics/:id
router.patch('/admin/rubrics/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!ensureAdminClient(res)) return;
    if (invalidId(res, req.params.id)) return;

    const rubric = await loadRubric(req.params.id, res);
    if (!rubric) return;

    const body = req.body || {};
    const label = text(body, 'label') || rubric.label;
    const slug = makeSlug(label, text(body, 'slug') || rubric.slug);
    if (!label || !slug) return res.status(400).json({ error: 'Libellé ou identifiant de rubrique invalide.' });

    const { data, error } = await supabaseAdmin
      .from('rubrics')
      .update({ label, slug, sort_order: readOrder(body.sort_order, rubric.sort_order) })
      .eq('id', rubric.id)
      .select('id, label, slug, sort_order')
      .single();
    if (isConflict(error)) return res.status(409).json({ error: 'Ce libellé ou cet identifiant est déjà utilisé.' });
    if (error) throw error;

    await renamePhotos('category', rubric.label, label, label);
    return await respond(res, { rubric: data });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/admin/rubrics/:id
router.delete('/admin/rubrics/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!ensureAdminClient(res)) return;
    if (invalidId(res, req.params.id)) return;

    const rubric = await loadRubric(req.params.id, res);
    if (!rubric) return;

    const used = await countPhotos('category', rubric.label, rubric.label);
    if (used > 0) {
      return res.status(409).json({
        error: `${used} photo(s) utilisent encore cette rubrique. Modifiez leur rubrique avant de la supprimer.`,
      });
    }

    const { error } = await supabaseAdmin.from('rubrics').delete().eq('id', rubric.id);
    if (error) throw error;
    return await respond(res, { deleted: rubric.id });
  } catch (error) {
    return next(error);
  }
});

// POST /api/admin/rubrics/:id/subcategories
router.post('/admin/rubrics/:id/subcategories', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!ensureAdminClient(res)) return;
    if (invalidId(res, req.params.id)) return;

    const rubric = await loadRubric(req.params.id, res);
    if (!rubric) return;

    const body = req.body || {};
    const label = text(body, 'label');
    const slug = makeSlug(label, text(body, 'slug'));
    if (!label || !slug) return res.status(400).json({ error: 'Renseignez un libellé de sous-rubrique valide.' });

    const { data, error } = await supabaseAdmin
      .from('rubric_subcategories')
      .insert({
        rubric_id: rubric.id,
        label,
        slug,
        sort_order: readOrder(body.sort_order, 0),
      })
      .select('id, rubric_id, label, slug, sort_order')
      .single();
    if (isConflict(error)) return res.status(409).json({ error: 'Cette sous-rubrique existe déjà.' });
    if (error) throw error;

    return await respond(res, { subcategory: data }, 201);
  } catch (error) {
    return next(error);
  }
});

// PATCH /api/admin/rubrics/:id/subcategories/:subId
router.patch('/admin/rubrics/:id/subcategories/:subId', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!ensureAdminClient(res)) return;
    if (invalidId(res, req.params.id) || invalidId(res, req.params.subId)) return;

    const rubric = await loadRubric(req.params.id, res);
    if (!rubric) return;
    const subcategory = await loadSubcategory(req.params.subId, rubric.id, res);
    if (!subcategory) return;

    const body = req.body || {};
    const label = text(body, 'label') || subcategory.label;
    const slug = makeSlug(label, text(body, 'slug') || subcategory.slug);
    if (!label || !slug) return res.status(400).json({ error: 'Libellé ou identifiant de sous-rubrique invalide.' });

    const { data, error } = await supabaseAdmin
      .from('rubric_subcategories')
      .update({ label, slug, sort_order: readOrder(body.sort_order, subcategory.sort_order) })
      .eq('id', subcategory.id)
      .select('id, rubric_id, label, slug, sort_order')
      .single();
    if (isConflict(error)) return res.status(409).json({ error: 'Ce libellé ou cet identifiant est déjà utilisé.' });
    if (error) throw error;

    await renamePhotos('subcategory', subcategory.label, label, rubric.label);
    return await respond(res, { subcategory: data });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/admin/rubrics/:id/subcategories/:subId
router.delete('/admin/rubrics/:id/subcategories/:subId', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!ensureAdminClient(res)) return;
    if (invalidId(res, req.params.id) || invalidId(res, req.params.subId)) return;

    const rubric = await loadRubric(req.params.id, res);
    if (!rubric) return;
    const subcategory = await loadSubcategory(req.params.subId, rubric.id, res);
    if (!subcategory) return;

    const used = await countPhotos('subcategory', subcategory.label, rubric.label);
    if (used > 0) {
      return res.status(409).json({
        error: `${used} photo(s) utilisent encore cette sous-rubrique. Modifiez leur sous-thème avant de la supprimer.`,
      });
    }

    const { error } = await supabaseAdmin
      .from('rubric_subcategories')
      .delete()
      .eq('id', subcategory.id);
    if (error) throw error;
    return await respond(res, { deleted: subcategory.id });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
