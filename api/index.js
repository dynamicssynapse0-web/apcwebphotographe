/**
 * APC — Fonction Vercel : expose toute l'application Express sur /api/*.
 * Ne pas appeler app.listen() ici : Vercel gère le cycle de vie de la requête.
 */

module.exports = require('../src/app');
