/**
 * APC — Configuration Multer pour les candidatures photographes
 *
 * Stockage en mémoire : les fichiers sont envoyés directement dans Supabase Storage,
 * aucun fichier n'est écrit sur le disque local.
 */

const multer = require('multer');

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 Mo
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const storage = multer.memoryStorage();

function fileFilter(req, file, callback) {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    const error = new Error('Format non accepté : utilisez JPEG, PNG ou WebP.');
    error.status = 400;
    error.code = 'INVALID_FILE_TYPE';
    return callback(error);
  }
  return callback(null, true);
}

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_FILE_SIZE, files: 4 },
});

// profile_photo : 1 max | press_card : 1 max (optionnel) | sample_photos : 2 max
// Le nombre exact de sample_photos est vérifié dans la route.
const uploadApplication = upload.fields([
  { name: 'profile_photo', maxCount: 1 },
  { name: 'press_card', maxCount: 1 },
  { name: 'sample_photos', maxCount: 2 },
]);

// Espace de travail : 1 photo principale + jusqu'à 3 images secondaires.
const uploadSubmission = upload.fields([
  { name: 'photo', maxCount: 1 },
  { name: 'secondary_photos', maxCount: 3 },
]);

module.exports = { upload, uploadApplication, uploadSubmission, MAX_FILE_SIZE, ALLOWED_MIME_TYPES };
