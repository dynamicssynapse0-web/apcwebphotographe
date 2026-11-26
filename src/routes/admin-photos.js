/**
 * APC — Modération des photos du catalogue (administration).
 *
 * GET   /api/admin/photos?status=pending|published|rejected|all
 * PATCH /api/admin/photos/:id  { status }
 */

const { Router } = require('express');
const { supabaseAdmin } = require('../config/supabase');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { PHOTO_COLUMNS } = require('../data/photo-columns');
const { hiddenUserIds, assertCanManageUser } = require('../data/hierarchy');

const router = Router();

const STATUSES = ['pending', 'published', 'rejected'];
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

router.get('/admin/photos', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!ensureAdminClient(res)) return;

    const status = req.query.status === undefined ? 'pending' : req.query.status;
    if (status !== 'all' && !STATUSES.includes(status)) {
      return res.status(400).json({ error: 'status doit être pending, published, rejected ou all' });
    }

    let query = supabaseAdmin
      .from('photos')
      .select(PHOTO_COLUMNS.join(', '))
      .order('created_at', { ascending: false })
      .limit(100);
    if (status !== 'all') query = query.eq('status', status);

    const { data: photos, error } = await query;
    if (error) throw error;

    const hidden = await hiddenUserIds(req.profile, (photos || []).map((photo) => photo.photographer_id));
    const visible = (photos || []).filter((photo) => !hidden.has(photo.photographer_id));
    return res.json({ photos: visible });
  } catch (error) {
    return next(error);
  }
});

router.patch('/admin/photos/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!ensureAdminClient(res)) return;

    const { status } = req.body || {};
    if (!STATUSES.includes(status)) {
      return res.status(400).json({ error: 'status doit être pending, published ou rejected' });
    }
    if (!UUID_PATTERN.test(req.params.id)) {
      return res.status(400).json({ error: 'Identifiant photo invalide' });
    }

    const { data: existing, error: findError } = await supabaseAdmin
      .from('photos')
      .select('id, photographer_id')
      .eq('id', req.params.id)
      .maybeSingle();
    if (findError) throw findError;
    if (!existing) return res.status(404).json({ error: 'Photo introuvable' });
    if (!await assertCanManageUser(req.profile, existing.photographer_id, res, 'cette photo')) return;

    const { data: photo, error } = await supabaseAdmin
      .from('photos')
      .update({ status })
      .eq('id', req.params.id)
      .select(PHOTO_COLUMNS.join(', '))
      .single();

    if (error) throw error;
    return res.json({ photo });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
