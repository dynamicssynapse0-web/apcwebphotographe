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

        <div class="ap-license-checkout" id="license-checkout" hidden>
          <label for="license-method">Moyen de paiement</label>
          <select id="license-method"></select>

          <label for="license-phone">Numéro pour le paiement</label>
          <input id="license-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+237 6XX XXX XXX">

          <p class="ap-license-checkout-note">Le lien de téléchargement reste verrouillé jusqu’à confirmation du paiement.</p>
          <p class="ap-license-checkout-status" id="license-checkout-status" role="status"></p>
        </div>

        <p class="ap-license-note">${BRAND.licenseConditions}. Le crédit « Photo : Nom / APC Images » est obligatoire.</p>
      </div>
    </div>

    <div class="ap-license-foot">
      <button class="btn btn-ghost ap-license-cancel" type="button">Annuler</button>
      <button class="btn btn-primary ap-license-continue" type="button">Choisir le paiement <span aria-hidden="true">→</span></button>
      <button class="btn btn-primary ap-license-pay" type="button" hidden>Payer et débloquer <span aria-hidden="true">→</span></button>
    </div>
  `;
  document.body.appendChild(dialog);

  const close = dialog.querySelector('.ap-license-close');
  const cancel = dialog.querySelector('.ap-license-cancel');
  const continueButton = dialog.querySelector('.ap-license-continue');
  const payButton = dialog.querySelector('.ap-license-pay');
  const zoneSelect = dialog.querySelector('#license-zone');
  const typeSelect = dialog.querySelector('#license-type');
  const checkout = dialog.querySelector('#license-checkout');
  const methodSelect = dialog.querySelector('#license-method');
  const phoneInput = dialog.querySelector('#license-phone');
  const checkoutStatus = dialog.querySelector('#license-checkout-status');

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

    methodSelect.innerHTML = zone.payments.map((payment) => `
      <option value="${escapeHtml(payment)}">${escapeHtml(payment)}</option>
    `).join('');
    payButton.innerHTML = `Payer ${escapeHtml(license.price)} <span aria-hidden="true">→</span>`;
  }

  function resetCheckout() {
    checkout.hidden = true;
    continueButton.hidden = false;
    payButton.hidden = true;
    phoneInput.value = '';
    checkoutStatus.textContent = '';
  }

  zoneSelect.addEventListener('change', refresh);
  typeSelect.addEventListener('change', refresh);

  continueButton.addEventListener('click', () => {
    checkout.hidden = false;
    continueButton.hidden = true;
    payButton.hidden = false;
    methodSelect.focus();
  });

  payButton.addEventListener('click', () => {
    if (!phoneInput.value.trim()) {
      checkoutStatus.textContent = 'Saisissez le numéro utilisé pour le paiement.';
      phoneInput.focus();
      return;
    }
    checkoutStatus.textContent = 'Interface de paiement prête. Connectez un prestataire (MTN MoMo, Orange Money ou Stripe) pour finaliser et débloquer le téléchargement.';
  });

  close.addEventListener('click', () => dialog.close());
  cancel.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  refresh();
  dialog.resetCheckout = resetCheckout;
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

    modal.resetCheckout?.();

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
      ${photo.imageUrl ? `<img src="${escapeHtml(photo.imageUrl)}" alt="${escapeHtml(photo.title || 'Photo APC Images')}" draggable="false">` : ''}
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
