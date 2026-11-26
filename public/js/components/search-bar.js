/** Recherche instantanée de l'accueil (photos, rubriques, photographes). */

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

export function renderSearchBar() {
  return `
    <div class="ap-search-wrap">
      <form class="ap-search-field" role="search" autocomplete="off">
        <label class="sr-only" for="home-search">Rechercher une photo, une rubrique ou un photographe</label>
        <span class="ap-search-icon" aria-hidden="true">⌕</span>
        <input
          type="search"
          id="home-search"
          name="q"
          placeholder="Une photo, une rubrique, un photographe…"
          aria-controls="home-search-results"
          aria-expanded="false"
        >
        <button class="ap-search-submit" type="submit">Rechercher</button>
      </form>
      <div class="ap-search-results" id="home-search-results" role="listbox" hidden></div>
    </div>
  `;
}

export function mountSearch(root) {
  const form = root.querySelector('.ap-search-field');
  const input = root.querySelector('#home-search');
  const panel = root.querySelector('#home-search-results');
  if (!form || !input || !panel) return;

  let timer = null;
  let controller = null;

  function hide() {
    panel.hidden = true;
    panel.innerHTML = '';
    input.setAttribute('aria-expanded', 'false');
  }

  function show(html) {
    panel.innerHTML = html;
    panel.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }

  async function search(value) {
    if (controller) controller.abort();
    controller = new AbortController();

    try {
      const response = await fetch(
        `/api/public/photos/search?q=${encodeURIComponent(value)}&limit=5`,
        { credentials: 'same-origin', signal: controller.signal },
      );
      if (!response.ok) throw new Error(`Erreur ${response.status}`);
      const payload = await response.json();
      const photos = Array.isArray(payload.photos) ? payload.photos : [];

      if (!photos.length) {
        show(`<p class="ap-search-empty">Aucune photo trouvée pour « ${escapeHtml(value)} ».</p>`);
        return;
      }

      show(`
        <p class="ap-search-label">${photos.length} résultat${photos.length > 1 ? 's' : ''} pour « ${escapeHtml(value)} »</p>
        ${photos.map((photo) => `
          <a class="ap-search-result" role="option" href="${escapeHtml(photo.author?.profileUrl || '#')}">
            <span class="ap-search-thumb">
              ${photo.imageUrl
                ? `<img src="${escapeHtml(photo.imageUrl)}" alt="" loading="lazy">`
                : '<span aria-hidden="true">◎</span>'}
            </span>
            <span class="ap-search-result-text">
              <strong>${escapeHtml(photo.title || 'Photo APC Images')}</strong>
              <small>${escapeHtml(photo.category || '')} · ${escapeHtml(photo.subcategory || '')} — ${escapeHtml(photo.author?.name || 'APC Images')}</small>
            </span>
            <span class="ap-search-arrow" aria-hidden="true">→</span>
          </a>
        `).join('')}
        <a class="ap-search-all" href="#dernieres-photos">Voir toutes les publications récentes <span aria-hidden="true">→</span></a>
      `);
    } catch (error) {
      if (error.name === 'AbortError') return;
      show(`<p class="ap-search-empty">Recherche indisponible : ${escapeHtml(error.message)}</p>`);
    }
  }

  input.addEventListener('input', (event) => {
    const value = event.target.value.trim();
    window.clearTimeout(timer);
    if (value.length < 2) {
      hide();
      return;
    }
    timer = window.setTimeout(() => search(value), 250);
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = input.value.trim();
    if (value.length >= 2) search(value);
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') hide();
  });

  document.addEventListener('click', (event) => {
    if (!event.target.closest('.ap-search-wrap')) hide();
  });
}
