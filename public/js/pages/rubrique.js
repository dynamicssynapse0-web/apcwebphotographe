import { setHeading, renderPhotos, showError } from './catalogue-view.js';

function labelFromSlug(slug) {
  return String(slug || '')
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

async function load() {
  const segments = window.location.pathname.split('/').filter(Boolean);
  const categorie = decodeURIComponent(segments[1] || '');
  const sousCategorie = decodeURIComponent(segments[2] || '');

  if (!categorie) {
    showError(new Error('rubrique inconnue'));
    return;
  }

  const path = `/api/public/photos/rubrique/${encodeURIComponent(categorie)}${
    sousCategorie ? `/${encodeURIComponent(sousCategorie)}` : ''
  }`;

  // Titre et fil d'Ariane dès l'arrivée sur la page, sans attendre Supabase.
  const categoryLabel = labelFromSlug(categorie);
  const subLabel = labelFromSlug(sousCategorie);
  setHeading({
    title: subLabel || categoryLabel || 'Catalogue',
    subtitle: 'Chargement des publications…',
    breadcrumb: [
      { label: 'Catalogue', href: '/' },
      { label: categoryLabel, href: sousCategorie ? `/rubrique/${categorie}` : null },
      ...(sousCategorie ? [{ label: subLabel }] : []),
    ],
  });

  try {
    const response = await fetch(path, { credentials: 'same-origin' });
    if (!response.ok) throw new Error(`Erreur ${response.status}`);

    const payload = await response.json();
    const meta = payload.meta || {};
    const photos = Array.isArray(payload.photos) ? payload.photos : [];

    setHeading({
      title: meta.subcategory || meta.category || 'Catalogue',
      subtitle: meta.subcategory
        ? `Toutes les photos publiées sur « ${meta.subcategory} » dans la rubrique ${meta.category}.`
        : `Toutes les photos publiées dans la rubrique ${meta.category}.`,
      breadcrumb: [
        { label: 'Catalogue', href: '/' },
        { label: meta.category, href: meta.subcategory ? `/rubrique/${categorie}` : null },
        ...(meta.subcategory ? [{ label: meta.subcategory }] : []),
      ],
    });

    renderPhotos(photos, {
      emptyMessage: 'Aucune publication dans cette rubrique pour le moment',
    });
  } catch (error) {
    showError(error);
  }
}

load();
