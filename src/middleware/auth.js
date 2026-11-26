/**
 * APC — Middlewares d'authentification
 */

const { supabase, supabaseAdmin } = require('../config/supabase');

/**
 * Vérifie le JWT fourni dans l'en-tête Authorization: Bearer <token>,
 * charge le profil associé et attache req.user / req.profile.
 */
async function requireAuth(req, res, next) {
  try {
    const authorization = req.headers.authorization || '';
    const match = /^Bearer\s+(.+)$/i.exec(authorization.trim());

    if (!match) {
      return res.status(401).json({ error: 'Token manquant (Authorization: Bearer <token>)' });
    }

    const token = match[1].trim();
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data || !data.user) {
      return res.status(401).json({ error: 'Token invalide ou expiré' });
    }

    // Lecture avec le client privilégié lorsque disponible, afin de fonctionner
    // même si la table profiles est protégée par des RLS restrictives.
    const client = supabaseAdmin || supabase;
    const { data: profile, error: profileError } = await client
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .maybeSingle();

    if (profileError) throw profileError;
    if (!profile) {
      return res.status(404).json({ error: 'Profil utilisateur introuvable' });
    }

    req.user = data.user;
    req.profile = profile;
    return next();
  } catch (error) {
    // Ne jamais journaliser le token ni la clé d'API.
    const message = String(error.message || '');
    if (/fetch failed|ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|timeout|network/i.test(message)) {
      console.error('[auth] Supabase injoignable :', message);
      return res.status(502).json({ error: 'Impossible de joindre Supabase pour vérifier le token.' });
    }
    console.error('[auth] Échec de vérification :', message);
    return res.status(500).json({ error: 'Erreur lors de la vérification du token' });
  }
}

/**
 * Vérifie que le profil authentifié est administrateur.
 * `super_admin` (principal) et `admin` (second) ont les mêmes pouvoirs ;
 * la visibilité du profil principal est filtrée séparément dans les routes.
 */
function requireAdmin(req, res, next) {
  if (!req.user || !req.profile) {
    return res.status(401).json({ error: 'Authentification requise' });
  }
  if (req.profile.role !== 'admin' && req.profile.role !== 'super_admin') {
    return res.status(403).json({ error: 'Accès réservé aux administrateurs' });
  }
  return next();
}

/** Réserve une action à l'administrateur principal. */
function requireSuperAdmin(req, res, next) {
  if (!req.user || !req.profile) {
    return res.status(401).json({ error: 'Authentification requise' });
  }
  if (req.profile.role !== 'super_admin') {
    return res.status(403).json({ error: 'Accès réservé à l’administrateur principal' });
  }
  return next();
}

/**
 * Réserve une route aux photographes APC.
 *
 * Le schéma de production peut encore limiter profiles.role_check à
 * 'admin' / 'journaliste' : dans ce cas, un dossier approuvé donne aussi
 * accès à l'espace de travail (voir supabase/allow_photographer_role.sql).
 */
async function requirePhotographer(req, res, next) {
  if (!req.user || !req.profile) {
    return res.status(401).json({ error: 'Authentification requise' });
  }

  if (req.profile.role === 'photographer') return next();

  if (req.profile.role === 'journaliste') {
    try {
      const client = supabaseAdmin || supabase;
      const { data, error } = await client
        .from('photographer_applications')
        .select('id')
        .eq('user_id', req.user.id)
        .eq('status', 'approved')
        .maybeSingle();

      if (error) throw error;
      if (data) return next();
    } catch (error) {
      console.error('[auth] Vérification photographe :', error.message);
      return res.status(500).json({ error: 'Impossible de vérifier le statut photographe' });
    }
  }

  return res.status(403).json({
    error: 'Accès réservé aux photographes APC (candidature approuvée requise)',
  });
}

module.exports = { requireAuth, requireAdmin, requireSuperAdmin, requirePhotographer };
