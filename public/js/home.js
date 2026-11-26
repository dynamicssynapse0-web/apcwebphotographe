/**
 * APC IMAGES — Accueil éditorial en six sections.
 * Chaque section est un composant autonome ; les données viennent exclusivement
 * des API publiques et de data/pricing.js (source unique des tarifs).
 */

import { renderHeroEditorial, loadHeroVisual } from './components/hero-editorial.js';
import { mountSearch } from './components/search-bar.js';
import { renderQuickAccess, mountQuickAccess } from './components/quick-access.js';
import { renderFeaturedGallery, loadFeaturedPhotos } from './components/featured-gallery.js';
import { renderZonePricing, mountZoneTabs } from './components/zone-pricing.js';
import { renderSubscriptions } from './components/subscriptions.js';
import { renderRules } from './components/rules.js';
import { mountLicenseModal } from './components/license-modal.js';
import { ZONES } from './data/pricing.js';

const root = document.getElementById('home-app');

if (root) {
  root.innerHTML = `
    <div class="ap-home">
      ${renderHeroEditorial()}
      ${renderQuickAccess()}
      ${renderFeaturedGallery()}
      ${renderZonePricing()}
      ${renderSubscriptions()}
      ${renderRules()}
    </div>
  `;

  const openLicense = mountLicenseModal();
  mountSearch(root);
  mountQuickAccess(root);
  loadFeaturedPhotos(root, openLicense);
  loadHeroVisual(root);

  const requestedZone = Number(new URLSearchParams(window.location.search).get('zone'));
  const activateZone = mountZoneTabs(root);
  if (Number.isInteger(requestedZone) && requestedZone >= 1 && requestedZone <= ZONES.length) {
    activateZone(requestedZone - 1);
  }

  // Les sections sont injectées après le parsing : on rejoue le ciblage d'ancre.
  const hash = decodeURIComponent(window.location.hash.slice(1));
  if (hash) {
    requestAnimationFrame(() => {
      const target = document.getElementById(hash);
      if (target) target.scrollIntoView({ block: 'start' });
    });
  }
}
