/**
 * Connecte le méga-menu à l'arborescence serveur (/api/taxonomy) et affiche
 * le nombre de publications par rubrique / sous-rubrique (/api/public/photos/counts).
 * Les liens écrits en dur dans le HTML servent de repli si un fetch échoue.
 */

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function loadTaxonomy() {
  const response = await fetch('/api/taxonomy', { credentials: 'same-origin' });
  if (!response.ok) throw new Error(`Erreur ${response.status}`);
  const payload = await response.json();
  return Array.isArray(payload.categories) ? payload.categories : [];
}

async function loadCounts() {
  const response = await fetch('/api/public/photos/counts', { credentials: 'same-origin' });
  if (!response.ok) throw new Error(`Erreur ${response.status}`);
  const payload = await response.json();
  return {
    categories: payload.categories || {},
    subcategories: payload.subcategories || {},
  };
}

function findCategory(categories, label) {
  const needle = normalize(label);
  return categories.find((category) => normalize(category.label) === needle) || null;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Crée un onglet de rubrique pour celles ajoutées depuis l'administration. */
function buildDropdown(category) {
  const item = element('li', 'category-item');
  const details = element('details', 'category-dropdown');
  const summary = element('summary');
  summary.appendChild(element('span', '', category.label));
  summary.insertAdjacentHTML('beforeend', '<svg class="chevron" aria-hidden="true"><use href="#icon-chevron"/></svg>');
  details.appendChild(summary);

  const content = element('div', 'mega-content');
  const inner = element('div', 'container mega-inner');
  const intro = element('div', 'mega-intro');
  intro.appendChild(element('span', 'mega-eyebrow', 'Rubrique'));
  intro.appendChild(element('h2', '', category.label));
  intro.appendChild(element('p', '', 'Nos images classées par sujet.'));
  const all = element('a', 'mega-all', 'Toutes les images ');
  all.setAttribute('href', `/rubrique/${encodeURIComponent(category.slug)}`);
  all.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="#icon-arrow"/></svg>');
  intro.appendChild(all);

  const links = element('ul', 'mega-links');
  (category.subcategories || []).forEach((subcategory) => {
    const li = element('li');
    const link = element('a');
    link.setAttribute('href', `/rubrique/${encodeURIComponent(category.slug)}/${encodeURIComponent(subcategory.slug)}`);
    link.insertAdjacentHTML('beforeend', '<svg class="mega-icon" aria-hidden="true"><use href="#icon-arrow"/></svg>');
    const copy = element('span');
    copy.appendChild(element('strong', '', subcategory.label));
    link.appendChild(copy);
    li.appendChild(link);
    links.appendChild(li);
  });

  inner.appendChild(intro);
  inner.appendChild(links);
  content.appendChild(inner);
  details.appendChild(content);
  item.appendChild(details);
  return item;
}

/** Marque l'onglet Accueil comme actif sur / et /index.html. */
function markHomeLink() {
  const link = document.querySelector('.ap-home-link');
  if (!link) return;
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/' || path === '/index.html') link.setAttribute('aria-current', 'page');
  else link.removeAttribute('aria-current');
}

function setCountBadge(link, count) {
  if (!link) return;
  let badge = link.querySelector('.mega-count');
  if (!badge) {
    badge = document.createElement('span');
    badge.className = 'mega-count';
    link.appendChild(badge);
  }
  const value = Math.max(0, Number(count) || 0);
  badge.textContent = String(value);
  badge.dataset.count = String(value);
  badge.setAttribute('aria-label', `${value} publication${value > 1 ? 's' : ''}`);
}

function applyLinks(categories) {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const tabs = document.querySelector('.category-tabs');
  if (!tabs) return;

  const known = new Set(categories.map((category) => normalize(category.label)));

  // Les rubriques supprimées ne doivent plus apparaître dans le menu.
  document.querySelectorAll('.category-dropdown').forEach((dropdown) => {
    const summary = dropdown.querySelector('summary');
    const label = summary ? summary.textContent.replace(/\s+/g, ' ').trim() : '';
    const key = normalize(label.replace(/Rubrique|Accueil/g, '').trim());
    if (key && !known.has(key)) dropdown.closest('li')?.remove();
  });

  const journalistLink = tabs.querySelector('a[href="/journalistes"]');
  const before = journalistLink ? journalistLink.closest('li') : null;

  categories.forEach((category) => {
    let dropdown = Array.from(document.querySelectorAll('.category-dropdown')).find((item) => {
      const summary = item.querySelector('summary');
      const label = summary ? summary.textContent.replace(/\s+/g, ' ').trim() : '';
      return normalize(label.replace(/Rubrique|Accueil/g, '').trim()) === normalize(category.label);
    });

    if (!dropdown) {
      const item = buildDropdown(category);
      if (before) tabs.insertBefore(item, before);
      else tabs.appendChild(item);
      dropdown = item.querySelector('.category-dropdown');
    }

    const summary = dropdown.querySelector('summary');
    if (summary) {
      if (path === `/rubrique/${category.slug}`) summary.setAttribute('aria-current', 'page');
      else summary.removeAttribute('aria-current');
    }

    const allLink = dropdown.querySelector('.mega-all');
    if (allLink) allLink.setAttribute('href', `/rubrique/${category.slug}`);

    dropdown.querySelectorAll('.mega-links a').forEach((link) => {
      const label = link.querySelector('strong');
      const subcategory = label
        ? category.subcategories.find((item) => normalize(item.label) === normalize(label.textContent.trim()))
        : null;
      if (!subcategory) return;

      const href = `/rubrique/${category.slug}/${subcategory.slug}`;
      link.setAttribute('href', href);
      if (path === href) link.setAttribute('aria-current', 'page');
    });

    // Sous-thèmes ajoutés après le chargement du HTML.
    const list = dropdown.querySelector('.mega-links');
    if (list) {
      const present = new Set(Array.from(list.querySelectorAll('strong')).map((node) => normalize(node.textContent)));
      (category.subcategories || []).forEach((subcategory) => {
        if (present.has(normalize(subcategory.label))) return;
        const li = element('li');
        const link = element('a');
        link.setAttribute('href', `/rubrique/${category.slug}/${subcategory.slug}`);
        link.insertAdjacentHTML('beforeend', '<svg class="mega-icon" aria-hidden="true"><use href="#icon-arrow"/></svg>');
        const copy = element('span');
        copy.appendChild(element('strong', '', subcategory.label));
        link.appendChild(copy);
        li.appendChild(link);
        list.appendChild(li);
      });
    }
  });
}

/** Les compteurs sont lus depuis le href, donc indépendants de /api/taxonomy. */
function applyCounts(counts) {
  document.querySelectorAll('.category-dropdown').forEach((dropdown) => {
    const allLink = dropdown.querySelector('.mega-all');
    const categorySlug = (allLink?.getAttribute('href') || '').split('/').filter(Boolean).pop();
    if (categorySlug) setCountBadge(allLink, counts.categories[categorySlug] || 0);

    dropdown.querySelectorAll('.mega-links a').forEach((link) => {
      const parts = (link.getAttribute('href') || '').split('/').filter(Boolean);
      const key = `${parts[1] || ''}/${parts[2] || ''}`;
      setCountBadge(link, counts.subcategories[key] || 0);
    });
  });
}

markHomeLink();

loadTaxonomy()
  .then((categories) => {
    applyLinks(categories);
    return loadCounts();
  })
  .then(applyCounts)
  .catch((error) => {
    console.error('[APC] Navigation :', error.message);
  });
