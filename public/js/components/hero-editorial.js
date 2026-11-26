import { BRAND } from '../data/pricing.js';
import { renderSearchBar } from './search-bar.js';

export function renderHeroEditorial() {
  return `
    <section class="ap-hero-editorial" id="top">
      <div class="container ap-hero-shell">
        <div class="ap-hero-copy">
          <span class="ap-hero-badge"><span class="ap-hero-dot" aria-hidden="true"></span>${BRAND.tagline}</span>
          <h1>Des images <span class="ap-hero-highlight">authentiques</span> d’Afrique et du monde.</h1>
          <p>
            ${BRAND.name}, la banque d’images des médias, des marques et des ONG.
            Des photos prises sur le terrain, licenciées simplement, avec
            ${BRAND.photographerShare} % de chaque vente reversés au photographe.
          </p>

          ${renderSearchBar()}

          <div class="ap-hero-actions">
            <a class="btn btn-primary" href="#dernieres-photos">Explorer la banque d’images <span aria-hidden="true">→</span></a>
            <a class="btn btn-outline-white" href="devenir-contributeur.html">Vendre mes photos — 60 % reversés <span aria-hidden="true">→</span></a>
          </div>

          <div class="ap-hero-stats" aria-label="Chiffres clés APC Images">
            <div><strong>6</strong><span>zones tarifaires</span></div>
            <div><strong>60 %</strong><span>reversés au photographe</span></div>
            <div><strong>12 mois</strong><span>d’usage par licence</span></div>
          </div>
        </div>

        <div class="ap-hero-media" id="hero-media">
          <div class="ap-hero-placeholder" aria-hidden="true">
            <span class="ap-hero-placeholder-label">APC IMAGES</span>
            <span class="ap-hero-placeholder-tags">
              <span>Douala</span><span>Lions Indomptables</span><span>Ngondo</span>
              <span>Kribi</span><span>Elite One</span><span>Cacao</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  `;
}

/** Alimente le visuel avec la dernière photo publiée, avec repli typographique. */
export async function loadHeroVisual(root) {
  const media = root.querySelector('#hero-media');
  if (!media) return;

  try {
    const response = await fetch('/api/public/photos/latest?limit=1', { credentials: 'same-origin' });
    if (!response.ok) throw new Error(`Erreur ${response.status}`);
    const payload = await response.json();
    const photo = Array.isArray(payload.photos) ? payload.photos[0] : null;
    if (!photo || !photo.imageUrl) return;

    const image = document.createElement('img');
    image.src = photo.imageUrl;
    image.alt = photo.title || 'Photographie publiée sur APC Images';
    image.loading = 'eager';
    image.decoding = 'async';

    const badge = document.createElement('span');
    badge.className = 'ap-hero-photo-badge';
    badge.textContent = [photo.category, photo.subcategory].filter(Boolean).join(' · ');

    media.replaceChildren(image, badge);
  } catch {
    // Le repli typographique reste affiché si le catalogue est indisponible.
  }
}
