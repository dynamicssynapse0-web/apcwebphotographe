import { escapeHtml } from './catalogue-view.js';

const state = {
  photographers: [],
  query: '',
  group: 'pays',
};

function fold(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function matches(photographer, needle) {
  if (!needle) return true;
  const haystack = [
    photographer.name,
    photographer.city,
    photographer.country,
    photographer.bio,
    ...(photographer.subjects || []).map((subject) => `${subject.category} ${subject.label}`),
  ].join(' ');
  return fold(haystack).includes(needle);
}

function plural(count, singular, pluralForm = `${singular}s`) {
  return `${count} ${count > 1 ? pluralForm : singular}`;
}

function avatarHtml(photographer) {
  const name = escapeHtml(photographer.name || 'Photographe APC');
  if (photographer.avatar) {
    return `<img class="ap-avatar ap-avatar-lg" src="${escapeHtml(photographer.avatar)}" alt="Portrait de ${name}" loading="lazy">`;
  }
  const initial = (photographer.name || 'A').trim().charAt(0).toUpperCase();
  return `<span class="ap-avatar ap-avatar-fallback ap-avatar-lg" aria-hidden="true">${escapeHtml(initial)}</span>`;
}

function cardHtml(photographer) {
  const name = escapeHtml(photographer.name || 'Journaliste APC');
  const detailUrl = photographer.detailUrl || `/journaliste/${encodeURIComponent(photographer.id)}`;

  return `
    <article class="ap-photographer-card">
      <div class="ap-photographer-identity">
        ${avatarHtml(photographer)}
        <div class="ap-photographer-meta">
          <h3>${name}</h3>
        </div>
      </div>
      <a class="btn btn-outline ap-detail-btn" href="${escapeHtml(detailUrl)}">Voir détail <span aria-hidden="true">→</span></a>
    </article>
  `;
}

function groupsFor(photographer) {
  if (state.group === 'sujet') {
    if (!photographer.subjects || !photographer.subjects.length) {
      return [{ key: 'sans-sujet', label: 'Sans sujet publié' }];
    }
    return photographer.subjects.map((subject) => ({
      key: subject.slug || fold(subject.label),
      label: `${subject.category ? `${subject.category} · ` : ''}${subject.label}`,
    }));
  }
  if (state.group === 'ville') {
    return [{
      key: fold(photographer.city) || 'ville-inconnue',
      label: photographer.city || 'Ville non renseignée',
    }];
  }
  return [{
    key: fold(photographer.country) || 'pays-inconnu',
    label: photographer.country || 'Pays non renseigné',
  }];
}

function render() {
  const results = document.getElementById('photographers-results');
  const summary = document.getElementById('photographers-summary');
  if (!results) return;

  const needle = fold(state.query.trim());
  const filtered = state.photographers.filter((photographer) => matches(photographer, needle));
  const totalPhotos = filtered.reduce((sum, photographer) => sum + photographer.photoCount, 0);
  if (summary) {
    summary.textContent = `${plural(filtered.length, 'photographe')} · ${plural(totalPhotos, 'publication')} publiée${totalPhotos > 1 ? 's' : ''}`;
  }

  if (!filtered.length) {
    const message = state.photographers.length
      ? 'Aucun photographe ne correspond à votre recherche.'
      : 'Aucun photographe inscrit pour le moment.';
    results.innerHTML = `
      <div class="ap-empty">
        <p>${escapeHtml(message)}</p>
        <a class="ap-back" href="/">← Retour à l'accueil</a>
      </div>
    `;
    return;
  }

  const groups = new Map();
  filtered.forEach((photographer) => {
    groupsFor(photographer).forEach((group) => {
      if (!groups.has(group.key)) groups.set(group.key, { label: group.label, photographers: [] });
      groups.get(group.key).photographers.push(photographer);
    });
  });

  const ordered = [...groups.entries()].sort((a, b) => a[1].label.localeCompare(b[1].label, 'fr'));
  results.innerHTML = ordered.map(([key, group]) => `
    <section class="ap-photo-group" id="groupe-${escapeHtml(key)}">
      <div class="ap-group-head">
        <h2>${escapeHtml(group.label)}</h2>
        <span class="ap-group-count">${plural(group.photographers.length, 'photographe')}</span>
      </div>
      <div class="ap-photographer-grid">${group.photographers.map(cardHtml).join('')}</div>
    </section>
  `).join('');
}

async function load() {
  const results = document.getElementById('photographers-results');
  try {
    const response = await fetch('/api/public/photographers', { credentials: 'same-origin' });
    if (!response.ok) throw new Error(`Erreur ${response.status}`);
    const payload = await response.json();
    state.photographers = Array.isArray(payload.photographers) ? payload.photographers : [];
    render();
  } catch (error) {
    if (results) {
      results.innerHTML = `
        <div class="ap-empty">
          <p>${escapeHtml(`Annuaire indisponible : ${error.message}`)}</p>
          <a class="ap-back" href="/">← Retour à l'accueil</a>
        </div>
      `;
    }
    const summary = document.getElementById('photographers-summary');
    if (summary) summary.textContent = '';
  }
}

const search = document.getElementById('photographer-search');
if (search) {
  search.addEventListener('input', (event) => {
    state.query = event.target.value;
    render();
  });
}

const switchButtons = Array.from(document.querySelectorAll('.ap-group-switch button'));
switchButtons.forEach((button) => {
  button.addEventListener('click', () => {
    state.group = button.dataset.group;
    switchButtons.forEach((other) => {
      const active = other === button;
      other.classList.toggle('is-active', active);
      other.setAttribute('aria-pressed', String(active));
    });
    render();
  });
});

load();
