import { MENU } from '../data/pricing.js';

/** Sous-sujets mis en avant : un mix des six rubriques, tous cliquables. */
const POPULAR = [
  { category: 'sport', slug: 'lions-indomptables', label: 'Lions Indomptables' },
  { category: 'actualite', slug: 'politique', label: 'Politique' },
  { category: 'culture', slug: 'ngondo', label: 'Ngondo' },
  { category: 'sport', slug: 'elite-one', label: 'Elite One' },
  { category: 'tourisme', slug: 'kribi', label: 'Kribi' },
  { category: 'economie', slug: 'cacao', label: 'Cacao' },
];

export function renderQuickAccess() {
  const categories = MENU.map((rubric) => `
    <a class="ap-quick-pill" href="/rubrique/${rubric.id}">
      <span class="ap-quick-pill-label">${rubric.label}</span>
      <span class="ap-quick-count" data-count-key="${rubric.id}">·</span>
    </a>
  `).join('');

  const popular = POPULAR.map((item) => `
    <a class="ap-quick-sub" href="/rubrique/${item.category}/${item.slug}">
      <span aria-hidden="true">↗</span>${item.label}
      <span class="ap-quick-count" data-count-key="${item.category}/${item.slug}">·</span>
    </a>
  `).join('');

  return `
    <section class="ap-quick" id="acces-rapide">
      <div class="container">
        <div class="ap-quick-head">
          <div>
            <span class="eyebrow">Accès rapide</span>
            <h2>Parcourez par rubrique</h2>
            <p>Un clic pour ouvrir les publications réelles de chaque univers APC IMAGES.</p>
          </div>
          <a class="ap-quick-directory" href="/journalistes">Liste des journalistes <span aria-hidden="true">→</span></a>
        </div>
        <div class="ap-quick-pills">${categories}</div>
        <div class="ap-quick-subs"><span class="ap-quick-subs-label">Populaire</span>${popular}</div>
      </div>
    </section>
  `;
}

/** Les compteurs réutilisent exactement la source du méga-menu. */
export async function mountQuickAccess(root) {
  const badges = Array.from(root.querySelectorAll('[data-count-key]'));
  if (!badges.length) return;

  try {
    const response = await fetch('/api/public/photos/counts', { credentials: 'same-origin' });
    if (!response.ok) throw new Error(`Erreur ${response.status}`);
    const payload = await response.json();

    badges.forEach((badge) => {
      const key = badge.dataset.countKey;
      const value = key.includes('/')
        ? payload.subcategories?.[key]
        : payload.categories?.[key];
      const count = Math.max(0, Number(value) || 0);
      badge.textContent = String(count);
      badge.dataset.count = String(count);
      badge.setAttribute('aria-label', `${count} publication${count > 1 ? 's' : ''}`);
    });
  } catch {
    badges.forEach((badge) => { badge.textContent = '·'; });
  }
}
