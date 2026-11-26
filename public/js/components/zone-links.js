/** Accès direct aux 6 zones de la grille tarifaire, depuis une page catalogue. */
import { ZONES } from '../data/pricing.js';

export function renderZoneLinks() {
  return ZONES.map((zone) => `
    <a class="ap-zone-jump-link" href="/?zone=${zone.number}#tarifs" title="Ouvrir la grille : ${zone.region}">
      <span class="ap-zone-jump-num">${String(zone.number).padStart(2, '0')}</span>
      <span>${zone.region}</span>
    </a>
  `).join('');
}

if (typeof document !== 'undefined') {
  const container = document.getElementById('zone-links');
  if (container) container.innerHTML = renderZoneLinks();
}
