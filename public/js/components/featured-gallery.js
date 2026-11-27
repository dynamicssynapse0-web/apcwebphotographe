import { renderPhotoCard } from './photo-card.js';

export function renderFeaturedGallery() {
  return `
    <section class="section ap-featured" id="dernieres-photos">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow">À la une</span>
          <h2>Les dernières publications</h2>
          <p>
            Des images publiées par nos photographes, avec le crédit complet,
            le profil du photographe et le détail de la licence en un clic.
          </p>
        </div>
        <div class="ap-photo-grid" id="featured-photos-grid" aria-live="polite">
          <p class="ap-empty">Chargement des publications…</p>
        </div>
        <div class="ap-featured-footer">
          <span class="ap-featured-proof"><span aria-hidden="true">✓</span> Uniquement des photos publiées et créditées</span>
          <a class="ap-featured-directory" href="/journalistes">Découvrir les journalistes <span aria-hidden="true">→</span></a>
        </div>
      </div>
    </section>
  `;
}

export async function loadFeaturedPhotos(root, openLicense) {
  const grid = root.querySelector('#featured-photos-grid');
  if (!grid) return;

  try {
    const response = await fetch('/api/public/photos/latest?limit=6', { credentials: 'same-origin' });
    if (response.status === 404) {
      throw new Error('API introuvable : ouvrez le site via http://localhost:3000 et démarrez le serveur APC');
    }
    if (!response.ok) throw new Error(`Erreur ${response.status}`);
    const payload = await response.json();
    const photos = Array.isArray(payload.photos) ? payload.photos : [];

    if (!photos.length) {
      grid.innerHTML = `
        <div class="ap-empty">
          <p>Aucune publication dans cette rubrique pour le moment.</p>
          <a class="ap-back" href="/journalistes">Découvrir les journalistes <span aria-hidden="true">→</span></a>
        </div>
      `;
      return;
    }

    const byId = new Map(photos.map((photo) => [String(photo.id), photo]));
    grid.innerHTML = photos.map((photo) => renderPhotoCard(photo, { featured: true })).join('');

    grid.addEventListener('click', (event) => {
      const button = event.target.closest('[data-license-id]');
      if (!button || typeof openLicense !== 'function') return;
      const photo = byId.get(String(button.dataset.licenseId));
      if (photo) openLicense(photo);
    });
  } catch (error) {
    grid.innerHTML = `<p class="ap-empty">Catalogue momentanément indisponible (${error.message}).</p>`;
  }
}
