import { setHeading, renderPhotos, showError, escapeHtml } from './catalogue-view.js';

function plural(count, singular) {
  return `${count} ${count > 1 ? `${singular}s` : singular}`;
}

function avatarHtml(journalist) {
  const name = escapeHtml(journalist.name || 'Journaliste APC');
  if (journalist.avatar) {
    return `<img class="ap-avatar ap-journalist-avatar" src="${escapeHtml(journalist.avatar)}" alt="Portrait de ${name}">`;
  }
  const initial = (journalist.name || 'A').trim().charAt(0).toUpperCase();
  return `<span class="ap-avatar ap-avatar-fallback ap-journalist-avatar" aria-hidden="true">${escapeHtml(initial)}</span>`;
}

function renderFiche(journalist) {
  const container = document.getElementById('journalist-profile');
  if (!container) return;

  const name = escapeHtml(journalist.name || 'Journaliste APC');
  const location = [journalist.city, journalist.country].filter(Boolean).map(escapeHtml).join(' · ');
  const subjects = journalist.subjects || [];
  const samples = journalist.samplePhotos || [];

  container.innerHTML = `
    <div class="ap-journalist-card">
      <div class="ap-journalist-identity-block">
        ${avatarHtml(journalist)}
        <div class="ap-journalist-identity-text">
          <span class="ap-journalist-eyebrow">Journaliste APC Images${journalist.accredited ? ' · Accrédité presse' : ''}</span>
          <h2>${name}</h2>
          <p class="ap-journalist-location">${location || 'Localisation non renseignée'}</p>
          ${journalist.bio ? `<p class="ap-journalist-bio">${escapeHtml(journalist.bio)}</p>` : ''}
        </div>
      </div>

      <div class="ap-journalist-contact">
        <div class="ap-journalist-stats">
          <div><strong>${journalist.photoCount}</strong><span>photos publiées</span></div>
          <div><strong>${subjects.length}</strong><span>sujets couverts</span></div>
        </div>
        ${journalist.whatsappUrl ? `
          <a class="btn btn-primary ap-whatsapp" href="${escapeHtml(journalist.whatsappUrl)}" target="_blank" rel="noopener">
            <span aria-hidden="true">●</span> Contacter sur WhatsApp
          </a>
          <span class="ap-journalist-phone">${escapeHtml(journalist.contact)}</span>
        ` : '<span class="ap-journalist-phone">Aucun numéro de contact public</span>'}
        <a class="btn btn-ghost" href="${escapeHtml(journalist.galleryUrl)}">Voir toutes ses photos <span aria-hidden="true">→</span></a>
      </div>
    </div>

    ${subjects.length ? `
      <div class="ap-journalist-subjects">
        <h3>Ses sujets</h3>
        <div class="ap-subject-chips">
          ${subjects.map((subject) => `<span class="ap-subject-chip">${escapeHtml(subject.label)}</span>`).join('')}
        </div>
      </div>
    ` : ''}

    ${samples.length ? `
      <div class="ap-journalist-samples">
        <h3>Photos de portfolio</h3>
        <div class="ap-journalist-sample-grid">
          ${samples.map((url) => `<img src="${escapeHtml(url)}" alt="Photo de portfolio de ${name}" loading="lazy">`).join('')}
        </div>
      </div>
    ` : ''}
  `;
}

async function load() {
  const segments = window.location.pathname.split('/').filter(Boolean);
  const id = decodeURIComponent(segments[1] || '');

  if (!id) {
    showError(new Error('journaliste inconnu'));
    return;
  }

  try {
    const [detailResponse, photosResponse] = await Promise.all([
      fetch(`/api/public/journalists/${encodeURIComponent(id)}`, { credentials: 'same-origin' }),
      fetch(`/api/public/photos/photographe/${encodeURIComponent(id)}`, { credentials: 'same-origin' }),
    ]);
    if (!detailResponse.ok) throw new Error(`Erreur ${detailResponse.status}`);
    const detailPayload = await detailResponse.json();
    const journalist = detailPayload.journalist || {};

    const photos = photosResponse.ok
      ? (await photosResponse.json()).photos || []
      : [];

    setHeading({
      title: journalist.name || 'Journaliste APC',
      subtitle: journalist.bio
        ? journalist.bio
        : `Fiche et publications publiées par ${journalist.name || 'ce journaliste'}.`,
      breadcrumb: [
        { label: 'Liste des journalistes', href: '/journalistes' },
        { label: journalist.name || 'Fiche' },
      ],
    });
    const crumb = document.getElementById('journalist-crumb');
    if (crumb) crumb.textContent = journalist.name || 'Fiche';

    renderFiche(journalist);
    renderPhotos(photos, {
      showMore: false,
      emptyMessage: 'Aucune photo publiée par ce journaliste pour le moment.',
    });
  } catch (error) {
    const container = document.getElementById('journalist-profile');
    if (container) {
      container.innerHTML = `<div class="ap-empty"><p>${escapeHtml(`Fiche indisponible : ${error.message}`)}</p><a class="ap-back" href="/journalistes">← Retour à la liste des journalistes</a></div>`;
    }
    showError(error);
  }
}

load();
