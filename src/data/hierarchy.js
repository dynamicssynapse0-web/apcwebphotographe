/**
 * APC — Hiérarchie des administrateurs.
 *
 * super_admin : administrateur principal, voit tous les profils.
 * admin       : second administrateur, mêmes pouvoirs mais ne voit pas le
 *               profil de l'administrateur principal dans l'espace admin.
 */

const { supabaseAdmin } = require('../config/supabase');

const ADMIN_ROLES = new Set(['admin', 'super_admin']);

function isAdminRole(role) {
  return ADMIN_ROLES.has(role);
}

function isSuperAdmin(profile) {
  return Boolean(profile && profile.role === 'super_admin');
}

function canSeeProfile(viewer, target) {
  if (!viewer || !target) return true;
  return !(viewer.role === 'admin' && target.role === 'super_admin');
}

/** IDs des profils masqués pour cet administrateur. */
async function hiddenUserIds(viewer, userIds) {
  const ids = [...new Set((userIds || []).filter(Boolean))];
  if (!viewer || viewer.role !== 'admin' || !ids.length) return new Set();

  const { data, error } = await supabaseAdmin
    .from('profiles')
    .select('id, role')
    .in('id', ids);
  if (error) throw error;

  return new Set((data || []).filter((profile) => profile.role === 'super_admin').map((profile) => profile.id));
}

/** Empêche un second admin de consulter ou modifier une ressource du principal. */
async function assertCanManageUser(viewer, userId, res, label = 'ressource') {
  if (!viewer || viewer.role !== 'admin' || !userId) return true;

  const { data, error } = await supabaseAdmin
    .from('profiles')
    .select('id, role')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;

  if (data && data.role === 'super_admin') {
    res.status(403).json({
      error: `Accès refusé : ${label} appartient à l’administrateur principal.`,
    });
    return false;
  }
  return true;
}

module.exports = {
  ADMIN_ROLES,
  isAdminRole,
  isSuperAdmin,
  canSeeProfile,
  hiddenUserIds,
  assertCanManageUser,
};
