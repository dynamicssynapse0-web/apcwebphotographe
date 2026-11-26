import { setHeading, renderPhotos, showError } from './catalogue-view.js';

async function load() {
  const segments = window.location.pathname.split('/').filter(Boolean);
  const id = decodeURIComponent(segments[1] || '');
  const sujet = new URLSearchParams(window.location.search).get('sujet') || '';

  if (!id) {
    showError(new Error('photographe inconnu'));
    return;
  }

  const query = sujet ? `?sujet=${encodeURIComponent(sujet)}` : '';
  try {
    const response = await fetch(`/api/public/photos/photographe/${encodeURIComponent(id)}${query}`, {
      credentials: 'same-origin',
    });
    if (!response.ok) throw new Error(`Erreur ${response.status}`);

    const payload = await response.json();
    const meta = payload.meta || {};
    const photos = Array.isArray(payload.photos) ? payload.photos : [];
    const name = meta.photographerName || 'Photographe APC';
    const subject = meta.subcategory || null;

    setHeading({
      title: subject ? `${name} · ${subject}` : `Photos de ${name}`,
      subtitle: subject
        ? `Uniquement les photos publiées par ${name} sur « ${subject} ».`
        : `Toutes les photos publiées par ${name}.`,
      breadcrumb: [
        { label: 'Catalogue', href: '/' },
        { label: name, href: null },
        ...(subject ? [{ label: subject }] : []),
      ],
    });

    renderPhotos(photos, {
      showMore: false,
      emptyMessage: 'Aucune photo publiée par ce photographe sur ce sujet pour le moment.',
    });
  } catch (error) {
    showError(error);
  }
}

load();
