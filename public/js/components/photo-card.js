/** Carte de publication partagée entre l'accueil et les pages du catalogue. */

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function avatarHtml(author) {
  const name = escapeHtml(author.name || 'Photographe APC');
  if (author.avatar) {
    return `<img class="ap-avatar" src="${escapeHtml(author.avatar)}" alt="Portrait de ${name}" loading="lazy">`;
  }
  const initial = (author.name || 'A').trim().charAt(0).toUpperCase();
  return `<span class="ap-avatar ap-avatar-fallback" aria-hidden="true">${escapeHtml(initial)}</span>`;
}

/**
 * @param {object} photo  Photo normalisée renvoyée par /api/public/photos/*
 * @param {object} options { showMore?: boolean, featured?: boolean }
 */
export function renderPhotoCard(photo, options = {}) {
  const author = photo.author || {};
  const name = escapeHtml(author.name || 'Photographe APC');
  const title = escapeHtml(photo.title || 'Photo APC Images');
  const subcategory = escapeHtml(photo.subcategory || 'Catalogue');
  const category = escapeHtml(photo.category || 'APC Images');
  const image = photo.imageUrl ? escapeHtml(photo.imageUrl) : '';
  const href = escapeHtml(author.profileUrl || '#');
  const showMore = options.showMore !== false;
  const featured = options.featured === true;

  return `
    <article class="ap-photo-card" data-photo-id="${escapeHtml(photo.id || '')}">
      <div class="ap-photo-media" data-license-id="${escapeHtml(photo.id || '')}" role="button" tabindex="0" aria-label="Obtenir une licence pour ${title}">
        ${image
          ? `<img src="${image}" alt="${title}" loading="lazy" decoding="async" draggable="false">`
          : '<span class="ap-photo-placeholder">Photo en cours de publication</span>'}
        <span class="ap-photo-lock" aria-hidden="true"><span class="ap-photo-lock-icon">🔒</span> Télécharger avec licence</span>
        ${featured ? `<span class="ap-photo-rubric">${category} · ${subcategory}</span>` : ''}
      </div>
      <div class="ap-photo-body">
        ${featured ? '' : `<span class="ap-photo-topic">${category} · ${subcategory}</span>`}
        <h3>${title}</h3>
        ${photo.caption ? `<p class="ap-photo-caption">${escapeHtml(photo.caption)}</p>` : ''}
        <div class="ap-photo-author">
          ${avatarHtml(author)}
          <div class="ap-photo-author-text">
            <strong>${name}</strong>
            <span>Photo : ${name} / APC Images</span>
          </div>
        </div>
        ${featured ? `
          <div class="ap-photo-actions">
            <a class="btn btn-outline-green" href="${href}">Voir plus <span aria-hidden="true">→</span></a>
            <button class="btn btn-download" type="button" data-license-id="${escapeHtml(photo.id || '')}">
              Télécharger
            </button>
          </div>
        ` : `
          ${showMore ? `
            <a class="ap-photo-more" href="${href}">
              Voir plus de photos de ${name} sur ${subcategory} <span aria-hidden="true">→</span>
            </a>
          ` : ''}
          <a class="ap-photo-buy" href="/?zone=1#tarifs" data-license-id="${escapeHtml(photo.id || '')}" title="Obtenir une licence pour télécharger cette photo">
            <span aria-hidden="true">🔒</span> Télécharger / Acheter
          </a>
        `}
      </div>
    </article>
  `;
}
