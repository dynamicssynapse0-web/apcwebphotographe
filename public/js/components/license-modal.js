import { BRAND, ZONES } from '../data/pricing.js';

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

let dialog = null;

function ensureDialog() {
  if (dialog) return dialog;

  dialog = document.createElement('dialog');
  dialog.className = 'ap-license-dialog';
  dialog.id = 'license-dialog';
  dialog.setAttribute('aria-labelledby', 'license-title');
  dialog.innerHTML = `
    <div class="ap-license-head">
      <div>
        <span class="ap-license-eyebrow">Licence photo</span>
        <h2 id="license-title">Choisir une licence</h2>
      </div>
      <button class="ap-license-close" type="button" aria-label="Fermer la modale">×</button>
    </div>

    <div class="ap-license-body">
      <div class="ap-license-photo" id="license-photo"></div>

      <div class="ap-license-fields">
        <label for="license-zone">Zone géographique</label>
        <select id="license-zone"></select>

        <label for="license-type">Type de licence</label>
        <select id="license-type"></select>

        <div class="ap-license-summary" aria-live="polite">
          <div class="ap-license-price" id="license-price">—</div>
          <div class="ap-license-share" id="license-share"></div>
          <ul class="ap-license-payments" id="license-payments"></ul>
        </div>

        <p class="ap-license-note">${BRAND.licenseConditions}. Le crédit « Photo : Nom / APC Images » est obligatoire.</p>
      </div>
    </div>

    <div class="ap-license-foot">
      <button class="btn btn-ghost ap-license-cancel" type="button">Annuler</button>
      <a class="btn btn-primary ap-license-continue" href="#tarifs">Continuer vers le paiement <span aria-hidden="true">→</span></a>
    </div>
  `;
  document.body.appendChild(dialog);

  const close = dialog.querySelector('.ap-license-close');
  const cancel = dialog.querySelector('.ap-license-cancel');
  const continueLink = dialog.querySelector('.ap-license-continue');
  const zoneSelect = dialog.querySelector('#license-zone');
  const typeSelect = dialog.querySelector('#license-type');

  zoneSelect.innerHTML = ZONES.map((zone) => `
    <option value="${zone.id}">Zone ${zone.number} — ${escapeHtml(zone.region)}</option>
  `).join('');

  function refresh() {
    const zone = ZONES.find((item) => item.id === zoneSelect.value) || ZONES[0];
    const license = zone.licenses.find((item) => item.id === typeSelect.value) || zone.licenses[0];
    typeSelect.innerHTML = zone.licenses.map((item) => `
      <option value="${item.id}"${item === license ? ' selected' : ''}>${escapeHtml(item.label)}</option>
    `).join('');

    dialog.querySelector('#license-price').textContent = license.price;
    dialog.querySelector('#license-share').textContent = `${license.photographer} reversés au photographe (${BRAND.photographerShare} %)`;
    dialog.querySelector('#license-payments').innerHTML = zone.payments.map((payment) => `
      <li>${escapeHtml(payment)}</li>
    `).join('');

    continueLink.href = `#tarifs`;
    continueLink.dataset.zone = zone.id;
    continueLink.dataset.license = license.id;
  }

  zoneSelect.addEventListener('change', refresh);
  typeSelect.addEventListener('change', refresh);

  close.addEventListener('click', () => dialog.close());
  cancel.addEventListener('click', () => dialog.close());
  continueLink.addEventListener('click', (event) => {
    event.preventDefault();
    const zoneId = continueLink.dataset.zone;
    const licenseId = continueLink.dataset.license;
    dialog.close();

    // On amène l'utilisateur exactement sur la ligne tarifaire choisie.
    const tab = Array.from(document.querySelectorAll('.ap-zone-tab'))
      .find((item) => item.dataset.zone === zoneId);
    tab?.click();

    requestAnimationFrame(() => {
      const row = document.querySelector(`#zone-panel tr[data-license="${licenseId}"]`);
      if (!row) {
        document.getElementById('tarifs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      row.classList.add('is-selected');
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  refresh();
  return dialog;
}

/**
 * Prépare la modale pour une photo et l'ouvre.
 * La zone présélectionnée suit l'onglet actif de la grille tarifaire.
 */
export function mountLicenseModal() {
  const modal = ensureDialog();

  return function openLicenseModal(photo) {
    if (!photo) return;

    const activeZone = document.querySelector('.ap-zone-tab.is-active')?.dataset.zone;
    const zoneSelect = modal.querySelector('#license-zone');
    const typeSelect = modal.querySelector('#license-type');
    zoneSelect.value = ZONES.some((zone) => zone.id === activeZone) ? activeZone : ZONES[0].id;

    const zone = ZONES.find((item) => item.id === zoneSelect.value) || ZONES[0];
    typeSelect.innerHTML = zone.licenses.map((item) => `
      <option value="${item.id}">${escapeHtml(item.label)}</option>
    `).join('');
    typeSelect.value = zone.licenses[0].id;

    const name = escapeHtml(photo.author?.name || 'Photographe APC');
    const topic = [photo.category, photo.subcategory].filter(Boolean).map(escapeHtml).join(' · ');
    modal.querySelector('#license-photo').innerHTML = `
      ${photo.imageUrl ? `<img src="${escapeHtml(photo.imageUrl)}" alt="${escapeHtml(photo.title || 'Photo APC Images')}">` : ''}
      <div class="ap-license-photo-meta" id="license-photo-meta">
        <strong>${escapeHtml(photo.title || 'Photo APC Images')}</strong>
        <span>${topic || 'APC Images'}</span>
        <span>Photo : ${name} / APC Images</span>
      </div>
    `;

    modal.querySelector('#license-type').dispatchEvent(new Event('change'));
    if (!modal.open) modal.showModal();
  };
}
