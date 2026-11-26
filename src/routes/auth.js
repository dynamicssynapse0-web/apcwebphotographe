/**
 * APC — Routes publiques d'authentification
 *
 * GET /api/config : configuration publique destinée au client navigateur.
 * GET /api/me     : utilisateur connecté + profil (token Bearer obligatoire).
 */

const { Router } = require('express');
const { publicConfig } = require('../config/supabase');
const { requireAuth } = require('../middleware/auth');

const router = Router();

router.get('/config', (req, res) => {
  // Liste blanche : aucun secret ne peut passer par ici.
  res.json({
    supabaseUrl: publicConfig.supabaseUrl,
    supabaseAnonKey: publicConfig.supabaseAnonKey,
  });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({
    user: {
      id: req.user.id,
      email: req.user.email || null,
    },
    profile: req.profile,
  });
});

module.exports = router;
