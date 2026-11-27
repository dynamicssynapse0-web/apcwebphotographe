/**
 * APC — Verrouillage de téléchargement des photos du catalogue.
 *
 * Toute tentative de téléchargement (clic sur l'image, « Télécharger / Acheter »,
 * clic droit, glisser-déposer) est interceptée et ouvre la modale licence/paiement.
 * Le vrai blocage des fichiers eux-mêmes nécessite un bucket Supabase privé
 * et des URL signées après paiement (voir explication dans le README).
 */

import { mountLicenseModal } from './license-modal.js';

const photosById = new Map();
let openLicense = null;
let installed = false;

function fallbackPhotoFromDom(element) {
  const card = element.closest('.ap-photo-card');
  if (!card) return null;

  const image = card.querySelector('.ap-photo-media img');
  const topic = (card.querySelector('.ap-photo-topic, .ap-photo-rubric')?.textContent || '')
    .split('·')
    .map((part) => part.trim())
    .filter(Boolean);

  return {
    id: element.dataset.licenseId || card.dataset.photoId || '',
    title: card.querySelector('h3')?.textContent?.trim() || 'Photo APC Images',
    caption: card.querySelector('.ap-photo-caption')?.textContent?.trim() || '',
    imageUrl: image?.src || '',
    category: topic[0] || 'Catalogue',
    subcategory: topic[1] || '',
    author: {
      name: card.querySelector('.ap-photo-author-text strong')?.textContent?.trim() || 'Photographe APC',
    },
  };
}

function resolvePhoto(element) {
  const id = element.dataset.licenseId || element.closest('.ap-photo-card')?.dataset.photoId || '';
  return photosById.get(id) || fallbackPhotoFromDom(element);
}

function isDownloadTrigger(element) {
  return Boolean(
    element &&
    (
      element.classList.contains('ap-photo-media') ||
      element.classList.contains('ap-photo-buy') ||
      element.classList.contains('btn-download') ||
      element.dataset.licenseId
    )
  );
}

function unlock(element) {
  const photo = resolvePhoto(element);
  if (photo && openLicense) openLicense(photo);
}

export function installPhotoDownloadGate() {
  if (installed) return;
  installed = true;
  openLicense = mountLicenseModal();

  // Capture : on intercepte avant la navigation du lien « Télécharger / Acheter ».
  document.addEventListener('click', (event) => {
    const trigger = event.target.closest?.('[data-license-id], .ap-photo-media');
    if (!trigger || !isDownloadTrigger(trigger)) return;

    event.preventDefault();
    event.stopPropagation();
    unlock(trigger);
  }, true);

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const trigger = event.target.closest?.('.ap-photo-media[role="button"]');
    if (!trigger) return;

    event.preventDefault();
    event.stopPropagation();
    unlock(trigger);
  }, true);

  // Pas de menu contextuel ni de glisser-déposer sur les photos du catalogue.
  document.addEventListener('contextmenu', (event) => {
    if (event.target.closest?.('.ap-photo-card img, #license-photo img')) event.preventDefault();
  });

  document.addEventListener('dragstart', (event) => {
    if (event.target.closest?.('.ap-photo-card img, #license-photo img')) event.preventDefault();
  });

  document.addEventListener('selectstart', (event) => {
    if (event.target.closest?.('.ap-photo-media')) event.preventDefault();
  });
}

export function registerCataloguePhotos(photos) {
  (photos || []).forEach((photo) => {
    if (photo && photo.id) photosById.set(String(photo.id), photo);
  });
  installPhotoDownloadGate();
}
