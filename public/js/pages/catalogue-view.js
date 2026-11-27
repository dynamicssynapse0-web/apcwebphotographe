import { renderPhotoCard } from '../components/photo-card.js';
import { registerCataloguePhotos } from '../components/photo-download-gate.js';

export function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

export function setHeading({ title, subtitle, breadcrumb = [] }) {
  document.title = `${title} — APC IMAGES`;
  const heading = document.getElementById('page-title');
  const sub = document.getElementById('page-subtitle');
  const crumb = document.getElementById('page-breadcrumb');
  if (heading) heading.textContent = title;
  if (sub) sub.textContent = subtitle || '';
  if (crumb) {
    const parts = ['<a href="/">Accueil</a>'];
    breadcrumb.forEach((item, index) => {
      parts.push('<span aria-hidden="true">/</span>');
      parts.push(item.href && index < breadcrumb.length - 1
        ? `<a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a>`
        : `<span>${escapeHtml(item.label)}</span>`);
    });
    crumb.innerHTML = parts.join('');
  }
}

export function renderPhotos(photos, options = {}) {
  const grid = document.getElementById('catalogue-results');
  if (!grid) return;
  if (!photos.length) {
    grid.innerHTML = `
      <div class="ap-empty">
        <p>${escapeHtml(options.emptyMessage || 'Aucune publication dans cette rubrique pour le moment')}</p>
        <a class="ap-back" href="/">← Retour à l'accueil</a>
      </div>
    `;
    return;
  }
  grid.innerHTML = `<div class="ap-photo-grid">${photos.map((photo) => renderPhotoCard(photo, options)).join('')}</div>`;
  registerCataloguePhotos(photos);
}

export function showError(error) {
  renderPhotos([], { emptyMessage: `Catalogue indisponible : ${error.message}` });
}
