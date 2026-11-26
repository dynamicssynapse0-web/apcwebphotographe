/**
 * APC — Serveur Express 5
 * Point d'entrée de l'application : API JSON + fichiers statiques du dossier public/.
 */

require('dotenv').config({ quiet: true });

const path = require('node:path');
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { supabase, supabaseAdmin } = require('./src/config/supabase');
const authRoutes = require('./src/routes/auth');
const applicationsRoutes = require('./src/routes/applications');
const photosRoutes = require('./src/routes/photos');
const publicPhotosRoutes = require('./src/routes/public-photos');
const adminPhotosRoutes = require('./src/routes/admin-photos');
const adminRubricsRoutes = require('./src/routes/admin-rubrics');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

// Middlewares globaux
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Clients Supabase disponibles pour les middlewares et les routes
app.locals.supabase = supabase;
app.locals.supabaseAdmin = supabaseAdmin;

// ---------------------------------------------------------------------------
// Routes API
// ---------------------------------------------------------------------------

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: Math.round(process.uptime()),
    supabase: Boolean(supabase),
    supabaseAdmin: Boolean(supabaseAdmin),
  });
});

// /api/config est publique, /api/me est protégée par requireAuth.
app.use('/api', authRoutes);
app.use('/api', applicationsRoutes);
app.use('/api', photosRoutes);
app.use('/api', publicPhotosRoutes);
app.use('/api', adminPhotosRoutes);
app.use('/api', adminRubricsRoutes);

// ---------------------------------------------------------------------------
// Pages dynamiques du catalogue : on réécrit vers les templates statiques.
// ---------------------------------------------------------------------------

app.get(/^\/rubrique(?:\/.*)?$/, (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'rubrique.html'));
});

app.get(/^\/journalistes?(?:\/.*)?$/, (req, res) => {
  const template = req.path.startsWith('/journaliste/') ? 'journaliste.html' : 'photographes.html';
  res.sendFile(path.join(PUBLIC_DIR, template));
});

app.get(/^\/photographes(?:\/.*)?$/, (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'photographes.html'));
});

app.get(/^\/photographe(?:\/.*)?$/, (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'photographe.html'));
});

// ---------------------------------------------------------------------------
// Fichiers statiques et page d'accueil
// ---------------------------------------------------------------------------

app.use(express.static(PUBLIC_DIR));

app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Route API introuvable' });
  }
  res.status(404).type('text/plain').send('Page introuvable');
});

// ---------------------------------------------------------------------------
// Gestion des erreurs
// ---------------------------------------------------------------------------

function isNetworkError(error) {
  const message = String((error && error.message) || '');
  return /fetch failed|ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|timeout|network/i.test(message);
}

function schemaErrorMessage(error) {
  const code = error && error.code;
  if (code === '42P01') return 'Configuration de la base : une table Supabase est manquante.';
  if (code === '42703') {
    const match = /column\s+([\w.]+)\s+does not exist/i.exec(String(error.message || ''));
    return `Configuration de la base : colonne manquante${match ? ` (${match[1]})` : ''}.`;
  }
  return null;
}

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  // Erreurs Multer : taille, nombre de fichiers, champ inattendu…
  if (err instanceof multer.MulterError) {
    const messages = {
      LIMIT_FILE_SIZE: 'Fichier trop volumineux (10 Mo maximum).',
      LIMIT_FILE_COUNT: 'Trop de fichiers envoyés (1 photo principale et 3 images secondaires maximum).',
      LIMIT_UNEXPECTED_FILE: `Champ inattendu ou trop de fichiers pour « ${err.field || 'inconnu'} ».`,
    };
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({ error: messages[err.code] || 'Erreur lors du téléversement.' });
  }

  // Format de fichier refusé par notre fileFilter.
  if (err && err.code === 'INVALID_FILE_TYPE') {
    return res.status(400).json({ error: err.message });
  }

  // Corps JSON mal formé.
  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({ error: 'Corps JSON invalide.' });
  }

  // Erreurs applicatives explicites (validation, conflits…).
  if (err && Number.isInteger(err.status) && err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }

  // Incidents identifiables : réseau Supabase ou schéma de base incohérent.
  if (isNetworkError(err)) {
    console.error('[APC] Supabase injoignable :', err.message);
    return res.status(502).json({
      error: 'Impossible de joindre Supabase. Vérifiez la connexion internet et SUPABASE_URL.',
    });
  }

  const schemaError = schemaErrorMessage(err);
  if (schemaError) {
    console.error('[APC] Schéma Supabase :', err.message);
    return res.status(500).json({ error: schemaError });
  }

  // Ne jamais exposer les détails internes (clés, requêtes, chemins…).
  console.error('[APC] Erreur interne :', err);
  return res.status(500).json({ error: 'Erreur interne du serveur' });
});

// ---------------------------------------------------------------------------
// Démarrage
// ---------------------------------------------------------------------------

app.listen(PORT, () => {
  console.log(`[APC] Serveur prêt sur http://localhost:${PORT}`);
});
